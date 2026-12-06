# Outcome Backstop agent instructions

## Product and order of work

Read [the spec](docs/02-spec.md) and your issue. Outcome Backstop is a protective put on a fixed lot of Predict pm-AMM YES. Show the unprotected same-lot loss, gross exercise payout and net protected loss after premium. The holder keeps the upside while holding YES. The maker reserves the full payout before acceptance. Submit on Sun 6 Dec and update before Tue 8 Dec at 18:00 Brasília. While funding is pending, run local settlement and inventory tests, capture a read-only devnet quote and publish the labeled replay. Enable LIVE only with an executable devnet program and verified funded maker inventory. Mainnet, Pyth, keeper, Blink and extra markets are cut.

## Stack and paths

- Node 24, pinned pnpm, strict TypeScript and React/Vite for `app/`.
- Anchor/Rust and verified legacy SPL Token accounts for `programs/`.
- Use the pinned compatible Anchor and `@solana/web3.js` packages for RPC and receipt verification. Verify the integration against the [Predict SDK reference](https://predict-pm-amm.dev/llms.txt) and the installed SDK. Pin `@pm-amm/sdk/math` for the shared premium model. `estimateSwapOutput` is a buy-side impact estimate. Use the upstream exact sell quote for the payoff.
- Keep the model and unit tests under `app/`, maker under `scripts/maker/`, and headless proof under `scripts/backstop/`. The browser uses upstream `useBurnerWallet` on devnet with play funds.

## Conventions

Use bigint/raw token amounts at transaction boundaries, checked u64 in Rust and chain time for offer transitions. Bind every signer, PDA, token program, mint, authority and vault. Simulate before send, cap priority fees, inspect signature status before retry, and report only confirmed exact balance deltas. Derive quotes from confirmed accrued pool state. Reconcile and fund the same immutable premium, payout, lot and expiry once per offer PDA. Keep keys out of Git, browser bundles, CI and receipts. Document any upstream assets and preserve their license and notices.

The public app and bot are devnet-only. All operational keypairs are disposable devnet signers stored outside the repository. Label local tests, the YES-like mint fallback and price replay separately from real pm-AMM devnet receipts.

## Commands and definition of done

Run `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build:demo` with Node 24. Anchor CI uses a legacy SBF build for `pnpm test:program` and tests the optimized sBPFv3 release with `pnpm test:maker` on Agave 4.4.2. `pnpm go-live --check` reports the exact funding shortfall. `pnpm go-live` resumes devnet deployment, four smoke transactions, two funded offers and verified Pages publication from the disposable key directory. `pnpm test:go-live` exercises the same flow on an isolated validator with labeled fixture assets and an isolated Git remote. See the [build command](README.md#run) for the devnet binary.

Issue acceptance criteria and CI pass. Premium changes include breakdown, boundary and reconciliation tests. Chain changes include reproducible devnet receipts. Browser changes are checked in a clean desktop and mobile viewport with a fresh burner, faucet failure and labeled replay. The video distinguishes sample, local tests and devnet footage. Every shipped capability in the submission is supported by the release or its evidence.
