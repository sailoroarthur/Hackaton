import assert from "node:assert/strict";
import { test } from "node:test";
import { estimateSwapOutput, phi, priceFromReserves } from "@pm-amm/sdk/math";
import { quotePutPremium } from "../src/premium.ts";

const now = 1_800_000_000;
const effectiveLiquidity = 2_000_000_000;
const reserves = phi(0) * effectiveLiquidity;

const input = {
  reserveYes: reserves,
  reserveNo: reserves,
  effectiveLiquidity,
  observedAtUnixSeconds: now - 4,
  nowUnixSeconds: now,
  exerciseUntilUnixSeconds: now + 12 * 3_600,
  marketEndsAtUnixSeconds: now + 3 * 86_400,
  lotRaw: 100_000_000n,
  payoutRaw: 35_000_000n,
};

test("computes and reconciles each raw-unit charge from the pinned pm-AMM math", () => {
  const quote = quotePutPremium(input);
  assert.equal(quote.spot, priceFromReserves(reserves, reserves, effectiveLiquidity));
  assert.equal(quote.strike, 0.35);
  assert.equal(quote.probeInputRaw, Math.floor(Number(input.lotRaw) * quote.spot));
  assert.equal(quote.probePriceAfter, estimateSwapOutput(reserves, reserves, effectiveLiquidity, quote.probeInputRaw, "yes").priceAfter);
  assert.equal(quote.intrinsicRaw, 0n);
  assert.equal(quote.liquidityRaw, BigInt(Math.ceil(Number(input.lotRaw) * Math.min(0.05, quote.probePriceAfter - quote.spot))));
  assert.equal(quote.carryRaw, 350_000n);
  assert.equal(quote.premiumRaw, quote.intrinsicRaw + quote.timeValueRaw + quote.liquidityRaw + quote.carryRaw);
  assert.deepEqual(quotePutPremium(input), quote);
});

test("charges more at higher strikes, longer terms and lower pool liquidity", () => {
  const base = quotePutPremium(input);
  const higherStrike = quotePutPremium({ ...input, payoutRaw: 62_500_000n });
  assert.equal(higherStrike.intrinsicRaw, 12_500_000n);
  assert(higherStrike.timeValueRaw > base.timeValueRaw);
  assert(higherStrike.premiumRaw > base.premiumRaw);

  const longerTerm = quotePutPremium({ ...input, exerciseUntilUnixSeconds: now + 86_400 });
  assert(longerTerm.timeValueRaw > base.timeValueRaw);
  assert(longerTerm.carryRaw > base.carryRaw);
  assert(longerTerm.premiumRaw > base.premiumRaw);

  const lowerLiquidity = quotePutPremium({
    ...input,
    reserveYes: reserves / 10,
    reserveNo: reserves / 10,
    effectiveLiquidity: effectiveLiquidity / 10,
  });
  assert.equal(lowerLiquidity.spot, base.spot);
  assert(lowerLiquidity.liquidityRaw > base.liquidityRaw);
  assert(lowerLiquidity.premiumRaw > base.premiumRaw);
});

test("declines stale, future, expired, oversized and invalid inputs", () => {
  const invalidCases = [
    [{ observedAtUnixSeconds: now - 31 }, /snapshot/],
    [{ observedAtUnixSeconds: now + 1 }, /snapshot/],
    [{ exerciseUntilUnixSeconds: now }, /expiry/],
    [{ exerciseUntilUnixSeconds: now + 1, marketEndsAtUnixSeconds: now + 1 }, /expiry/],
    [{ exerciseUntilUnixSeconds: now + 172_801 }, /expiry/],
    [{ lotRaw: 1_000_000_000_001n }, /lot/],
    [{ payoutRaw: input.lotRaw + 1n }, /payout/],
    [{ effectiveLiquidity: 0 }, /pool/],
    [{ reserveNo: Number.NaN }, /pool/],
  ];
  for (const [overrides, pattern] of invalidCases) {
    assert.throws(() => quotePutPremium({ ...input, ...overrides }), pattern);
  }
  assert.doesNotThrow(() => quotePutPremium({ ...input, observedAtUnixSeconds: now - 30 }));
});

test("declines a quote when premium consumes the full payout", () => {
  assert.throws(() => quotePutPremium({
    ...input,
    reserveYes: reserves * 6,
    payoutRaw: input.lotRaw,
    exerciseUntilUnixSeconds: now + 172_800,
  }), /premium reaches the payout/);
});
