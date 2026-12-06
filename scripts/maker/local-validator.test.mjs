import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import {
  createMint,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import {
  acceptOffer, BACKSTOP_PROGRAM_ID, decodeOffer, exerciseOffer,
} from "../backstop/instructions.mjs";
import { sendConfirmed } from "../backstop/rpc.mjs";
import { chainTime, manageInventory } from "./inventory.mjs";

const validatorUrl = process.env.BACKSTOP_LOCAL_RPC;
if (validatorUrl && !["127.0.0.1", "localhost", "[::1]"].includes(new URL(validatorUrl).hostname)) {
  throw new Error("The maker fixture requires a local validator");
}

const productionConfig = JSON.parse(readFileSync(new URL("./inventory.json", import.meta.url)));

async function localWallet(connection) {
  const signer = Keypair.generate();
  const signature = await connection.requestAirdrop(signer.publicKey, 2_000_000_000);
  for (let tries = 0; tries < 50; tries += 1) {
    const [status] = (await connection.getSignatureStatuses([signature])).value;
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      assert.equal(status.err, null);
      return signer;
    }
    await delay(200);
  }
  throw new Error("Local validator faucet did not confirm");
}

async function tokenFixture(connection, maker, holder) {
  const collateralMint = await createMint(connection, maker, maker.publicKey, null, 6);
  const yesMint = await createMint(connection, maker, maker.publicKey, null, 6);
  const [makerCollateral, makerYes, holderCollateral, holderYes] = await Promise.all([
    getOrCreateAssociatedTokenAccount(connection, maker, collateralMint, maker.publicKey),
    getOrCreateAssociatedTokenAccount(connection, maker, yesMint, maker.publicKey),
    getOrCreateAssociatedTokenAccount(connection, maker, collateralMint, holder.publicKey),
    getOrCreateAssociatedTokenAccount(connection, maker, yesMint, holder.publicKey),
  ]);
  await mintTo(connection, maker, collateralMint, makerCollateral.address, maker, 420_000_000n);
  await mintTo(connection, maker, collateralMint, holderCollateral.address, maker, 10_000_000n);
  await mintTo(connection, maker, yesMint, holderYes.address, maker, 100_000_000n);
  return {
    maker: maker.publicKey,
    holder: holder.publicKey,
    collateralMint,
    yesMint,
    makerCollateral: makerCollateral.address,
    makerYes: makerYes.address,
    holderCollateral: holderCollateral.address,
    holderYes: holderYes.address,
  };
}

test("local validator prefunds six offers, repeats idempotently, exercises, refills and reclaims", {
  skip: validatorUrl ? false : "BACKSTOP_LOCAL_RPC required",
  timeout: 120_000,
}, async () => {
  const connection = new Connection(validatorUrl, "confirmed");
  assert((await connection.getAccountInfo(BACKSTOP_PROGRAM_ID, "confirmed"))?.executable);
  const [maker, holder, sponsor] = await Promise.all([localWallet(connection), localWallet(connection), localWallet(connection)]);
  const accounts = await tokenFixture(connection, maker, holder);
  const minimum = await connection.getMinimumBalanceForRentExemption(0);
  const makerBalance = await connection.getBalance(maker.publicKey, "confirmed");
  await sendConfirmed(connection, sponsor, [SystemProgram.transfer({
    fromPubkey: maker.publicKey,
    toPubkey: sponsor.publicKey,
    lamports: makerBalance - minimum,
  })], [maker]);
  const market = Keypair.generate().publicKey;
  const now = await chainTime(connection);
  const config = {
    ...productionConfig,
    lotRaw: ["100000000", "200000000"],
    maxLockedOffers: 10,
    maxLockedCollateralRaw: "500000000",
    tiers: [
      { ...productionConfig.tiers[0], acceptSeconds: 12, exerciseSeconds: 60 },
      productionConfig.tiers[1],
      { ...productionConfig.tiers[1], id: 3 },
    ],
  };
  const quoteTerms = ({ lot, id, currentTime }) => ({
    payout: lot * BigInt(30 + 5 * id) / 100n,
    premiumRaw: lot / 20n,
    spot: 0.6,
    observedAtUnixSeconds: currentTime,
    sellQuoteRaw: Number(lot * 3n / 5n),
    intrinsicRaw: 0n,
    timeValueRaw: lot / 40n,
    liquidityRaw: lot / 50n,
    carryRaw: lot / 200n,
  });
  const options = {
    connection, signer: maker, payer: sponsor, market, ...accounts,
    marketEnd: now + 172_801, config, quoteTerms,
  };
  const first = await manageInventory(options);
  assert.equal(first.funded.length, 6);
  assert.equal(new Set(first.offers.map((offer) => offer.payoutRaw)).size, 6);
  assert(first.offers.every((offer) => offer.vaultBalanceRaw === offer.payoutRaw));
  const again = await manageInventory(options);
  assert.equal(again.funded.length, 0);
  assert.equal(again.reclaimed.length, 0);
  assert.deepEqual(again.offers.map(({ offer }) => offer).sort(), first.offers.map(({ offer }) => offer).sort());

  const selected = first.offers.find((offer) => offer.lotRaw === "100000000" && offer.payoutRaw === "35000000");
  assert(selected);
  const other = first.offers.find((offer) => offer.lotRaw === "200000000" && offer.payoutRaw === "70000000");
  assert(other);
  const offer = new PublicKey(selected.offer);
  const vault = new PublicKey(selected.vault);
  const accepts = await sendConfirmed(connection, holder, [acceptOffer({ ...accounts, offer, vault })]);
  const balances = async () => Object.fromEntries(await Promise.all(
    Object.entries({ holderYes: accounts.holderYes, holderCollateral: accounts.holderCollateral,
      makerYes: accounts.makerYes, makerCollateral: accounts.makerCollateral, vault })
      .map(async ([name, address]) => {
        const raw = await connection.getAccountInfo(address, "confirmed");
        const amount = raw === null ? 0n : (await getAccount(connection, address, "confirmed")).amount;
        return [name, amount.toString()];
      }),
  ));
  const before = await balances();
  const exercise = await sendConfirmed(connection, holder, [exerciseOffer({ ...accounts, offer, vault })]);
  const after = await balances();
  assert.deepEqual([before.holderYes, after.holderYes, before.makerYes, after.makerYes],
    ["100000000", "0", "0", "100000000"]);
  assert.deepEqual([before.holderCollateral, after.holderCollateral, before.vault, after.vault],
    ["5000000", "40000000", "35000000", "0"]);
  assert.equal(decodeOffer((await connection.getAccountInfo(offer, "confirmed")).data).state, "exercised");

  const replaced = await manageInventory(options);
  assert.equal(replaced.funded.length, 1);
  assert.notEqual(replaced.funded[0].offer, selected.offer);
  assert.equal(replaced.offers.length, 6);

  for (let tries = 0; tries < 120 && await chainTime(connection) < other.acceptUntil; tries += 1) {
    await delay(275);
  }
  const reclaimed = await manageInventory({ ...options, reclaimOnly: true });
  assert(reclaimed.reclaimed.some(({ offer }) => offer === other.offer), "expired offer must reclaim");
  assert.equal(await connection.getAccountInfo(new PublicKey(other.vault), "confirmed"), null);
  assert.equal(decodeOffer((await connection.getAccountInfo(new PublicKey(other.offer), "confirmed")).data).state, "reclaimed");
  const repeatedReclaim = await manageInventory({ ...options, reclaimOnly: true });
  assert(!repeatedReclaim.reclaimed.some(({ offer }) => offer === other.offer));

  const memo = (await connection.getSignaturesForAddress(offer, { limit: 8 }, "confirmed"))
    .find(({ memo }) => memo?.includes(selected.offer))?.memo;
  assert(memo?.includes('"intrinsic":"0"') && memo.includes('"carry":"500000"'));
  const evidence = {
    mode: "LOCAL VALIDATOR TEST",
    programId: BACKSTOP_PROGRAM_ID.toBase58(),
    assetSource: "Locally minted six-decimal fixture assets, no Predict trade",
    inventory: first.offers,
    initialFundingSignatures: first.funded,
    repeatedRefillFundingCount: again.funded.length,
    selectedOffer: selected,
    acceptSignature: accepts,
    exerciseSignature: exercise,
    before,
    after,
    refillSignatures: replaced.funded,
    reclaimSignatures: reclaimed.reclaimed,
    replay: { lotRaw: "100000000", entryCostRaw: "60000000", simulatedSellRaw: "8000000",
      premiumRaw: selected.premiumRaw, payoutRaw: selected.payoutRaw,
      premiumPartsRaw: { intrinsic: "0", time: "2500000", impact: "2000000", carry: "500000" } },
  };
  console.log(JSON.stringify(evidence));
  if (process.env.BACKSTOP_MAKER_LOCAL_EVIDENCE) {
    writeFileSync(process.env.BACKSTOP_MAKER_LOCAL_EVIDENCE, JSON.stringify(evidence, null, 2) + "\n");
  }
});
