# Phase 3 · Build plan

## Repository and integration order

```text
programs/  Anchor state machine, IDL and integration tests
app/       Vite/React, transaction adapter, payoff tests and replay
keeper/    Optional read-only health and offer expiry checks
scripts/   Seed pm-AMM, seed funded offers and verify devnet receipts
docs/      Research, specification, issue prompts and submission
.github/   CI and agent instructions
```

Use the public MIT repository and GitHub Issues as the board. Sort open issues by dependencies and P0/P1. One branch and PR per issue if assigning via Copilot. Leave CI on all PRs and `main`. Its four jobs are build, typecheck, lint and tests, currently run as four steps. Expand the coverage to build and test the Anchor program with its pinned toolchain as soon as the workspace is merged. Require the devnet smoke as a release check; it may run separately from deterministic PR CI. Use Codex for integration and evidence, Copilot for bounded independent PRs, and Solana Playground's AI for the initial Anchor build and devnet deploy. Keep only one agent editing any given path. The issue bodies and exact prompts are in [the task board](03-task-board.md).

**Release target** GitHub Pages, static Vite UI. Set `base: "/Hackaton/"`, use hash-based or single-screen navigation, and publish an immutable `app/dist` build after CI. Enable Pages with Actions as source. A `github-pages` deploy environment and a single per-environment concurrency group with `cancel-in-progress: false` serialize publishes. Publish one artifact with an explicit name `pages-${{ github.run_id }}-${{ github.run_attempt }}` and pass that same name to deploy-pages. Limit permissions to `contents: read` in build and add `pages: write` and `id-token: write` in deploy. Emit public `build-info.json` containing the source SHA. Verify the exact Pages artifact, deployment URL and served SHA, then open the URL in a clean browser. Retry transient HTTP or provider errors with 2, 4 and 8 second delays, fail on an absent or mismatched SHA. Expected project URL is [GitHub Pages](https://sailoroarthur.github.io/Hackaton/), to be used only after verification. Optional Blink API is a separate server deployment once the static app has shipped. [Pages workflow docs](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

**API verification gate** pin the actual SDK and inspect the installed declarations, source and IDL. The published `@pm-amm/sdk@0.2.0` TypeScript declaration takes `swap(market, direction, amountInMicro, minOutputMicro)` with both amounts required. The repository API guide also shows an object form. Pin 0.2.0 initially, compile against the installed declaration, and prove the exact call with a devnet swap before wiring the view. Match the quote helper to that release. Inspect both mint accounts on devnet and require the expected token program and decimals. The swap instruction needs both ATAs on the lower-level path. Validate raw amounts and minimum out using the official SDK helper. If there is a partial buy or a lot shortfall, offer an exact-size exit only after the holding is verified. Record the fixed demo lot after the real seed. [Devnet kit](https://predict-pm-amm.dev/hackathon.md) · [SDK and IDL](https://github.com/sparkfun-labs/pm-amm) · [Anchor docs](https://www.anchor-lang.com/docs)

**Transaction gate** build with fresh blockhash and bounded fees. Simulate the full transaction before requesting a signature and keep normal preflight on send. Use simulation units plus modest headroom and a capped network-derived priority fee. If the RPC returns no useful fee observation, use a small documented default. Confirm the signed lifetime and inspect `meta.err` and exact balance deltas. A failed or unknown transaction stays visibly distinct in the UI. Poll signature status before retrying an ambiguous send. Stop on chain/owner/mint mismatch. [Simulation RPC](https://solana.com/docs/rpc/http/simulatetransaction) · [Priority fees](https://solana.com/developers/guides/advanced/how-to-use-priority-fees)

**Release gate** prove three linked signatures from pm-AMM buy, accepted offer and exercise, plus the maker funding signature. QA the holder and maker accounts and the contract expiry edge. Supply 5–10 pre-funded demo offers as budget allows and an explicit exhausted state. A public demo wallet may use the official burner/faucet recipe with test assets. A rate limit yields a bounded retry or the clearly labeled replay. The replay uses no wallet, RPC, receipts or invented transaction hashes. The deterministic case labels quotes as samples. Target two successful clean-browser runs and three external tester attempts, report only observed results.

## Thirty productive hours in Brasília time

Each row covers the hour beginning at the listed time. Sleep 00:00–06:00 both nights. Freeze Tuesday at 06:00 and use the final six hours for release evidence and submission.

| Hour | Brasília | Owner and target |
|---:|---|---|
| 1 | Sun 18:00 | Confirm repo and exact vendor versions. Start P0-A, P0-B and P0-C on separate paths. |
| 2 | Sun 19:00 | P0-A smoke: funded disposable wallet, real pm-AMM buy, sell quote and SPL metadata. P0-B prototypes in Playground. |
| 3 | Sun 20:00 | Freeze lot, mints, timestamps and IDL interface. P0-C has same-lot example and core screen. |
| 4 | Sun 21:00 | Implement funding and acceptance, run amount and signer negatives. |
| 5 | Sun 22:00 | Implement exercise and reclaim, assert rollback and exact token deltas. |
| 6 | Sun 23:00 | Local integration check and devnet deploy attempt. Save toolchain state and versioned IDL. |
| 7 | Mon 06:00 | Complete P0-B devnet deploy and confirm executable ID. Try CLI fallback if Playground failed. |
| 8 | Mon 07:00 | P0-D exercises a real pm-AMM lot headlessly. Save complete receipt set. |
| 9 | Mon 08:00 | Wire the wallet and known offer account to UI. Read-only link for empty wallets. |
| 10 | Mon 09:00 | Wire acceptance, simulation, expires and data refresh. |
| 11 | Mon 10:00 | Wire exercise, poll and confirm exact balance changes and explorer. |
| 12 | Mon 11:00 | Integrate same-lot sell comparison with venue fee and min-out. |
| 13 | Mon 12:00 | Verify default UI flow, then fund remaining public demo offers. |
| 14 | Mon 13:00 | Test failures for insufficient tokens, wrong signer, sold offer, expired quote and failed simulation. |
| 15 | Mon 14:00 | Mobile UI and seeded replay. Open a zero-wallet tab and finish the full flow. |
| 16 | Mon 15:00 | Build the static artifact and deploy to Pages, verify exact SHA. |
| 17 | Mon 16:00 | Re-run in two incognito sessions. Start external tester attempts where possible. |
| 18 | Mon 17:00 | Stage a preannounced demo sell on devnet from a separate wallet, record the live market quote and vault before exercise. |
| 19 | Mon 18:00 | Record the live take and the actual two-party balance changes, plus one spare take. |
| 20 | Mon 19:00 | Harden the largest failure from the take. Verify remaining supply and date fit. |
| 21 | Mon 20:00 | If P0 gates are complete, allow read-only Pyth context. Otherwise work on P0. |
| 22 | Mon 21:00 | If the core is stable and spare capacity remains, try the optional share preview. |
| 23 | Mon 22:00 | Run final review, confirm CI, reconcile screenshots and disclosed component versions. |
| 24 | Mon 23:00 | Freeze-ready candidate. Tag reviewed SHA, back up receipts, render a draft 90-second cut. |
| 25 | Tue 06:00 | Feature freeze. Confirm release deploy, served revision and known offer availability. |
| 26 | Tue 07:00 | Test live and replay on mobile/desktop incognito, confirm explorer links and view permissions. |
| 27 | Tue 08:00 | Final edit, captions, upload and test video visibility. |
| 28 | Tue 09:00 | Fill submission from actual evidence, get repository and asset links ready. |
| 29 | Tue 10:00 | Submit if all links are ready. Open the saved submission in a clean session when possible. |
| 30 | Tue 11:00 | Fix link or copy issues, verify saved confirmation by 12:00 and retain screenshots. |

## Cut lines

- **H2 (Sun 20:00)** If the SDK wrapper conflicts, prove a pm-AMM buy in the canonical devnet reference app and feed the resulting wallet into the Backstop flow. If pm-AMM remains blocked after H3, verify RPC/faucet independently and build the fixed-lot smoke against a labeled standard SPL devnet fixture. Restore the real integration before any sponsor claim. If it stays unavailable, the demo may still prove the program, with the integration gap prominently disclosed.
- **H8 (Mon 08:00, end of slot)** If the program cannot exercise by 09:00, use one mint, one open offer, one active holder and a terminal status with reclaim. Keep fund/accept/exercise/reclaim and all signer/mint/time checks. Remove direct buying, chart, URL-share polish and on-chain telemetry first.
- **H16 (Mon 15:00)** If self-serve is unstable, route the buy button to the reference market and prioritize a stable signing path for acceptance/exercise. Keep a read-only real receipt and replay available without install.
- **H20 (Mon 19:00)** Drop Pyth context first, then Blink and read-only keeper, then any motion graphics. Never cut error/expired states, mint provenance, transaction receipts, or truthful labeling. After freeze, patch release blockers only.
