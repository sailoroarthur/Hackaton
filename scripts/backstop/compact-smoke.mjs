import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { AccountLayout, createAssociatedTokenAccountIdempotentInstruction, createInitializeMint2Instruction,
  createMintToInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync, MINT_SIZE, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { minOutput, quoteSwap } from "../pm-amm/upstream-helpers.ts";
import { chainTime } from "../maker/inventory.mjs";
import { COLLATERAL, PREDICT } from "./deploy-budget.mjs";
import { acceptOffer, exerciseOffer, fundOffer, offerAddresses } from "./instructions.mjs";

const { CU, PmAmmClient, PROTOCOL_DAO } = createRequire(import.meta.url)("@pm-amm/sdk");
const M = 1_000_000n;
export const predictClient = (connection) => PmAmmClient.readOnly(connection, PREDICT, COLLATERAL);

async function receipt(connection, signature) {
  for (const pause of [0, 500, 1_000, 2_000]) {
    if (pause) await delay(pause);
    const result = await connection.getTransaction(signature, { commitment: "finalized", maxSupportedTransactionVersion: 0 });
    if (result?.meta && !result.meta.err) return result;
  }
  throw new Error(`Finalized receipt not indexed yet: ${signature}; rerun safely`);
}

function balances(tx, accounts, side) {
  const keys = tx.transaction.message.getAccountKeys().staticAccountKeys;
  const tokenBalances = tx.meta[side];
  return Object.fromEntries(Object.entries(accounts).map(([name, address]) => {
    const index = keys.findIndex((key) => key.equals(address));
    return [name, BigInt(tokenBalances?.find((row) => row.accountIndex === index)?.uiTokenAmount.amount ?? "0")];
  }));
}

export async function smoke({ connection, payer, maker, client, journal, send, local = false }) {
  const evidence = journal.state.evidence;
  if (evidence.smoke) return evidence.smoke;
  assert(!payer.publicKey.equals(maker.publicKey), "Payer and maker must use separate disposable wallets");
  const holder = payer.publicKey;
  const writer = maker.publicKey;
  const seed = createHash("sha256").update(holder.toBuffer()).update("outcome-backstop release market v1").digest();
  const marketId = seed.readUIntLE(0, 6);
  const market = local ? await PublicKey.createWithSeed(holder, "backstop-local-market", SystemProgram.programId) : client.marketPda(marketId);
  const yes = local ? await PublicKey.createWithSeed(holder, "backstop-local-yes", TOKEN_PROGRAM_ID) : client.yesMint(market);
  const collateral = local ? await PublicKey.createWithSeed(holder, "backstop-local-usdc", TOKEN_PROGRAM_ID) : COLLATERAL;
  const no = local ? null : client.noMint(market);
  const nonce = 1n;
  const { offer, vault } = offerAddresses(writer, nonce);
  const ata = (mint, owner) => getAssociatedTokenAddressSync(mint, owner, true);
  const createAta = (mint, owner) => createAssociatedTokenAccountIdempotentInstruction(holder, ata(mint, owner), owner, mint);
  const holderCollateral = ata(collateral, holder);
  const makerCollateral = ata(collateral, writer);
  const accounts = { offer, vault, holder, maker: writer, yesMint: yes, collateralMint: collateral,
    holderYes: ata(yes, holder), makerYes: ata(yes, writer), holderCollateral, makerCollateral };
  const measured = { holderYes: accounts.holderYes, holderCollateral, makerYes: accounts.makerYes, makerCollateral, vault };
  const marketSnapshot = async () => {
    const snapshot = await client.fetchMarket(market);
    assert(snapshot?.authority.equals(holder) && snapshot.collateralMint.equals(collateral), "Unexpected Predict market or authority");
    return snapshot;
  };
  const swap = async (signer, direction, amountIn, snapshot) => client.ix.swap({ signer, market, direction, amountIn,
    creatorAuthority: holder, minOutput: minOutput(quoteSwap(snapshot, direction, amountIn)) });
  const signatures = {};
  const now = await chainTime(connection);
  if (!evidence.marketEnd) { evidence.marketEnd = now + 4 * 86_400; journal.save(); }
  signatures.market = await send("market", async () => {
    if (!local) {
      return { units: CU.HEAVY, instructions: [
        await client.ix.initializeMarket({ authority: holder, marketId, endTs: evidence.marketEnd,
          name: "Outcome Backstop · Devnet", initialPriceBps: 5000, collateralMint: collateral }),
        await client.ix.depositLiquidity({ signer: holder, market, amount: 50n * M, collateralMint: collateral }),
      ] };
    }
    const rent = await connection.getMinimumBalanceForRentExemption(MINT_SIZE);
    const mintIxs = [[yes, "backstop-local-yes"], [collateral, "backstop-local-usdc"]].flatMap(([mint, seedText]) => [
      SystemProgram.createAccountWithSeed({ fromPubkey: holder, newAccountPubkey: mint, basePubkey: holder,
        seed: seedText, lamports: rent, space: MINT_SIZE, programId: TOKEN_PROGRAM_ID }),
      createInitializeMint2Instruction(mint, 6, holder, null),
    ]);
    return { instructions: [...mintIxs, createAta(collateral, holder),
      createMintToInstruction(collateral, holderCollateral, holder, 200n * M)] };
  });
  signatures.buy = await send("buy", async () => ({ units: CU.HEAVY, instructions: local
    ? [createAta(yes, holder), createMintToInstruction(yes, accounts.holderYes, holder, 10n * M)]
    : [createAta(yes, holder), createAta(no, holder), createAta(collateral, PROTOCOL_DAO),
      await swap(holder, "usdcToYes", 5_000_000, await marketSnapshot())] }));
  const buy = await receipt(connection, signatures.buy);
  const buyBefore = balances(buy, measured, "preTokenBalances");
  const buyAfter = balances(buy, measured, "postTokenBalances");
  const lot = buyAfter.holderYes - buyBefore.holderYes;
  const entry = local ? 6n * M : buyBefore.holderCollateral - buyAfter.holderCollateral;
  assert(lot > 0n && entry > 0n, "Buy receipt omitted the YES acquisition or cost");
  if (!evidence.terms) {
    const before = local ? 6 * Number(M) : quoteSwap(await marketSnapshot(), "yesToUsdc", Number(lot)).out;
    const payout = BigInt(Math.floor(before * 0.8));
    assert(payout > 0n && payout <= lot, "Unexpected same-lot quote");
    evidence.terms = { before, payout: payout.toString(), premium: (payout / 20n).toString(),
      acceptUntil: now + 86_400, exerciseUntil: now + 172_800 };
    journal.save();
  }
  const { before, acceptUntil, exerciseUntil } = evidence.terms;
  const payout = BigInt(evidence.terms.payout);
  const premium = BigInt(evidence.terms.premium);
  signatures.protect = await send("protect", async () => {
    const makerRent = (await Promise.all([0, 186, 165].map(size => connection.getMinimumBalanceForRentExemption(size))))
      .reduce((a, b) => a + b, 0);
    const shortage = makerRent - await connection.getBalance(writer, "confirmed");
    return { units: CU.HEAVY, signers: [maker], instructions: [
      ...(shortage > 0 ? [SystemProgram.transfer({ fromPubkey: holder, toPubkey: writer, lamports: shortage })] : []),
      createAta(collateral, writer), createAta(yes, writer), ...(local ? [] : [createAta(no, writer)]),
      createTransferCheckedInstruction(holderCollateral, collateral, makerCollateral, holder, 90n * M, 6),
      fundOffer(accounts, { nonce, lot, payout, premium, acceptUntil, exerciseUntil }), acceptOffer(accounts),
    ] };
  });
  signatures.exercise = await send("exercise", async () => ({ units: CU.HEAVY, signers: local ? [] : [maker], instructions: [
    ...(local ? [] : [await swap(writer, "usdcToNo", 65_000_000, await marketSnapshot())]), exerciseOffer(accounts),
  ] }));
  const exercise = await receipt(connection, signatures.exercise);
  const pre = balances(exercise, measured, "preTokenBalances");
  const post = balances(exercise, measured, "postTokenBalances");
  assert.deepEqual([post.holderYes - pre.holderYes, post.makerYes - pre.makerYes,
    post.holderCollateral - pre.holderCollateral, post.vault - pre.vault], [-lot, lot, payout, -payout]);
  const after = local ? 1_500_000 : quoteSwap(await marketSnapshot(), "yesToUsdc", Number(lot)).out;
  assert(BigInt(after) < payout, "The staged quote must drop below the strike");
  const data = { mode: local ? "LOCAL VALIDATOR FIXTURE · illustrative prices" : "LIVE · SOLANA DEVNET",
    market: market.toBase58(), maker: writer.toBase58(), holder: holder.toBase58(), marketId,
    yesMint: yes.toBase58(), collateralMint: collateral.toBase58(), offer: offer.toBase58(), vault: vault.toBase58(),
    signatures, lot, payout, premium, entryCost: entry, beforeExercise: pre, afterExercise: post,
    marketQuote: { before, after }, payoff: { unprotected: BigInt(after) - entry, protected: payout - premium - entry } };
  // Save the public proof in JSON form so the first run and every replay have identical types.
  evidence.smoke = JSON.parse(JSON.stringify(data, (_, value) => typeof value === "bigint" ? value.toString() : value));
  journal.save();
  return evidence.smoke;
}
