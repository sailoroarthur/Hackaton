import { estimateSwapOutput, priceFromReserves } from "@pm-amm/sdk/math";

const SECONDS_PER_DAY = 86_400;
const MAX_QUOTE_AGE_SECONDS = 30;
const MAX_TERM_SECONDS = 2 * SECONDS_PER_DAY;
const MAX_LOT_RAW = 1_000_000_000_000n;
const TIME_RATE = 0.10;
const STRIKE_BAND = 0.25;
const MAX_LIQUIDITY_SPREAD = 0.05;
const DAILY_COLLATERAL_CARRY = 0.02;

export interface PremiumQuoteInput {
  /** Accrued pm-AMM reserves and effective liquidity in raw collateral units. */
  reserveYes: number;
  reserveNo: number;
  effectiveLiquidity: number;
  observedAtUnixSeconds: number;
  nowUnixSeconds: number;
  exerciseUntilUnixSeconds: number;
  marketEndsAtUnixSeconds: number;
  /** The verified YES and collateral mints must each have six decimals. */
  lotRaw: bigint;
  payoutRaw: bigint;
}

export interface PremiumQuote {
  spot: number;
  strike: number;
  strikeDistance: number;
  remainingSeconds: number;
  probeInputRaw: number;
  probePriceAfter: number;
  intrinsicRaw: bigint;
  timeValueRaw: bigint;
  liquidityRaw: bigint;
  carryRaw: bigint;
  premiumRaw: bigint;
}

export function quotePutPremium(input: PremiumQuoteInput): PremiumQuote {
  const { reserveYes, reserveNo, effectiveLiquidity, lotRaw, payoutRaw } = input;
  const { nowUnixSeconds, observedAtUnixSeconds, exerciseUntilUnixSeconds, marketEndsAtUnixSeconds } = input;

  if (lotRaw <= 0n || lotRaw > MAX_LOT_RAW || payoutRaw <= 0n || payoutRaw > lotRaw) {
    throw new RangeError("Invalid lot or strike payout");
  }

  const timestamps = [observedAtUnixSeconds, nowUnixSeconds, exerciseUntilUnixSeconds, marketEndsAtUnixSeconds];
  if (!timestamps.every((timestamp) => Number.isSafeInteger(timestamp) && timestamp >= 0)) {
    throw new RangeError("Invalid quote timestamps");
  }

  const age = nowUnixSeconds - observedAtUnixSeconds;
  if (age < 0 || age > MAX_QUOTE_AGE_SECONDS) {
    throw new RangeError("Market snapshot is stale or from the future");
  }

  const remainingSeconds = exerciseUntilUnixSeconds - nowUnixSeconds;
  if (remainingSeconds <= 0 || remainingSeconds > MAX_TERM_SECONDS || exerciseUntilUnixSeconds >= marketEndsAtUnixSeconds) {
    throw new RangeError("Exercise expiry is outside the supported term");
  }

  if (![reserveYes, reserveNo, effectiveLiquidity].every(Number.isFinite)
      || reserveYes < 0 || reserveNo < 0 || effectiveLiquidity <= 0) {
    throw new RangeError("Invalid accrued pool state");
  }

  const lot = Number(lotRaw);
  const payout = Number(payoutRaw);
  const strike = payout / lot;
  const spot = priceFromReserves(reserveYes, reserveNo, effectiveLiquidity);
  if (spot <= 0 || spot >= 1) {
    throw new RangeError("YES spot is outside the supported range");
  }

  const probeInputRaw = Math.max(1, Math.floor(lot * spot));
  const probe = estimateSwapOutput(reserveYes, reserveNo, effectiveLiquidity, probeInputRaw, "yes");
  if (!Number.isFinite(probe.output) || probe.output <= 0 || !Number.isFinite(probe.priceAfter)) {
    throw new RangeError("Unable to estimate YES buy impact");
  }

  const strikeDistance = strike - spot;
  const strikeWeight = Math.max(0, 1 - Math.max(0, -strikeDistance) / STRIKE_BAND);
  const termDays = remainingSeconds / SECONDS_PER_DAY;
  const liquiditySpread = Math.min(MAX_LIQUIDITY_SPREAD, Math.max(0, probe.priceAfter - spot));
  const intrinsicRaw = BigInt(Math.ceil(lot * Math.max(0, strikeDistance)));
  const timeValueRaw = BigInt(Math.ceil(payout * TIME_RATE * Math.sqrt(termDays) * strikeWeight));
  const liquidityRaw = BigInt(Math.ceil(lot * liquiditySpread));
  const carryRaw = BigInt(Math.ceil(payout * DAILY_COLLATERAL_CARRY * termDays));
  const premiumRaw = intrinsicRaw + timeValueRaw + liquidityRaw + carryRaw;

  if (premiumRaw >= payoutRaw) {
    throw new RangeError("Model declined the quote because premium reaches the payout");
  }

  return {
    spot,
    strike,
    strikeDistance,
    remainingSeconds,
    probeInputRaw,
    probePriceAfter: probe.priceAfter,
    intrinsicRaw,
    timeValueRaw,
    liquidityRaw,
    carryRaw,
    premiumRaw,
  };
}
