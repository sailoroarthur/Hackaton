# Outcome Backstop

**Lock a price floor on YES. Keep the upside.**

A prediction trader can hold a long YES position ahead of an event and still face a sharp loss if the market price falls before they are ready to exit. Outcome Backstop is a protective put on a fixed lot of YES. A maker funds the full strike payout in advance. The trader pays a premium for the right to sell the lot at that strike before expiry and keeps any upside while holding YES.

Solana makes the original prediction token transferable and lets the Anchor program deliver the exact YES lot to the maker and release the strike collateral to the holder in one atomic transaction.

## Example · replay

The same 100 YES cost 60 mUSDC. The market quote falls to 8. An unprotected sale loses 52. Exercising at a 35 gross floor after a 5 premium returns 30 net, for a loss of 30 before network fees. These are sample amounts. A higher market price can make holding or selling at the market preferable to exercising.

## Architecture

```mermaid
flowchart LR
    P[Predict pm-AMM] -->|YES via a devnet trade| H[Holder]
    P -->|Pool state and trade quotes| Q[Premium model]
    Q -->|Priced put terms| M[Maker]
    M -->|Full fixed payout| V[Anchor offer PDA and token vault]
    H -->|Premium and signed exercise| V
    V -->|Atomic exercise payout| H
    V -->|Atomic delivery of YES| M
    V -->|Reclaim after expiry| M
```

## Run

Use Node 24, pnpm pinned in `package.json`, and Agave v2.3.13. The chain workflow compiles the Anchor program and runs LiteSVM lifecycle tests.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm lint
pnpm test
cargo build-sbf --manifest-path programs/backstop/Cargo.toml -- --locked
pnpm test:program
```

For the headless devnet run, put distinct disposable keypairs named `deployer.json`, `maker.json`, `holder.json`, and `mover.json` outside the repository. The deployer needs devnet SOL for rent and transaction fees. For a new deployment, put the disposable program keypair in the same directory as `program.json`. A read-only preflight prints the exact artifact size, wallet balance and estimated deploy budget. A new deployment under a different public key requires updating the Anchor config, Rust declaration and client constant together.

```bash
export BACKSTOP_KEYS_DIR=/path/to/disposable-devnet-keys
pnpm deploy:devnet --check
pnpm deploy:devnet
pnpm smoke:devnet --faucet-only
BACKSTOP_EVIDENCE=/tmp/backstop-evidence.json pnpm smoke:devnet
```

The live runner uses real devnet pm-AMM trades and the project's on-chain exercise. The `--yes-fixture` fallback uses a locally controlled devnet SPL mint with a **replay** price scenario. It never presents the fixture as a pm-AMM fill. See [evidence and current limits](docs/05-evidence.md) for verified results. The public browser, one-tap burner and pre-funded maker inventory are separate release gates. The premium model uses a deterministic demo price rule. The contract is scoped to a full lot and two six-decimal legacy SPL mints. It has no automatic exercise.

## Hackathon work and credits

New in this hackathon: the Anchor escrow with fund, accept, exercise, reclaim and cancel, the premium and payoff math, lifecycle tests, and the devnet integration runner. The release scope and actual receipts are recorded separately.

Outcome Backstop is [MIT](LICENSE) and integrates [Predict pm-AMM by sparkfun-labs](https://github.com/sparkfun-labs/pm-amm), also MIT. Predict provides the AMM, market and curve, creator resolution, outcome mints, TypeScript SDK and math, quote helpers and devnet faucet. The [upstream helper and license](scripts/pm-amm/) are preserved in the repo.

[Submission copy and recording checklist](docs/04-submission.md) · [Integration and task order](docs/03-build-plan.md) · [GitHub issues](https://github.com/sailoroarthur/Hackaton/issues)
