# Outcome Backstop

Outcome Backstop is a Solana hackathon project for reserving a fixed-price exit on a prediction-market position. A maker funds collateral before a trader accepts an offer. The planned Anchor program will atomically exchange the trader's SPL outcome tokens for the fixed payout.

**Current status** Research, specification, agent tasks, CI and payoff reference are in the repository. The on-chain program, transaction receipts and live app are release deliverables. The values in the spec are illustrative.

## Hackathon plan

1. [Phase 0 · Research](docs/00-research.md)
2. [Phase 1 · Decision](docs/01-decision.md)
3. [Phase 2 · Product specification](docs/02-spec.md)
4. [Phase 3 · Build plan](docs/03-build-plan.md) and [agent prompts](docs/03-task-board.md)
5. [Phase 4 · Submission assets](docs/04-submission.md)

## Architecture

```mermaid
flowchart LR
    P[Predict pm-AMM] -->|SPL outcome tokens| T[Trader wallet]
    M[Maker wallet] -->|Fixed collateral| V[Anchor offer vault]
    T -->|Accept and exercise| V
    V -->|Payout| T
    T -->|Atomic outcome transfer on exercise| M
    A[React app] -->|Quote, terms and receipts| R[Solana devnet RPC]
    R --> P
    R --> V
```

## Local checks

Use Node 24 and the pinned pnpm version from `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

## Release evidence

Before submitting, add the live URL and deployed commit, reproducible devnet setup, program/market/mint addresses, explorer receipts for funding, buy, acceptance and exercise, and relevant tested browser conditions. Update the new-work summary to match the shipped prototype.

## License and reuse

[MIT](LICENSE). The planned demo integrates [Predict's pm-AMM and SDK](https://github.com/sparkfun-labs/pm-amm), Anchor, SPL Token and Solana client libraries. The demo will label its test assets, replay values and creator-resolved market.
