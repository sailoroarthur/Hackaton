# Phase 3 · Submit today

Submit on Sun 6 Dec 2026, using completed evidence available today. Portal edits remain open until Tue 8 Dec at 18:00 Brasília. [Official event](https://hackathons.solana.com/hackathons/perps-and-prediction-markets)

## Execution order

1. **Funding check.** Verify the disposable devnet fee payer, attempt the documented faucets and calculate the budget with `pnpm deploy:devnet --check`. Proceed with local and read-only work while awaiting help with funding.
2. **Work without SOL.** Run the five-instruction Anchor lifecycle suite and the maker inventory test on a local validator. Wire [#9](https://github.com/sailoroarthur/Hackaton/issues/9) to confirmed accrued Predict state, finish [#10](https://github.com/sailoroarthur/Hackaton/issues/10) with a labeled browser replay, and verify [#11](https://github.com/sailoroarthur/Hackaton/issues/11) refill and reclaim. Publish replay and capture read-only and local evidence.
3. **Funded devnet gate.** Deploy with disposable keys. Run the headless Predict purchase, maker funding, acceptance, second wallet's staged price drop and atomic exercise. Save confirmed signatures and before/after balances. Use the labeled YES-like mint only if real Predict trading is blocked after deployment. Pre-fund inventory and publish the public manifest. Test a clean-browser run in LIVE mode.
4. **Submission.** Use the [submission kit](04-submission.md) and [verified evidence](05-evidence.md). The owner records and submits the version supported by the evidence available today.

**Cut.** Mainnet round-trip, Pyth, keeper, Blink, and extra markets.

## Verification

Verify each Predict call against its docs and installed SDK. The package-pinned `ix.swap` requires both outcome ATAs, raw inputs, and the exact quote helper's `minOutput`. Confirm the devnet genesis hash before signing. Simulate and bound fees. Poll signature before repeating any ambiguous send. Store evidence without keys or RPC secrets. [Devnet kit](https://predict-pm-amm.dev/hackathon.md) · [SDK reference](https://predict-pm-amm.dev/llms.txt)

Use GitHub Actions build, typecheck, lint, app tests, and compiled SBF lifecycle tests. Upon public app release, serialize production deploy to one environment, publish a unique run/attempt artifact and verify the exact served revision and clean browser startup.
