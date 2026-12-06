import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { MintLayout, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { Keypair } from "@solana/web3.js";
import { marketState, quoteSwap } from "../../scripts/pm-amm/upstream-helpers.ts";
import { quoteConfirmedPool, readConfirmedPool, reconcileFundedPremium } from "../src/live-premium.mjs";
import { quotePutPremium } from "../src/premium.ts";

const { BN } = createRequire(import.meta.url)("@anchor-lang/core");
const now = 1_800_000_000;
const resolution = now + 86_400;
const lastAccrual = now - 10_000;
const market = Keypair.generate().publicKey;
const yesMint = Keypair.generate().publicKey;
const noMint = Keypair.generate().publicKey;
const collateralMint = Keypair.generate().publicKey;
const programId = Keypair.generate().publicKey;
const reserved = 1_000_000_000n << 48n;
const marketAccount = {
  marketId: new BN("23"),
  yesMint,
  noMint,
  collateralMint,
  startTs: new BN(String(now - 20_000)),
  endTs: new BN(String(resolution)),
  lastAccrualTs: new BN(String(lastAccrual)),
  lZero: new BN(String(8_000_000n << 48n)),
  reserveYes: new BN(String(reserved)),
  reserveNo: new BN(String(reserved)),
  resolved: false,
  winningSide: 0,
};
const pool = {
  market,
  marketAccount,
  yesMint,
  collateralMint,
  slot: 444,
  observedAtUnixSeconds: now - 2,
  marketEndsAtUnixSeconds: resolution,
  lastAccrualUnixSeconds: lastAccrual,
};
const terms = { lotRaw: 2_000_000n, payoutRaw: 900_000n, exerciseUntilUnixSeconds: now + 3_600 };

function mintAccount(decimals, owner = TOKEN_PROGRAM_ID) {
  const data = Buffer.alloc(MintLayout.span);
  MintLayout.encode({
    mintAuthorityOption: 0,
    mintAuthority: market,
    supply: 0n,
    isInitialized: true,
    decimals,
    freezeAuthorityOption: 0,
    freezeAuthority: market,
  }, data);
  return { owner, data };
}

function fixture({ accountOwner = programId, decimals = 6, blockTime = now - 2 } = {}) {
  const marketData = Buffer.from([23]);
  const connection = {
    async getMultipleAccountsInfoAndContext(keys, commitment) {
      assert.deepEqual(keys, [market, yesMint, collateralMint]);
      assert.equal(commitment, "confirmed");
      return {
        context: { slot: 444 },
        value: [{ owner: accountOwner, data: marketData }, mintAccount(decimals), mintAccount(6)],
      };
    },
    async getBlockTime(slot) {
      assert.equal(slot, 444);
      return blockTime;
    },
  };
  const client = {
    programId,
    collateralMint,
    marketPda(id) {
      assert.equal(id, 23n);
      return market;
    },
    yesMint: () => yesMint,
    noMint: () => noMint,
    program: { coder: { accounts: { decode(accountName, bytes) {
      assert.equal(accountName, "market");
      assert.equal(bytes, marketData);
      return marketAccount;
    } } } },
  };
  return [connection, client, market];
}

test("reads Predict state and verified mint data at one confirmed slot", async () => {
  assert.deepEqual(await readConfirmedPool(...fixture()), pool);
  await assert.rejects(readConfirmedPool(...fixture({ accountOwner: yesMint })), /not a Predict market/);
  await assert.rejects(readConfirmedPool(...fixture({ decimals: 9 })), /six decimals/);
  await assert.rejects(readConfirmedPool(...fixture({ blockTime: null })), /no block time/);
});

test("accrues pool reserves before premium pricing and uses the exact fee-inclusive sell quote", () => {
  const accrued = marketState(marketAccount, now);
  const quote = quoteConfirmedPool(pool, terms, now);
  const model = quotePutPremium({
    reserveYes: accrued.x,
    reserveNo: accrued.y,
    effectiveLiquidity: accrued.lEff,
    observedAtUnixSeconds: pool.observedAtUnixSeconds,
    nowUnixSeconds: now,
    marketEndsAtUnixSeconds: resolution,
    ...terms,
  });
  assert(accrued.x < Number(reserved >> 48n));
  for (const name of Object.keys(model)) assert.equal(quote[name], model[name]);
  const exactSell = quoteSwap(marketAccount, "yesToUsdc", Number(terms.lotRaw), now);
  assert(exactSell.fee > 0);
  assert.equal(quote.sellProceedsRaw, BigInt(exactSell.out));
  assert.equal(quote.sellFeeRaw, BigInt(exactSell.fee));
  assert.equal(quote.netFloorRaw, terms.payoutRaw - quote.premiumRaw);
});

test("rejects stale or future RPC snapshots while an older swap can still be accrued", () => {
  assert.doesNotThrow(() => quoteConfirmedPool(pool, terms, now));
  assert.throws(() => quoteConfirmedPool({ ...pool, observedAtUnixSeconds: now - 31 }, terms, now), /stale/);
  assert.throws(() => quoteConfirmedPool({ ...pool, observedAtUnixSeconds: now + 1 }, terms, now), /future/);
  assert.throws(() => quoteConfirmedPool({ ...pool, marketAccount: { ...marketAccount, resolved: true } }, terms, now), /not open/);
  assert.throws(() => quoteConfirmedPool(pool, { ...terms, exerciseUntilUnixSeconds: resolution }, now), /expiry/);
});

test("reconciles all four premium components and exact on-chain economic terms", () => {
  const quote = quoteConfirmedPool(pool, terms, now);
  const offer = {
    lot: quote.lotRaw,
    payout: quote.payoutRaw,
    premium: quote.premiumRaw,
    exerciseUntil: BigInt(quote.exerciseUntilUnixSeconds),
    yesMint,
    collateralMint,
  };
  assert.equal(reconcileFundedPremium(quote, offer), true);
  assert.equal(reconcileFundedPremium({ ...quote, carryRaw: quote.carryRaw + 1n }, offer), false);
  assert.equal(reconcileFundedPremium({ ...quote, premiumRaw: quote.premiumRaw + 1n }, offer), false);
  assert.equal(reconcileFundedPremium(quote, { ...offer, premium: offer.premium + 1n }), false);
  assert.equal(reconcileFundedPremium(quote, { ...offer, lot: offer.lot + 1n }), false);
  assert.equal(reconcileFundedPremium(quote, { ...offer, payout: offer.payout + 1n }), false);
  assert.equal(reconcileFundedPremium(quote, { ...offer, exerciseUntil: offer.exerciseUntil + 1n }), false);
  assert.equal(reconcileFundedPremium(quote, { ...offer, yesMint: noMint }), false);
});
