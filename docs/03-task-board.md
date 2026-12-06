# Phase 3 · Task board and exact agent prompts

Start [#1](https://github.com/sailoroarthur/Hackaton/issues/1) and [#2](https://github.com/sailoroarthur/Hackaton/issues/2) in parallel. [#4](https://github.com/sailoroarthur/Hackaton/issues/4) proves the devnet lifecycle before live wiring for [#9](https://github.com/sailoroarthur/Hackaton/issues/9), [#10](https://github.com/sailoroarthur/Hackaton/issues/10) and [#11](https://github.com/sailoroarthur/Hackaton/issues/11). Burner and maker run in parallel after the headless evidence. [#12](https://github.com/sailoroarthur/Hackaton/issues/12) is the separate video-only capture after those checks. [#7](https://github.com/sailoroarthur/Hackaton/issues/7) and [#8](https://github.com/sailoroarthur/Hackaton/issues/8) are cuttable extras.

## P0-A · Prove the Predict devnet YES lifecycle

**Owner and paths.** Codex, `scripts/pm-amm/`. Parallel with B.

**Acceptance.** Pin the SDK and prove a real devnet buy. Record program and market, mint owners and decimals, actual acquired lot, exact same-lot sell quote and confirmed explorer receipt. Verify the public demo can use a market whose end is after the put expiry.

> Prove the Predict pm-AMM devnet YES purchase before integrating the browser or bot. Read the Phase 2 spec and the upstream kit. Use a throwaway devnet wallet, verify the program executable and the legacy six-decimal YES/collateral mints, and acquire a lot with slippage protection. Record the actual acquired amount and confirmed explorer receipt. Fetch a same-lot fee-adjusted SELL with the exact quote helper. Save only public fixture IDs and signatures. Return the SDK version, verified API shape and reproducible commands.

## P0-B · Implement and deploy the Anchor protective-put escrow

**Owner and paths.** Codex and Playground AI, `programs/`. Parallel with A.

**Acceptance.** Fund, accept, exercise and reclaim pass. Test authentication, mint substitution, dust, timeout/cutoffs, duplicate actions, insufficient YES, and full rollback. The accepted terms cannot change. Commit the reviewed IDL and verify the deployed devnet executable. The keeper cannot exercise.

> Implement the fixed-lot funded put in docs/02-spec.md under programs/. Start devnet-first in Solana Playground or the pinned Anchor CLI. Require the full gross payout in the PDA vault and freeze lot, premium, strike payout and expiries. Use checked transfer and exact mint/authority bindings. The exercise transfers both legs in one transaction. Implement reclaim windows and test boundary equality, wrong authority or mint, double exercise, dust and rollback. Return the devnet program ID, IDL, tests and deployment receipt. Keep deployment keys outside Git.

## P0-C · Build the same-lot payoff UI and labeled replay

**Owner and paths.** Copilot, `app/src/view/` and `app/src/replay/`. Use sample props until D, I, and J are available.

**Acceptance.** First screen displays unprotected loss, gross protected payout and net protected loss for the same YES lot and price-drop scenario. Show a higher-price case with retained upside less premium, explicit expiry, actual sale quote, and separate states for replay, loading, failure and confirmed. Reserve the separate premium component UI for #9.

> Build the responsive holder view and deterministic replay. Reuse app/src/payoff.ts. For the same YES lot and entry cost, show unprotected P&L beside exercise payout and protected P&L after premium. Show that the holder can choose to retain the higher-price position and surface the exact expiry. Replay uses a fixed fixture with no signatures or live balance claims. Return desktop/mobile checks and avoid touching app/src/view/premium/ to keep #9 isolated.

## P0-D · Prove the complete headless devnet put

**Owner and paths.** Codex, `scripts/backstop/` and shared chain client. Depends on A and B. Gates I, J and K.

**Acceptance.** Confirm real buy, full payout funding, paid acceptance, exercise and separate reclaim. Use different maker and holder wallets. Verify actual token deltas, exact mint, chain time and failed live simulation path. Save confirmed explorer links.

> Wire the reviewed Backstop IDL to a test holder and maker on devnet. Acquire a real pm-AMM YES lot and run fund, accept and exercise with fixed smoke terms. Reclaim a different expired offer. Use simulation and capped priority fees, check status before resending, and compare exact token deltas from confirmation. Return separate maker and holder public IDs and all confirmed signatures, with no secrets. Complete this gate before browser, maker automation or video-only mainnet work.

## P0-E · Publish the devnet release to GitHub Pages

**Owner and paths.** Copilot, workflow and app build config. Publish when C, D, I, J, K are ready.

**Acceptance.** CI checks build, typecheck, lint and tests. Pages serializes deploys, uses uniquely named artifacts per run and attempt, verifies served SHA and keeps cluster pinned to devnet. Incognito and mobile boot without an installed wallet.

> Prepare GitHub Pages under /Hackaton/ using docs/03-build-plan.md. Deploy only the devnet Vite app after CI, use a unique artifact name for each attempt and serialize deployments. Assert the deployed build-info.json SHA. Keep the mainnet CLI out of the build and confirm clean-browser startup. Validate workflow syntax and report the actual served SHA and URL.

## P0-F · Verify the release and record submission evidence

**Owner and paths.** Codex with builder, `docs/evidence/`, README and submission. Depends on E and uses L's clip if verified.

**Acceptance.** Public incognito desktop and mobile runs confirm fresh burner, live bot quote, confirmed put and labeled replay. First 20 seconds show loss versus floor on the same YES lot. Verify video links, exact new-work wording and sparkfun-labs attribution. Include a verified mainnet clip or use the clearly labeled devnet fallback at its cut line.

> Audit the public devnet release and docs/04-submission.md against the actual commit. Check one-tap burner setup, pricing reconciliation, funded exercise, proven reclaim, no-signing replay, and explorer links. Edit the first 20 seconds for unprotected loss versus floor-protected payout and upside on the same lot. Keep footage from a controlled devnet price move and the isolated mainnet take clearly labeled. Include only verified links and accurate upstream/new-work credits.

## P1-G · Add optional Pyth context and read-only keeper

**Owner and paths.** Copilot, `keeper/` and `app/src/context/`. Cuttable after the core and capture gates.

**Acceptance.** Verify feed ID and age, disclose confidence and staleness, and expose non-mutating diagnostics. Maker already handles core reclaim.

> Add optional Pyth SOL/USD context and read-only monitoring. Verify the current Pyth API and show timestamp/confidence and unavailable states. Do not sign transactions, reclaim or become a pricing or settlement dependency. Drop this issue if core release or capture slips.

## P1-H · Add optional Solana Action preview

**Owner and paths.** Codex, isolated `scripts/actions/`. Cuttable after the core and capture gates.

**Acceptance.** Verify current Action protocol and devnet support. Keep public site fallback working. Pin all terms and simulate a returned unsigned action.

> Add an optional devnet offer preview using documented Solana Actions APIs. Fetch the exact funded contract and reject caller-supplied overrides of cluster, program or terms. Only produce an unsigned simulated accept transaction. Verify a supported devnet renderer and retain the public app fallback. Drop if core or capture slips.

## P0-I · Wire live pm-AMM premium pricing and breakdown

**Owner and paths.** Codex or Copilot, `app/src/premium.ts`, `app/src/view/premium/` and pricing/adapter tests. The unit-tested model is checked in. Live wiring follows #4.

**Acceptance.** After #4, price from real confirmed accrued reserves using the pinned math and preserve model tests. Reject stale, closed and unsupported markets. Show spot, strike distance, time, intrinsic, time value, pool impact, collateral carry and total. Test exact sum, integer rounding, term/strike/liquidity sensitivity and UI reconciliation to the funded offer. Use the exact sell helper for displayed unprotected proceeds.

> Wire the checked-in quotePutPremium in app/src/premium.ts to confirmed, accrued pm-AMM state (SDK 0.2.0). Verify an active market, six-decimal mints, snapshot time and expiry. Use priceFromReserves for spot and estimateSwapOutput as the fee-unaware YES buy-impact probe. Show the four charges, spot, strike distance, term, gross payout and net floor, and reconcile the sum to the accepted on-chain premium. Use exact quoteSwap for the same-lot sale. Extend the model tests with stale adapter and UI reconciliation cases. Return the command outputs and one real devnet quote snapshot.

## P0-J · Integrate the Predict one-tap devnet burner

**Owner and paths.** Copilot, `app/src/wallet/` and browser QA. Starts after #4, parallel with #11. Completes when one new burner uses a funded offer.

**Acceptance.** A fresh incognito browser with no wallet extension goes from “Try live demo” to faucet-funded buying, accepting and exercising. Preserve upstream notice, devnet-only storage and RPC scope, and explicit action confirmation. Test refresh, denied storage or faucet failure, rate limiting and deterministic replay.

> Integrate sparkfun-labs/pm-amm useBurnerWallet and its upstream faucet recipe under app/src/wallet/. Keep its MIT notice, set an app-specific storage key, pin devnet and test collateral at signing and show loading/funding/funded/error states. Reuse the burner signer for simulated buy, accept and exercise; never export or log browser keys. Check a fresh incognito and mobile session without extensions, plus a rate-limited or failed faucet with replay available. Return real devnet signatures and screenshots.

## P0-K · Automate maker quote, reserve funding and reclaim

**Owner and paths.** Codex, `scripts/maker/`. After #4, parallel with #10 and consumes #9's pricing and breakdown schema.

**Acceptance.** The devnet bot creates a live pool-based quote, locks 100% of payout, publishes the component breakdown by confirmed PDA, then reclaims a separate expired offer. Verify capped reserves and count, stale quotes, active no-early-reclaim, restart/retry idempotency, and two separate role public keys. No browser or repo keys.

> Implement a bounded devnet maker loop under scripts/maker/. Use a dedicated local maker signer, a single verified YES mint and the shared quotePutPremium function. Set the accept deadline inside the quote's 30-second freshness window. Simulate and lock the full gross payout before publishing the funded quote and four raw-unit charges by PDA. Reconcile chain state before every retry or restart and include pending funds in caps. Reclaim after accept expiry for open offers and exercise expiry for active offers. Return tests and real devnet fund and expiry-reclaim signatures.

## P0-L · Capture one isolated mainnet USDC round-trip

**Owner and paths.** Codex for dry-run tooling and evidence, builder for the real send, `scripts/video-mainnet/`. Starts after #9, #10 and #11 verify the complete live devnet path.

**Acceptance.** Verify a live eligible market, both programs and the Circle USDC mint. Dry-run and simulate. Use distinct throwaway holder and maker wallets and isolated deployer if needed, with no connection to the public app. Owner records exactly one successful buy, fund, accept, exercise sequence within 5 USDC aggregate capital plus reviewed SOL fees/rent. Verify all receipts and token deltas. Devnet fallback if the gate fails.

> Build the local, dry-run-by-default mainnet video runner in scripts/video-mainnet/. Read the mainnet gate in docs/03-build-plan.md. Verify the cluster by genesis hash, executable program IDs, live eligible pm-AMM market, Circle USDC and transferable YES. Require two distinct throwaway role wallets, cap aggregate funding at 5 USDC, report SOL fees and rent and simulate each transaction. After the owner runs the real buy → fund → accept → exercise once, verify all four signatures and exact token deltas. Label the clip Mainnet / real USDC; keep the public app and maker demo on devnet. Use documented devnet fallback if a gate fails.
