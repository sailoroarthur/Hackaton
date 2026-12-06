# Phase 3 · Submit today

Submit on Sun 6 Dec 2026, using completed evidence available today. Portal edits remain open until Tue 8 Dec at 18:00 Brasília. [Official event](https://hackathons.solana.com/hackathons/perps-and-prediction-markets)

## Execution order

1. **Task 1, three-hour time box.** Implement and test Anchor `fund_offer`, `accept`, `exercise`, `reclaim`, and `cancel`. Deploy to devnet using disposable keys. Run the headless Predict purchase, fund, accept, a second wallet's staged price drop, and atomic exercise. Record program ID, confirmed signatures and raw before/after balances. When real pm-AMM trading is blocked for 60 minutes, retain the test scope and use the explicitly labeled devnet YES-like token fixture as the fallback. A local test run is separate from Task 1's devnet settlement pass.
2. **Only after Task 1 passes, run three streams in parallel.** [#9](https://github.com/sailoroarthur/Hackaton/issues/9) confirmed live reserves, exact premium reconciliation and breakdown. [#10](https://github.com/sailoroarthur/Hackaton/issues/10) devnet one-tap burner with a price-drop simulation, exercise, same-lot comparison and Solscan links. [#11](https://github.com/sailoroarthur/Hackaton/issues/11) several pre-funded offers and idempotent refill/reclaim. Inventory works on-chain while the maker's computer is offline. Host recurring refills separately if needed; accepted terms and inventory balances are read from devnet.
3. **Submission.** Use the [submission kit](04-submission.md) and [verified evidence](05-evidence.md) even if the parallel streams are partial. Prepare the actual track text, app/demo link if published, repo, and unlisted video when available. The owner records and clicks Submit.

**Cut.** Mainnet round-trip, Pyth, keeper, Blink, and extra markets.

## Verification

Verify each Predict call against its docs and installed SDK. The package-pinned `ix.swap` requires both outcome ATAs, raw inputs, and the exact quote helper's `minOutput`. Confirm the devnet genesis hash before signing. Simulate and bound fees. Poll signature before repeating any ambiguous send. Store evidence without keys or RPC secrets. [Devnet kit](https://predict-pm-amm.dev/hackathon.md) · [SDK reference](https://predict-pm-amm.dev/llms.txt)

Use GitHub Actions build, typecheck, lint, app tests, and compiled SBF lifecycle tests. Upon public app release, serialize production deploy to one environment, publish a unique run/attempt artifact and verify the exact served revision and clean browser startup.
