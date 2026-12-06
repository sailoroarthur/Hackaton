import assert from "node:assert/strict";
import { AccountLayout, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { PublicKey, SystemProgram, SYSVAR_CLOCK_PUBKEY, TransactionInstruction } from "@solana/web3.js";
import {
  BACKSTOP_PROGRAM_ID,
  decodeOffer,
  fundOffer,
  offerAddresses,
  reclaimOffer,
} from "../backstop/instructions.mjs";
import { sendConfirmed } from "../backstop/rpc.mjs";

export const OFFER_BYTES = 186;
const NONCE_PREFIX = 0x4f42n; // Outcome Backstop inventory, independent from smoke offers.
const MAX_GENERATION = 0xffffffffn;
const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

export function inventorySlots(config) {
  assert(config.lotRaw.length > 0 && config.lotRaw.length <= 255, "Invalid inventory lot count");
  assert(Number.isInteger(config.maxLockedOffers) && config.maxLockedOffers > 0, "Invalid offer cap");
  assert(BigInt(config.maxLockedCollateralRaw) > 0n, "Invalid collateral cap");
  const lotSizes = config.lotRaw.map((value) => BigInt(value));
  assert(lotSizes.every((value) => value > 0n) && new Set(lotSizes).size === lotSizes.length, "Invalid lot sizes");
  const tierIds = new Set();
  for (const tier of config.tiers) {
    assert(Number.isInteger(tier.id) && tier.id >= 1 && tier.id <= 255 && !tierIds.has(tier.id), "Invalid tier");
    assert(Number.isInteger(tier.spotFactorBps) && tier.spotFactorBps > 0 && tier.spotFactorBps <= 10_000, "Invalid strike factor");
    assert(Number.isInteger(tier.acceptSeconds) && Number.isInteger(tier.exerciseSeconds) &&
      tier.acceptSeconds > 0 && tier.exerciseSeconds > tier.acceptSeconds && tier.exerciseSeconds <= 172_800, "Invalid expiry");
    tierIds.add(tier.id);
  }
  return config.tiers.flatMap((tier) => lotSizes.map((lot, index) => ({
    ...tier,
    lot,
    slotKey: (BigInt(tier.id) << 8n) | BigInt(index + 1),
  })));
}

function nonceOf(slotKey, generation) {
  assert(generation > 0n && generation <= MAX_GENERATION, "Inventory generation exceeded u32");
  return (NONCE_PREFIX << 48n) | (slotKey << 32n) | generation;
}

function deriveSlot(nonce) {
  return nonce >> 48n === NONCE_PREFIX ? (nonce >> 32n) & 0xffffn : null;
}

export function isExpired(offer, now) {
  return (offer.state === "open" && now >= offer.acceptUntil) ||
    (offer.state === "active" && now >= offer.exerciseUntil);
}

const locksFunds = (offer) => offer.state === "open" || offer.state === "active";
const cutoff = (marketEnd, now, duration) => Math.min(Number(marketEnd) - 1, now + duration);

export function fundingMemo(offer, market, quote) {
  const values = [quote.intrinsicRaw, quote.timeValueRaw, quote.liquidityRaw, quote.carryRaw];
  assert(values.every((part) => typeof part === "bigint" && part >= 0n), "Invalid premium components");
  assert(values.reduce((sum, part) => sum + part, 0n) === quote.premiumRaw, "Maker premium components do not reconcile");
  assert(Number.isSafeInteger(quote.observedAtUnixSeconds) && Number.isSafeInteger(quote.sellQuoteRaw) &&
    quote.sellQuoteRaw >= 0 && Number.isFinite(quote.spot) && quote.spot > 0 && quote.spot < 1, "Invalid quote metadata");
  const memo = {
    v: 1,
    offer: offer.toBase58(),
    market: market.toBase58(),
    obs: quote.observedAtUnixSeconds,
    price: quote.sellQuoteRaw,
    spot: quote.spot,
    intrinsic: values[0].toString(),
    time: values[1].toString(),
    impact: values[2].toString(),
    carry: values[3].toString(),
  };
  return new TransactionInstruction({
    programId: MEMO_PROGRAM,
    keys: [],
    data: Buffer.from(JSON.stringify(memo), "utf8"),
  });
}

export async function chainTime(connection) {
  const clock = await connection.getAccountInfo(SYSVAR_CLOCK_PUBKEY, "confirmed");
  assert(clock?.data.length >= 40, "Confirmed clock unavailable");
  const unix = Number(clock.data.readBigInt64LE(32));
  assert(Number.isSafeInteger(unix) && unix > 0, "Invalid clock account");
  return unix;
}

async function findMakerOffers(connection, maker) {
  const accounts = await connection.getProgramAccounts(BACKSTOP_PROGRAM_ID, {
    commitment: "confirmed",
    filters: [{ dataSize: OFFER_BYTES }, { memcmp: { offset: 8, bytes: maker.toBase58() } }],
  });
  return accounts.map(({ pubkey, account }) => {
    const terms = decodeOffer(account.data);
    const { offer, vault } = offerAddresses(maker, terms.nonce);
    assert(pubkey.equals(offer) && terms.maker.equals(maker), "Maker offer PDA mismatch");
    return { ...terms, offer, vault, slotKey: deriveSlot(terms.nonce) };
  });
}

async function assertVault(connection, expected) {
  const info = await connection.getAccountInfo(expected.vault, "confirmed");
  assert(info?.owner.equals(TOKEN_PROGRAM_ID), "Funded vault is not a legacy SPL account");
  const token = AccountLayout.decode(info.data);
  assert(token.owner.equals(expected.offer) && token.mint.equals(expected.collateralMint) &&
    token.amount >= expected.payout, "Funded vault does not match the offer");
  return token.amount;
}

export async function manageInventory({
  connection, signer, payer = signer, market, yesMint, collateralMint, marketEnd, makerCollateral, config, quoteTerms, reclaimOnly = false,
  send = (_name, instructions, signers) => sendConfirmed(connection, payer, instructions, signers),
}) {
  const maker = signer.publicKey;
  const sponsored = !payer.publicKey.equals(maker);
  const extraSigners = sponsored ? [signer] : [];
  const slots = inventorySlots(config);
  const actions = { funded: [], reclaimed: [], offers: [], skipped: [] };
  const belongsToMarket = (item) => item.yesMint.equals(yesMint) && item.collateralMint.equals(collateralMint);
  let offers = await findMakerOffers(connection, maker);
  const now = BigInt(await chainTime(connection));

  // Reclaim only this bot's expired offers. The local smoke may share its signer.
  for (const item of offers.filter((offer) => offer.slotKey !== null && belongsToMarket(offer) && isExpired(offer, now))) {
    const signature = await send(`reclaim-${item.offer}`, [reclaimOffer({
      ...item, maker, collateralMint, makerCollateral,
    })], extraSigners);
    assert.equal(await connection.getAccountInfo(item.vault, "confirmed"), null, "Reclaimed vault must close");
    actions.reclaimed.push({ offer: item.offer.toBase58(), signature });
  }

  if (actions.reclaimed.length > 0) offers = await findMakerOffers(connection, maker);
  const rentRequired = sponsored && !reclaimOnly
    ? (await connection.getMinimumBalanceForRentExemption(OFFER_BYTES))
      + (await connection.getMinimumBalanceForRentExemption(AccountLayout.span))
      + (await connection.getMinimumBalanceForRentExemption(0))
    : 0;
  for (const slot of reclaimOnly ? [] : slots) {
    const currentTime = await chainTime(connection);
    const sameSlot = offers.filter((offer) => offer.slotKey === slot.slotKey && belongsToMarket(offer));
    if (sameSlot.some((offer) => offer.state === "open" && offer.acceptUntil > BigInt(currentTime))) continue;
    const locked = offers.filter(locksFunds);
    if (locked.length >= config.maxLockedOffers) {
      actions.skipped.push({ slot: Number(slot.slotKey), reason: "offer cap" });
      continue;
    }
    const exerciseUntil = cutoff(marketEnd, currentTime, slot.exerciseSeconds);
    const acceptUntil = Math.min(exerciseUntil - 1, currentTime + slot.acceptSeconds);
    if (exerciseUntil - currentTime <= 2 || acceptUntil <= currentTime) {
      actions.skipped.push({ slot: Number(slot.slotKey), reason: "market expiry" });
      continue;
    }
    const quoted = await quoteTerms({ ...slot, exerciseUntil, currentTime });
    const { payout, premiumRaw } = quoted;
    const lockedCollateral = locked
      .filter((item) => item.collateralMint.equals(collateralMint))
      .reduce((total, item) => total + item.payout, 0n);
    if (lockedCollateral + payout > BigInt(config.maxLockedCollateralRaw)) {
      actions.skipped.push({ slot: Number(slot.slotKey), reason: "collateral cap" });
      continue;
    }
    const latest = offers
      .filter((offer) => offer.slotKey === slot.slotKey)
      .reduce((max, offer) => (offer.nonce & MAX_GENERATION) > max ? offer.nonce & MAX_GENERATION : max, 0n);
    const nonce = nonceOf(slot.slotKey, latest + 1n);
    const { offer, vault } = offerAddresses(maker, nonce);
    const terms = { nonce, lot: slot.lot, payout, premium: premiumRaw, acceptUntil, exerciseUntil };
    const funding = [];
    if (sponsored) {
      const makerBalance = await connection.getBalance(maker, "confirmed");
      const shortage = rentRequired - makerBalance;
      if (shortage > 0) {
        funding.push(SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: maker, lamports: shortage }));
      }
    }
    const signature = await send(`inventory-${offer}`, [
      ...funding,
      fundOffer({ offer, vault, maker, yesMint, collateralMint, makerCollateral }, terms),
      fundingMemo(offer, market, quoted),
    ], extraSigners);
    const created = { ...terms, offer, vault, yesMint, collateralMint, slotKey: slot.slotKey, state: "open" };
    await assertVault(connection, created);
    offers.push(created);
    actions.funded.push({ offer: offer.toBase58(), vault: vault.toBase58(), signature });
  }

  const refreshed = await findMakerOffers(connection, maker);
  const finalTime = BigInt(await chainTime(connection));
  for (const item of refreshed.filter((offer) => offer.slotKey !== null && belongsToMarket(offer) &&
    offer.state === "open" && offer.acceptUntil > finalTime)) {
    const vaultBalanceRaw = await assertVault(connection, item);
    actions.offers.push({
      offer: item.offer.toBase58(),
      vault: item.vault.toBase58(),
      lotRaw: item.lot.toString(),
      payoutRaw: item.payout.toString(),
      premiumRaw: item.premium.toString(),
      acceptUntil: Number(item.acceptUntil),
      exerciseUntil: Number(item.exerciseUntil),
      vaultBalanceRaw: vaultBalanceRaw.toString(),
    });
  }
  return actions;
}
