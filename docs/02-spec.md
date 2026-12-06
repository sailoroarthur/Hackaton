# Phase 2 · Outcome Backstop

**User and problem.** A prediction trader holds a fixed lot of YES before a scheduled event or resolution. The pm-AMM curve continues to quote while the market is tradable, but the price and sale proceeds can fall sharply. The trader wants a known exit floor until expiry while keeping the upside of holding YES. A protective put gives the trader that choice for an upfront premium.

**Core flow.** Buy YES on Predict pm-AMM → maker bot prices and fully funds a fixed-lot put → holder accepts and pays the premium → show unprotected and protected P&L for the same lot after a price drop → holder exercises before expiry or keeps the YES position. A signed exercise transfers YES to the maker and releases the fixed collateral amount to the holder atomically. The position can still gain value while the holder keeps it. After the exercise deadline the holder's remaining position is unprotected.

```mermaid
flowchart LR
    P[Predict pm-AMM] -->|Pool reserves and clock| B[Maker bot and premium model]
    B -->|Reserve full strike payout| V[Anchor offer and PDA vault]
    P -->|Buy YES| U[Devnet burner wallet]
    V -->|Funded offer and terms| A[React payoff and premium breakdown]
    P -->|Same-lot sell quote| A
    A -->|Accept or exercise| U
    U -->|Sign premium payment or deliver YES| V
    V -->|Payout on exercise| U
    V -->|Receive YES or reclaim unused reserve| B
```

**Settlement.** `fund_offer` creates the maker+nonce PDA and vault and transfers exactly the gross payout. `accept_offer` requires Open before `accept_until`, binds the holder, and transfers the premium once. `exercise` requires Active, the holder signature and chain time strictly before `exercise_until`. It moves the entire lot holder → maker and fixed payout vault → holder together. `reclaim` lets the maker recover an unaccepted offer or an expired Active offer; the bot waits until `accept_until` for an unaccepted offer and `exercise_until` for an accepted one. The holder's price and deadline are immutable once accepted. Validate checked raw amounts, signer, token program, mints, canonical vault, token authorities and PDA constraints. Enforce pm-AMM market and mint provenance in the app and bot. Require the offer to expire before the verified market end. Support six-decimal legacy SPL assets in the demo configuration. Simulation, capped priority fees, confirmed signatures and exact token deltas apply throughout.

## Premium model

One shared implementation in [`app/src/premium.ts`](../app/src/premium.ts). The maker reads a confirmed, unresolved market account and gets accrued reserves and effective liquidity from the upstream `marketState(market, quoteTime)` helper. Obtain snapshot time from the confirmed account context and validate freshness against current chain time. The adapter verifies both six-decimal mints. The quote rejects stale snapshots (>30 seconds), future snapshots, invalid inputs, nonpositive terms, terms over 48 hours, exercise at or beyond the market end, and premiums at or above the payout. The signed offer has a short acceptance window and binds the fixed premium to its terms.

- Let `N` be the raw six-decimal YES quantity, `R` the raw collateral payout, `K = R/N` the strike per YES, `S = priceFromReserves(x, y, L)` the live marginal YES price, and `T` time to exercise expiry in days.
- Probe a hypothetical YES buy with `estimateSwapOutput(x, y, L, max(1, floor(N*S)), "yes")`. Use `priceAfter` as a directional liquidity input. The pinned helper is an approximate, fee-unaware **buy** estimate. Use upstream `quoteSwap(market, "yesToUsdc", lotRaw, quoteTime)` and verified swap limits for the executable sale comparison. [Predict SDK reference](https://predict-pm-amm.dev/llms.txt) · [Exact quote helper](https://predict-pm-amm.dev/helpers/pm-amm-helpers.ts)

| Component | Charge in raw collateral units, rounded up individually |
|---|---|
| Intrinsic | `N × max(K − S, 0)` |
| Time and strike distance | `R × 0.10 × sqrt(T) × max(0, 1 − max(S − K, 0)/0.25)` |
| Pool impact | `N × min(0.05, max(0, probe.priceAfter − S))` |
| Collateral carry | `R × 0.02 × T` |

Sum the four charges in integer raw units. UI shows price, strike distance `K − S`, term, components, total premium, gross payout and net floor after premium. The funded offer's integer premium is authoritative. The bot links metadata to the offer PDA and the app reconciles it against the offer account before displaying the breakdown. These demo coefficients are a deterministic quoting heuristic. Pricing reads run off-chain and exercise is price-independent.

**Payoff.** Replay example: the same 100 YES cost 60 mUSDC, the fee-adjusted market quote after the drop is 8 mUSDC, the strike pays 35 mUSDC, and the illustrative premium is 5 mUSDC. Unprotected loss is 52, protected exercise proceeds are 35 gross / 30 after premium, and protected loss is 30 before network fees. If the holder instead sells for 80 during the window, protected P&L is +15 after premium, preserving the market upside less the premium. Live amounts come from actual fills, offer terms and vault deltas.

**Maker and signer roles.** The devnet maker bot quotes, deposits the full payout, and reclaims after expiry with a dedicated local signer. It caps the number and total value of open/active offers and reconciles state before retries or replenishment. The browser uses SparkFun Labs' `useBurnerWallet` for a faucet-funded devnet holder. Fees, test mints, browser signing, and replay status are labeled. Use a separate mainnet CLI only for the capped video round-trip after devnet passes. Keep the clip signer keys and all RPC credentials outside the repo and browser.

**What’s new.** Outcome Backstop's Anchor protective-put escrow and atomic exercise, premium model and breakdown, maker quote/fund/reclaim automation, and same-lot payoff and receipt UI adapted to the burner kit. The open-source [sparkfun-labs/pm-amm](https://github.com/sparkfun-labs/pm-amm) program, curve, market creation/resolution, outcome mints, SDK, quote helpers, faucet and `useBurnerWallet` kit are upstream components. Verify features and receipts against the release commit before using shipped-work wording.
