# Phase 3 · Build plan

## Paths and gates

| Path | Ownership |
|---|---|
| `programs/` | Anchor protective-put escrow, public IDL, lifecycle and adversarial tests. |
| `app/` | React/Vite holder, premium model and tests, itemized premium, payoff, devnet burner and replay. |
| `scripts/pm-amm/`, `scripts/backstop/` | Reproducible devnet market, fixed-lot smoke and evidence. |
| `scripts/maker/` | Devnet quote, full-reserve funding and expiry reclaim. |
| `scripts/video-mainnet/` | Isolated mainnet capture CLI and runbook. |
| `keeper/` | Optional read-only health and Pyth status. |
| `.github/`, `docs/` | CI, GitHub Pages release and submission material. |

1. **Devnet contract first.** Prove the real pm-AMM YES buy → maker funds full strike → holder accepts and pays → holder exercises flow headlessly. Prove an expired second offer can be reclaimed. Pin the verified mints and program IDs. The live contract test can use fixed terms before the automated quoter lands.
2. **Premium, burner and maker.** Reconcile backend and UI to the shared premium model. Use one “Try live demo” tap with `useBurnerWallet`, then explicit buy, accept and exercise actions. Run the maker bot with a distinct signer. Verify one fresh bot quote appears in the app, funding precedes acceptance, the published breakdown equals the on-chain premium, and a restart/retry does not duplicate exposure. Demonstrate actual expiry reclaim on a separate short-lived devnet offer. Preserve a no-signing replay for faucet/rate-limit failures.
3. **Mainnet clip.** Capture one small round-trip only after the bot and burner devnet gate. Keep the public app and shared demo endpoint on devnet. Use the preflight below.
4. **Release.** Build, typecheck, lint and test on PRs and main. Use the checked-in Anchor test commands once available. Deploy a single Pages artifact per revision under `/Hackaton/` with serialized deployment, an artifact name containing the run ID and attempt, least-privilege deploy permissions, and exact served-SHA verification. Smoke both clean desktop and mobile sessions. [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

**API and transaction checks.** `@pm-amm/sdk@0.2.0` exposes `send.swap(market, direction, amountInMicro, minOutputMicro)`. Use `marketState` to accrue reserves and `quoteSwap` for execution previews. Keep browser burner signing scoped to devnet with a dedicated storage key, no key export/telemetry in the app, and clear funding, retry and insufficient-funds states. Use a fresh blockhash, simulate before send, cap priority fees, confirm the same signed lifetime and check token deltas. Query the signature and offer PDA before retrying an unknown send. [Predict devnet kit](https://predict-pm-amm.dev/hackathon.md) · [SDK reference](https://predict-pm-amm.dev/llms.txt) · [Burner guide](https://predict-pm-amm.dev/burner/README.md) · [Simulation RPC](https://solana.com/docs/rpc/http/simulatetransaction)

**Maker loop.** Poll only the designated devnet market and known offer PDAs. Quote from a confirmed active snapshot, set an acceptance cutoff no later than 30 seconds after that snapshot, derive the PDA from deterministic maker+slot identifiers across restarts, simulate and fund once, then serve the four-component breakdown keyed by the confirmed PDA. After the relevant deadline, reclaim the unaccepted or expired offer. Make bootstrap, provision and replacement respect both an offer-count limit and an aggregate reserve limit, including in-flight transactions. Start with one live offer and at most 100 mUSDC of maker reserve. Keep wallet credentials local. Output a small public JSON offer receipt or an equivalent read-only feed with slot, terms and component amounts encoded as decimal strings. The app reads confirmed data and verifies the premium matches the immutable active quote. If it can't reconcile a pending quote, prompt refresh. An accepted put remains visible from its on-chain terms.

## Mainnet video gate

- Use an existing open, tradable Predict pm-AMM market with verified native Circle USDC collateral and transferable legacy six-decimal YES. Confirm the pm-AMM and capture-specific Outcome Backstop deployments, genesis hash, mint owners, vault, and market terms from the same mainnet endpoint. A read-only check confirmed the upstream mainnet pm-AMM executable and Circle mint's legacy SPL program and six decimals. The capture market and the Backstop deployment still need verification. [Predict mainnet note](https://predict-pm-amm.dev/hackathon.md) · [Circle USDC mint](https://developers.circle.com/stablecoins/usdc-contract-addresses)
- Local CLI defaults to dry-run. Generate separate throwaway holder and maker wallets for the clip. If deploying Backstop is necessary, use an isolated deployer and no browser or demo wallet keys. Target about 1 USDC for the purchase and at most 5 USDC aggregate funded across the capture wallets. Include the separate SOL fees and account/deployment rent in the operator's reviewed preflight. Stop if limits, liquidity, verification, or safe signing fail.
- The owner broadcasts one successful sequence: **buy YES → maker reserves full floor payout → holder accepts and pays → holder exercises**. Lock a small lot the actual buy supports. Print and verify the four confirmed signatures, exact holder/maker/vault token deltas and USDC mint. No published mainnet signing UI at any point. If the holder exercises while the quoted sale price is better, call it a deliberate settlement proof and report the actual economics.
- If a verified or affordable mainnet capture cannot happen by its cut line, use the confirmed devnet footage and leave the mainnet claim out. Keep sample P&L, staged test-funded price movement and real mainnet receipts distinctly labeled.

## Thirty productive hours in Brasília time

Each row covers the hour beginning at the listed time. Sleep 00:00–06:00 both nights. Feature freeze Tuesday at 06:00. Submit by 12:00.

| Hour | Brasília | Target |
|---:|---|---|
| 1 | Sun 18:00 | Start vendor SDK spike and Anchor lifecycle in parallel. Confirm program, test collateral and official exact quote. |
| 2 | Sun 19:00 | Buy real pm-AMM YES on devnet. Record market, mint owners, lot and buy receipt. |
| 3 | Sun 20:00 | Freeze PDA/IDL interface, verified mints and devnet lot. |
| 4 | Sun 21:00 | Implement and test full-payout funding and paid acceptance. |
| 5 | Sun 22:00 | Implement and test atomic exercise and expiry reclaim with exact deltas. |
| 6 | Sun 23:00 | Build reviewed program and deploy to devnet from Playground or pinned CLI. |
| 7 | Mon 06:00 | Complete headless devnet buy, funding, acceptance and exercise evidence. |
| 8 | Mon 07:00 | Prove expiry reclaim and full rollback on a failing token transfer. Capture reserve and holder delta receipts. |
| 9 | Mon 08:00 | Start burner and maker work in parallel. Wire the pricing model to live accrued reserves and pin the breakdown interface. |
| 10 | Mon 09:00 | Integrate the official burner hook and fresh-browser faucet flow. The maker verifies the fixed terms and quotes a live premium. |
| 11 | Mon 10:00 | Wire browser buy/accept/exercise to simulated and confirmed signing. Maker funds an offer and publishes its breakdown. |
| 12 | Mon 11:00 | Show a same-lot P&L scenario and live premium components. Verify model/offer reconciliation. |
| 13 | Mon 12:00 | Run maker reclaim and restart checks. Replenish after expiry without duplicate reserves. |
| 14 | Mon 13:00 | Complete a clean-browser holder trip against the real bot vault. Test mobile, expiry and faucet failure. |
| 15 | Mon 14:00 | Publish Pages candidate and confirm served SHA. Record the staged price-drop scene and clean devnet fallback. |
| 16 | Mon 15:00 | Mainnet read-only preflight. Select real USDC market, verify both programs and total exposure, simulate each planned transaction. |
| 17 | Mon 16:00 | Record the small owner-run mainnet sequence once, with throwaway role wallets, if all gates pass. |
| 18 | Mon 17:00 | Reconcile clip signatures and token deltas. Verify footage clearly distinguishes devnet and mainnet. |
| 19 | Mon 18:00 | Re-run clean-browser smoke. Check maker supply and preserve a fallback take. |
| 20 | Mon 19:00 | Cut extras unless core release and evidence are green. |
| 21 | Mon 20:00 | Optional Pyth and read-only keeper only with spare capacity. |
| 22 | Mon 21:00 | Optional Blink only with spare capacity. |
| 23 | Mon 22:00 | Audit issue acceptance, dependency credits and what's new against the actual release. |
| 24 | Mon 23:00 | Tag the reviewed release candidate and export the draft 90-second edit. |
| 25 | Tue 06:00 | Feature freeze. Verify Pages SHA, available vaults and receipts. |
| 26 | Tue 07:00 | Test incognito/mobile, burner, replay and all explorer links. |
| 27 | Tue 08:00 | Final cut, captions, upload and video visibility check. |
| 28 | Tue 09:00 | Finalize submission claims and links against evidence. |
| 29 | Tue 10:00 | Submit and reopen the saved entry. |
| 30 | Tue 11:00 | Correct access or copy, confirm submission by noon. |

## Cut lines

- **Sun 20:00.** If SDK wrapping blocks the buy, use the upstream devnet reference app to acquire the real lot and keep Backstop proof independent of browser convenience. If pm-AMM stays blocked, label an SPL fixture honestly and restore real pm-AMM before claiming the integration.
- **Mon 08:00.** If the core is behind, narrow to one YES mint and fixed-lot terms. Preserve full funding, acceptance, exercise, reclaim, token validation and receipts.
- **Mon 15:00.** Prioritize one fresh-browser round-trip and a running bot over charts or secondary screens. If preflight cannot verify the safe mainnet path before **Mon 18:00**, ship the labeled devnet fallback.
- **Mon 19:00.** Cut Pyth, optional read-only keeper and Blink first. Maker funding and reclaim are part of the protected product path. Feature freeze remains **Tue 06:00**.
