import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { PublicKey } from "@solana/web3.js";
import { readConfirmedPool, quoteConfirmedPool } from "../../app/src/live-premium.mjs";
import { marketState } from "../pm-amm/upstream-helpers.ts";
import { manageInventory } from "../maker/inventory.mjs";

const config = JSON.parse(readFileSync(new URL("../maker/inventory.json", import.meta.url), "utf8"));
export const offerCount = config.lotRaw.length * config.tiers.length;

export async function seedInventory({ connection, payer, maker, client, journal, send, local = false }, smoke) {
  if (journal.state.evidence.inventory) return journal.state.evidence.inventory;
  const market = new PublicKey(smoke.market);
  const yesMint = new PublicKey(smoke.yesMint);
  const collateralMint = new PublicKey(smoke.collateralMint);
  const makerCollateral = getAssociatedTokenAddressSync(collateralMint, maker.publicKey);
  const report = await manageInventory({ connection, signer: maker, payer, market, yesMint, collateralMint, makerCollateral, config,
    marketEnd: journal.state.evidence.marketEnd,
    send: (name, instructions, signers) => send(name, () => ({ instructions, signers })),
    async quoteTerms({ lot, spotFactorBps, exerciseUntil, currentTime }) {
      if (local) return { payout: lot * BigInt(spotFactorBps) / 20_000n, premiumRaw: lot / 20n, intrinsicRaw: 0n,
        timeValueRaw: lot / 20n, liquidityRaw: 0n, carryRaw: 0n, spot: 0.5,
        sellQuoteRaw: Number(lot / 2n), observedAtUnixSeconds: currentTime };
      const pool = await readConfirmedPool(connection, client, market);
      const clock = Math.max(currentTime, pool.observedAtUnixSeconds);
      const spot = marketState(pool.marketAccount, clock).price;
      const payout = BigInt(Math.max(1, Math.floor(Number(lot) * spot * spotFactorBps / 10_000)));
      const quote = quoteConfirmedPool(pool, { lotRaw: lot, payoutRaw: payout, exerciseUntilUnixSeconds: exerciseUntil }, clock);
      return { ...quote, payout, sellQuoteRaw: Number(quote.sellProceedsRaw) };
    } });
  assert.equal(report.offers.length, offerCount, `Expected ${offerCount} funded offers`);
  const offers = report.offers.sort((a, b) => a.offer.localeCompare(b.offer)).map((offer) => {
    const signature = journal.state.transactions[`inventory-${offer.offer}`]?.signature;
    assert(signature, `Funding receipt is missing for ${offer.offer}`);
    return { ...offer, signature };
  });
  journal.state.evidence.inventory = offers;
  journal.save();
  console.log(`PASS inventory ${offers.length} funded vaults`);
  return offers;
}
