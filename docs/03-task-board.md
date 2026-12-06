# Phase 3 · Task board and exact agent prompts

Start P0-A, P0-B, P0-C and P0-E together. Start P0-D when A provides fixed program/mint references and B gives IDL and a deployed program. Start P0-F once D has a confirmed devnet exercise and E has published the matching build. P1 issues stay unassigned until P0 is green and their cut lines are still open.

## P0-A · Prove the Predict devnet lifecycle

**Owner and paths** Codex, `scripts/pm-amm/`. Parallel with B, C and E.

**Acceptance** Pin the exact SDK version and checked signature of the installed API. Reproduce funded disposable devnet wallet, market and real buy. Return market PDA, exact collateral/outcome mints and token program, lot, executable sell quote and receipt. An existing reference market is acceptable. Put only public IDs in the fixture.

> Implement the Predict pm-AMM integration spike for Outcome Backstop under scripts/pm-amm only. Read docs/02-spec.md, the official hackathon kit at https://predict-pm-amm.dev/hackathon.md and the installed SDK declarations. Resolve the positional/object swap discrepancy via the actual pinned package and a devnet trade. Use a disposable devnet wallet stored outside Git. Verify program executable, both mint owners/decimals and full-lot balance. Use the upstream exact quote helper to quote a same-lot sell after the purchase. Save reproducible steps, transaction signature, program/market/mints, lot and fee units. If publishing a fixture, include only public devnet addresses. Report live evidence and any remaining provider blockers.

## P0-B · Implement, test and deploy the Anchor offer

**Owner and paths** Codex and Playground AI, `programs/`. Parallel with A, C and E. The owner merges and controls the devnet upgrade authority.

**Acceptance** Create/fund, accept, exercise and reclaim pass in integration tests. Cover wrong mint and authorities, duplicate accept/exercise, expired offer, maker early reclaim, insufficient tokens, dust and rollback. Verify ability to recreate a closed maker destination account. Commit the reviewed public IDL and verify deployed devnet program account.

> Implement the fixed-lot funded offer described in docs/02-spec.md under programs/ only. Start with a Playground-compatible Anchor build and declare dependencies verified against its compiler. Use the smallest safe state machine, verified legacy SPL Token accounts, maker+nonce PDA and chain time. All transfers are checked and atomic. Exercise moves the exact lot and payout without a quote or oracle. Add integration tests for every acceptance criterion on this issue, and verify complete balance deltas after failures. Return toolchain versions, reviewed IDL, test commands and logs. Deploy to devnet only through the owner-controlled wallet and report program ID and deployment receipt.
>
> Playground AI prompt: Build this Anchor fixed-lot funded offer on devnet. Use the account schema and invariants in the pasted Phase 2 spec. Confirm the compiler and Token CPI versions before editing. Implement fund, accept, exercise and reclaim with exact transfer_checked quantities, a maker+nonce PDA and strict clock guards. Write success and rollback tests before proposing a deploy. Keep all keys in the Playground wallet and export Rust and IDL only. Return the program ID, cluster and transaction link.

## P0-C · Build the responsive holder screen and replay

**Owner and paths** Copilot coding agent, `app/src/view/`, `app/src/replay/` and presentation tests. Parallel with A, B and E.

**Acceptance** Mobile and desktop show same-lot sell quote, verified fund amount, premium, expiry, gross and net payoff. Replay uses integer amounts and no signing. Pending, failed, expired and missing-offer states remain understandable. Use fixture data until D wires the adapter.

> Build the responsive Outcome Backstop holder screen and deterministic replay in app/src/view and app/src/replay. Read docs/02-spec.md and reuse the payoff math in app/src/payoff.ts. Show the market sale quote and fixed payment side by side with lot, expiry, premium, vault status and a wallet action slot. Include testable empty, expired, pending, failure, confirmed and replay states. Replay has a fixed seed and never requests a signature or links a sample transaction. Use the fixture props and avoid touching program, chain adapter or workflow files. Return mobile/desktop verification and test results.

## P0-D · Wire signing, simulation and devnet evidence

**Owner and paths** Codex, `app/src/chain/`, plus script-side Backstop integration under `scripts/backstop/`. Depends on A and B. Coordinates the typed view interface with C.

**Acceptance** Separate the compatibility adapter, use a verified wallet and cluster, simulate before send, use capped fees, confirm lifetime and exact deltas. Run real fund, buy, accept and exercise transactions and provide a public explorer link for each. Verify four related actions with at least two distinct wallets and raw token balance diffs. Supply a no-RPC replay and a visible offers-exhausted state via C.

> Wire the reviewed IDL and Predict fixture into Outcome Backstop. Own app/src/chain and scripts/backstop only. Use @solana/kit for RPC and proof reads, and isolate the pinned pm-AMM Anchor/web3.js bridge. Simulate before sign/send, cap priority fee, handle 429 and blockhash expiration, and reconcile signature status before retry. Verify exact maker and holder token deltas on devnet before reporting success. Seed 5–10 maker offers if test funds and limits permit. Return reproducible smoke commands, signatures and public explorer links. Coordinate view props with issue P0-C.

## P0-E · Set up and verify GitHub Pages release

**Owner and paths** Copilot coding agent, `.github/workflows/`, `app/` build config only. Start scaffolding in parallel. Publish after D and C give a usable target.

**Acceptance** CI checks are real and pass on main. Pages serializes deploys, uses artifact run ID and attempt, and verifies exact artifact and served commit SHA. Published site opens in an incognito browser and works under the project subpath.

> Prepare Vite/GitHub Pages release for the public Hackaton repository. Read docs/03-build-plan.md and GitHub's custom Pages workflow docs. Keep existing CI checks, extend them to the runtime app and Anchor workspace when available, and deploy only after checks. Use Pages' project base and least-privilege permissions. Serialize to github-pages, use a unique artifact name that includes run ID and attempt, pass it to deploy-pages explicitly, and verify the deployed build-info.json matches the exact SHA with bounded retries. Validate workflow syntax using actionlint and verify the executed jobs and served URL. Touch workflow and build config only.

## P0-F · Verify public UX and package submission

**Owner and paths** Codex with builder recording and upload access, `docs/evidence/`, README and submission copy. Depends on D and E. Drafting can start earlier.

**Acceptance** Confirm incognito desktop and mobile working, trace on-chain receipts, reproduce seeded replay, verify video runs 90 seconds and links open. Report actual unique tester counts if observed. Submit with correct new work and third-party disclosures.

> Audit Outcome Backstop using the exact public build SHA and the checklist in docs/04-submission.md. Verify live mode with an empty browser and mobile viewport, the no-signing replay and confirmed devnet token deltas. Record real explorer links and tester outcomes, preserve only verified evidence. Fill README and submission copy from the actual release. Prepare the 90-second timeline and hand it to the recorder if browser/audio capture or upload is unavailable. Leave account-only actions to the signed-in owner.

## P1-G · Add read-only Pyth context and status

**Owner and paths** Copilot coding agent, `keeper/` and `app/src/context/`. Only after P0. Parallel with H.

**Acceptance** Read a verified Pyth SOL/USD feed with timestamp and confidence, show a safe stale/unavailable state, and add read-only demo status. The feature can be removed without affecting the exercise flow.

> Add optional read-only Pyth SOL/USD context and demo health checks. Read the current Pyth Price Feeds docs, verify the feed ID, exact API schema and configured provider. If public access is not available, keep the panel disabled. Show timestamp, confidence and stale/unavailable state. Use keeper/ only for read-only status and use no private keys. Do not change program settlement, transaction composition or demo success gates.

## P1-H · Add a Solana Action offer preview

**Owner and paths** Codex, separate service under `scripts/actions/`. Only after P0. Parallel with G.

**Acceptance** Conform to published Action GET/POST/headers and cluster metadata, validate exact program/mints/terms, simulate returned transaction, browser fallback always works. Use a devnet-compatible test renderer. Skip public Blink claims without support.

> Implement an optional devnet Action preview for one funded offer. Read https://solana.com/developers/docs/tools/actions and verify the SDK version, required CORS and network headers, GET metadata and POST request/response contracts. On POST build and simulate the unsigned acceptance transaction for the exact allowlisted paid offer and requester wallet. The client signs. Do not let a URL override program, cluster, collateral, mint or amounts. Keep the static site link as the fallback. If the chosen Blink client doesn't render devnet, demonstrate with a verified local renderer or leave disabled and document why.
