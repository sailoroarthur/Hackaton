# Outcome Backstop

**Lock a price floor on YES. Keep the upside.**

A prediction trader can hold YES before an event and still face a loss if they need to sell after a price drop. Outcome Backstop is a protective put on a fixed YES lot. A maker funds the full strike payout. The trader pays a premium for the right to sell the lot at that strike before expiry and keeps the upside while holding the position.

Solana lets a separate Anchor program exchange existing SPL outcome tokens and reserved collateral in one transaction. The maker can reclaim unused collateral after the deadline.

## Try the demo

[Open Outcome Backstop](https://sailoroarthur.github.io/Hackaton/) · [Watch the 90-second REPLAY demo](https://raw.githubusercontent.com/sailoroarthur/Hackaton/main/docs/demo.mp4) · [Verified evidence and limitations](docs/05-evidence.md)

<!-- backstop-release:start -->
Public release status is **REPLAY - illustrative prices**. Settlement and maker inventory were verified on a local Solana validator. A separate premium snapshot reads confirmed Predict devnet pool state. Public devnet trading and exercise remain unverified.
<!-- backstop-release:end -->

**REPLAY** uses a local program test and illustrative prices. The same 100 YES cost 60 test units, the sell quote falls to 8, and the unprotected loss is 52. A 35 gross payout less a 5 premium gives 30 net proceeds and a 30 protected loss before network fees.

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

The local inventory test confirms that funded offer accounts and vaults persist on the validator and unused collateral can be reclaimed. The browser replay uses the verified exercise fixture and illustrative market prices.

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

The future devnet release path is `pnpm go-live`. Its recovery and publication were tested with fixture assets on a local validator and a local Git remote. The devnet preflight reports the funding shortfall without broadcasting a transaction. Use `pnpm test:go-live` to reproduce the local proof. See the [maker runbook](scripts/maker/README.md) for refill and reclaim.

## What was built during the hackathon

- A five-instruction Anchor put escrow, generated IDL, and transaction client for funding, acceptance, exercise, cancellation and reclaim.
- An accrued-pool premium model, exact sale-quote comparison, and tests for stale observations and reconciliation to the funded premium.
- A maker inventory tool and a browser flow with a clearly labeled replay, devnet burner, and transaction receipt slots.

The replay shows a fixed YES lot with selectable sample strikes and expiries. The pricing model is a demo heuristic. The [evidence log](docs/05-evidence.md) records the local settlement checks and the read-only devnet snapshot.

Outcome Backstop is [MIT](LICENSE). It reuses the MIT-licensed [Predict pm-AMM by sparkfun-labs](https://github.com/sparkfun-labs/pm-amm), including the market and curve, SDK, exact quote helper, faucet and burner code. Upstream notices are preserved.

[Submission copy and both 90-second scripts](docs/04-submission.md)
