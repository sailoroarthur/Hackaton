# Outcome Backstop agent instructions

## Product and order of work

Read [the spec](docs/02-spec.md) and your issue. Outcome Backstop is a protective put on a fixed lot of Predict pm-AMM YES. Show the unprotected same-lot loss and the exercise payout and net protected loss after premium. The holder keeps the upside while holding YES. The maker reserves the full payout before acceptance. Prove the devnet buy, reserve, acceptance and exercise first, then burner UX and maker automation, then one isolated mainnet video round-trip. Freeze Tue 8 Dec at 06:00 Brasília. Pyth, the read-only keeper and Blink are cuttable extras.

## Stack and paths

- Node 24, pinned pnpm, strict TypeScript and React/Vite for `app/`.
- Anchor/Rust and verified legacy SPL Token accounts for `programs/`.
- Use `@solana/kit` for RPC and receipt verification. Keep pm-AMM Anchor/web3.js compatibility in its adapter. Pin and use `@pm-amm/sdk/math` for the shared premium model. `estimateSwapOutput` is a buy-side impact estimate. Use the upstream exact sell quote for the payoff.
- Keep the model and unit tests under `app/`, devnet maker under `scripts/maker/`, private capture tooling under `scripts/video-mainnet/`, optional read-only status under `keeper/`. The browser uses upstream `useBurnerWallet` on devnet with play funds.

## Conventions

Use bigint/raw token amounts at transaction boundaries, checked u64 in Rust and chain time for offer transitions. Bind every signer, PDA, token program, mint, authority and vault. Simulate before send, cap priority fees, inspect signature status before retry, and report only confirmed exact balance deltas. Derive quotes from confirmed accrued pool state. Reconcile and fund the same immutable premium, payout, lot and expiry once per offer PDA. Keep keys out of Git, browser bundles, CI and receipts. Document any upstream assets and preserve their license and notices.

The public app and bot are devnet-only. One separate mainnet take uses dedicated, throwaway holder and maker wallets, plus a disposable deployer if needed. The owner runs the real broadcast locally after the documented gates in [Phase 3](docs/03-build-plan.md#mainnet-video-gate). The burner hook, faucet and public app remain devnet. Record real mainnet signatures only after verifying the exact transfer deltas.

## Commands and definition of done

Run `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test` from the root with Node 24. Add the exact Anchor build and test commands once the program lands.

Issue acceptance criteria and CI pass. Premium changes include breakdown, boundary and reconciliation tests. Chain changes include reproducible devnet receipts. Browser changes are checked in a clean desktop and mobile viewport with a fresh burner, faucet failure and labeled replay. The video distinguishes sample, devnet and mainnet footage. Every shipped capability in the submission is supported by the release or its evidence.
