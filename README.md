# Outcome Backstop

**Lock a price floor on your YES position. Keep the upside.**

Outcome Backstop is a Solana hackathon project for a protective put on a fixed lot of YES tokens. Before an event or resolution, a holder can pay a premium for the right to sell that lot at a fixed strike until expiry. The maker reserves the full payout first. If the market price rises, the holder can keep the position and its upside, less the premium. If it falls below the strike, exercising transfers the YES tokens to the maker and pays the holder in the same transaction.

**Current status.** The research, specification, payoff reference and unit-tested premium model are in this repo. The Anchor program, live pool adapter, burner flow, maker bot and transaction-backed video are sprint deliverables. The public app is planned for devnet. The mainnet round-trip is a separate video take with throwaway wallets.

## Demo payoff

Illustrative case: 100 YES cost 60 mUSDC. The sale quote falls to 8. Without protection the loss is 52. With a 35 mUSDC gross floor and a 5 mUSDC premium, exercise returns 30 after premium, for a loss of 30 before network fees. The app will show these amounts from real offer and quote data in live mode and label sample figures in replay.

## Hackathon plan

1. [Phase 0 · Research](docs/00-research.md)
2. [Phase 1 · Decision](docs/01-decision.md)
3. [Phase 2 · Product and pricing specification](docs/02-spec.md)
4. [Phase 3 · Build plan](docs/03-build-plan.md) and [agent prompts](docs/03-task-board.md)
5. [Phase 4 · Submission and video](docs/04-submission.md)

## Architecture

```mermaid
flowchart LR
    P[Predict pm-AMM] -->|Pool state| B[Maker bot and pricing]
    B -->|Full payout| V[Anchor put vault]
    P -->|YES| T[Devnet burner wallet]
    T -->|Accept and exercise| V
    V -->|Atomic YES for collateral| T
    A[React payoff UI] -->|Offer, quote and receipts| R[Solana devnet RPC]
    R --> P
    R --> V
```

## Local checks

Use Node 24 and the pnpm version pinned in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

## What’s new and what we reuse

New hackathon work includes the protective-put escrow and atomic exercise, live-pool premium model and itemized price display, maker quote/fund/reclaim automation, and same-lot protected/unprotected comparison and receipts. The reference math is already in the repo. Update the shipped list and add verified app, build, buy, fund, accept, exercise and reclaim links before submission. Add mainnet receipts only if the separate clip is recorded.

This project is [MIT](LICENSE) and builds on the open-source, MIT-licensed [Predict pm-AMM by sparkfun-labs](https://github.com/sparkfun-labs/pm-amm). The upstream project provides the AMM program and curve, creation and resolution flow, outcome mints, TypeScript SDK and math, exact quote helpers, devnet faucet and burner-wallet kit. Anchor and the Solana SDKs are also upstream components.
