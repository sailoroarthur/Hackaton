import { TOKEN_PROGRAM_ID, unpackMint } from "@solana/spl-token";
import { marketState, quoteSwap } from "../../scripts/pm-amm/upstream-helpers.ts";
import { quotePutPremium } from "./premium.ts";

/**
 * Read the market and both priced mints in one confirmed RPC context. Keep the
 * slot's block time with the snapshot so a fast response from a lagged node is
 * still recognizable as stale.
 * @param {import("@solana/web3.js").Connection} connection
 * @param {import("@pm-amm/sdk").PmAmmClient} client
 * @param {import("@solana/web3.js").PublicKey} market
 */
export async function readConfirmedPool(connection, client, market) {
  const yesMint = client.yesMint(market);
  const collateralMint = client.collateralMint;
  const { context, value } = await connection.getMultipleAccountsInfoAndContext(
    [market, yesMint, collateralMint],
    "confirmed",
  );
  const [marketInfo, yesInfo, collateralInfo] = value;
  if (!marketInfo || !marketInfo.owner.equals(client.programId)) {
    throw new Error("The selected account is not a Predict market");
  }
  /** @type {import("@pm-amm/sdk").MarketAccount} */
  const marketAccount = client.program.coder.accounts.decode("market", marketInfo.data);
  if (!market.equals(client.marketPda(BigInt(marketAccount.marketId.toString())))
      || !marketAccount.yesMint.equals(yesMint)
      || !marketAccount.noMint.equals(client.noMint(market))
      || !marketAccount.collateralMint.equals(collateralMint)) {
    throw new Error("The selected market or its mints do not match Predict's addresses");
  }
  for (const [address, info] of [[yesMint, yesInfo], [collateralMint, collateralInfo]]) {
    const mint = unpackMint(address, info, TOKEN_PROGRAM_ID);
    if (!mint.isInitialized || mint.decimals !== 6) {
      throw new Error("Predict quotes require initialized legacy mints with six decimals");
    }
  }

  const slot = context.slot;
  const observedAtUnixSeconds = await connection.getBlockTime(slot);
  if (observedAtUnixSeconds === null || !Number.isSafeInteger(observedAtUnixSeconds)) {
    throw new Error("The confirmed market slot has no block time. Try again.");
  }

  return {
    market,
    marketAccount,
    yesMint,
    collateralMint,
    slot,
    observedAtUnixSeconds,
    marketEndsAtUnixSeconds: marketAccount.endTs.toNumber(),
    lastAccrualUnixSeconds: marketAccount.lastAccrualTs.toNumber(),
  };
}

/**
 * @param {Awaited<ReturnType<typeof readConfirmedPool>>} pool
 * @param {{lotRaw: bigint, payoutRaw: bigint, exerciseUntilUnixSeconds: number}} terms
 * @param {number} [nowUnixSeconds]
 */
export function quoteConfirmedPool(pool, terms, nowUnixSeconds = Math.floor(Date.now() / 1000)) {
  const { market, marketAccount, yesMint, collateralMint, slot, observedAtUnixSeconds,
    marketEndsAtUnixSeconds, lastAccrualUnixSeconds } = pool;
  const { lotRaw, payoutRaw, exerciseUntilUnixSeconds } = terms;
  if (marketAccount.resolved || marketAccount.winningSide !== 0
      || nowUnixSeconds < marketAccount.startTs.toNumber()
      || nowUnixSeconds >= marketEndsAtUnixSeconds) {
    throw new Error("This Predict market is not open");
  }
  if (lastAccrualUnixSeconds > nowUnixSeconds) {
    throw new Error("The pool's last accrual is ahead of the quote clock");
  }
  const accrued = marketState(marketAccount, nowUnixSeconds);
  const quote = quotePutPremium({
    reserveYes: accrued.x,
    reserveNo: accrued.y,
    effectiveLiquidity: accrued.lEff,
    observedAtUnixSeconds,
    nowUnixSeconds,
    marketEndsAtUnixSeconds,
    lotRaw,
    payoutRaw,
    exerciseUntilUnixSeconds,
  });
  // quotePutPremium bounds lotRaw below Number.MAX_SAFE_INTEGER.
  const sell = quoteSwap(marketAccount, "yesToUsdc", Number(lotRaw), nowUnixSeconds);
  if (!Number.isSafeInteger(sell.out) || !Number.isSafeInteger(sell.fee)) {
    throw new Error("The exact sell quote is outside the supported raw-unit range");
  }
  return {
    ...quote,
    lotRaw,
    payoutRaw,
    exerciseUntilUnixSeconds,
    market,
    yesMint,
    collateralMint,
    slot,
    observedAtUnixSeconds,
    quotedAtUnixSeconds: nowUnixSeconds,
    sellProceedsRaw: BigInt(sell.out),
    sellFeeRaw: BigInt(sell.fee),
    netFloorRaw: payoutRaw - quote.premiumRaw,
  };
}

/**
 * Check quote components and economic terms against the decoded offer account.
 * The live model can move after funding, in which case the on-chain premium
 * remains authoritative and the refreshed model is only indicative.
 * @param {ReturnType<typeof quoteConfirmedPool>} quote
 * @param {{lot: bigint, payout: bigint, premium: bigint, exerciseUntil: bigint,
 * yesMint: import("@solana/web3.js").PublicKey, collateralMint: import("@solana/web3.js").PublicKey}} offer
 */
export function reconcileFundedPremium(quote, offer) {
  const components = [quote.intrinsicRaw, quote.timeValueRaw, quote.liquidityRaw, quote.carryRaw];
  return components.every((amount) => amount >= 0n)
    && components.reduce((sum, amount) => sum + amount, 0n) === offer.premium
    && quote.premiumRaw === offer.premium
    && quote.lotRaw === offer.lot
    && quote.payoutRaw === offer.payout
    && BigInt(quote.exerciseUntilUnixSeconds) === offer.exerciseUntil
    && quote.yesMint.equals(offer.yesMint)
    && quote.collateralMint.equals(offer.collateralMint);
}

/**
 * @param {import("@solana/web3.js").Connection} connection
 * @param {import("@pm-amm/sdk").PmAmmClient} client
 * @param {import("@solana/web3.js").PublicKey} market
 * @param {Parameters<typeof quoteConfirmedPool>[1]} terms
 * @param {number} [nowUnixSeconds]
 */
export async function readLivePremium(connection, client, market, terms, nowUnixSeconds) {
  const pool = await readConfirmedPool(connection, client, market);
  return quoteConfirmedPool(pool, terms, nowUnixSeconds);
}
