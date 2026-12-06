# Outcome Backstop agent instructions

## Product and scope

Read [the spec](docs/02-spec.md) and your issue. Ship one fixed-lot, pre-funded exit for a real Predict pm-AMM outcome on Solana devnet. Ask each caller to sign its own transaction. Treat replay as sample data with signing disabled.

## Stack and paths

- Node 24, pinned pnpm, strict TypeScript and React/Vite for `app/`.
- Anchor/Rust for `programs/`, with legacy SPL Token if the real demo mints match.
- Use `@solana/kit` for RPC and receipt verification. Keep the pm-AMM Anchor/web3.js compatibility code in its adapter and follow the pinned SDK's types.
- `scripts/` owns setup and smoke commands. `keeper/` owns optional read-only status.
- `docs/` owns the spec, acceptance criteria and submission copy.

## Conventions

Use bigint/raw token units in TypeScript, checked u64 in Rust and chain time for exercise. Bind signer, PDA, state, token program, all mints, token-account authorities and vault in constraints. Simulate before sending. Use a capped priority fee and confirm the same signature and blockhash lifetime before reporting a balance change. If confirmation times out, inspect signature status before rebuilding. Pin program and cluster at every signing boundary. Keep all wallet and provider credentials outside browser bundles, workflows and Git. Disclose anything copied and preserve upstream notices.

## Commands

Run from the root with Node 24. Current commands are `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm test`. Once the Anchor workspace exists, run its checked-in build and integration commands with the pinned versions, and record the devnet smoke command and receipts in the README.

## Definition of done

Issue acceptance criteria pass. Tests cover the changed paths and negative cases. CI passes after push. A change to the chain path includes reproducible devnet evidence and matched token deltas. A change to the app is checked in a clean desktop and mobile viewport. Demo, replay and expired or failed states are distinct and correctly labeled. Keep work in the assigned issue scope and use clear commits.
