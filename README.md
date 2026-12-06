# Outcome Backstop

**Lock a price floor on YES. Keep the upside.**

A prediction trader can hold YES before an event and still face a loss if they need to sell after a price drop. Outcome Backstop is a protective put on a fixed YES lot. A maker funds the full strike payout. The trader pays a premium for the right to sell the lot at that strike before expiry and keeps the upside while holding the position.

Solana lets a separate Anchor program exchange existing SPL outcome tokens and reserved collateral in one transaction. The maker can reclaim unused collateral after the deadline.

## Try the demo

[Open Outcome Backstop](https://sailoroarthur.github.io/Hackaton/) · [Verified evidence and limitations](docs/05-evidence.md)

<!-- backstop-release:start -->
Public release status is **REPLAY**. The devnet deployment and funded inventory are pending funding.
<!-- backstop-release:end -->

**REPLAY** uses a local program test and illustrative prices. The same 100 YES cost 60 test units, the sell quote falls to 8, and the unprotected loss is 52. A 35 gross payout less a 5 premium gives 30 net proceeds and a 30 protected loss before network fees.

**LIVE · DEVNET** is available after a configured Predict test market has a confirmed Backstop deployment and at least one verified, fully funded maker offer. The throwaway burner signs only on devnet. The price-drop control is a scenario. The buy, protection and exercise receipts, when available, are actual devnet transactions.

## Architecture

```mermaid
flowchart LR
    Predict[Predict pm-AMM] -->|Accrued quotes| Pricing[Premium model]
    Pricing -->|Terms and breakdown| Maker[Maker inventory tool]
    Maker -->|Full payout| Vault[Anchor offer and SPL vault]
    Predict -->|YES| Trader[Devnet burner]
    Trader -->|Accept and exercise| Vault
    Vault -->|Collateral payout| Trader
    Vault -->|YES on exercise| Maker
    Vault -->|Unused reserve on reclaim| Maker
    App[Pages demo] -->|Read offers and receipts| RPC[Solana devnet]
```

The funded offer accounts and vaults persist with the maker machine offline. Inventory has finite slots and expiry. The app keeps a replay path available through deployment and RPC outages, depleted inventory, and faucet errors.

## Run

Use Node 24 and the pinned pnpm version. For devnet builds, use an sBPFv3-capable `cargo-build-sbf` with platform tools v1.57 and Agave 4.4.2. Keep disposable signers outside the repository.

```bash
pnpm install --frozen-lockfile
pnpm dev:demo
pnpm build:demo
pnpm test
cargo build-sbf --arch v0 --sbf-out-dir target/sbfv0 \
  --manifest-path programs/backstop/Cargo.toml -- --locked
BACKSTOP_SO=target/sbfv0/backstop.so pnpm test:program
```

The Anchor CI workflow builds a separate sBPFv3 release, checks its ELF header and tests it on the Agave validator. Set `BACKSTOP_SO` to that artifact, or build it locally with an sBPFv3 toolchain.

```bash
cargo build-sbf --arch v3 --tools-version v1.57 --optimize-size \
  --features no-log-ix-name --manifest-path programs/backstop/Cargo.toml -- --locked
export BACKSTOP_KEYS_DIR=/path/to/disposable-devnet-keys
pnpm deploy:devnet --check
pnpm go-live
```

`pnpm go-live` verifies the devnet genesis and prints the exact funding shortfall. It allocates the stripped ELF length, runs the four-transaction smoke, funds two maker offers and publishes after checks pass. The journal in the disposable key directory resumes from finalized transactions and the staging buffer. The host defaults to the existing disposable key directory and Agave installation. For another host, set `BACKSTOP_KEYS_DIR` and `BACKSTOP_SOLANA_BIN`. Use `pnpm test:go-live` for the isolated local fixture and Git publication test. See the [maker runbook](scripts/maker/README.md) for refill and reclaim.

## What was built during the hackathon

- A five-instruction Anchor put escrow, generated IDL, and transaction client for funding, acceptance, exercise, cancellation and reclaim.
- An accrued-pool premium model, exact sale-quote comparison, and tests for stale observations and reconciliation to the funded premium.
- A maker inventory tool and a browser flow with a clearly labeled replay, devnet burner, and transaction receipt slots.

Current scope is one configured Predict market with fixed lots, several strikes and expiries, and six-decimal legacy SPL test tokens. Pricing is a demo heuristic. The [evidence log](docs/05-evidence.md) records which operations were verified locally, read on devnet, or confirmed on devnet.

Outcome Backstop is [MIT](LICENSE). It reuses the MIT-licensed [Predict pm-AMM by sparkfun-labs](https://github.com/sparkfun-labs/pm-amm), including the market and curve, SDK, exact quote helper, faucet and burner code. Upstream notices are preserved.

[Submission copy and both 90-second scripts](docs/04-submission.md)
