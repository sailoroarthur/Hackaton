# Outcome Backstop · Evidence

<!-- backstop-release:start -->
The submitted Pages app is **REPLAY - illustrative prices**. Settlement and maker inventory were verified on a local validator. The Predict devnet quote was read-only. The last funding check returned 0 SOL, so public devnet trading and exercise remain unverified.
<!-- backstop-release:end -->

| Check | Result |
|---|---|
| Anchor SBF | Eight tests passed across generated IDL compatibility and seven lifecycle cases, covering all five instructions and atomic rollback. [Anchor CI](https://github.com/sailoroarthur/Hackaton/actions/workflows/program.yml) |
| Devnet collateral | [Finalized faucet claim](https://solscan.io/tx/2rvP9mU1pYnTPX47urcLfN7STtTL3yPNi7VDJiEXtUXudhwn1cFJs22R3q58sHTz9Wg9YkHY8habWy2yG9QSVpCV?cluster=devnet), 1,000 mUSDC. The faucet later responded 429 and three CLI airdrops failed. |
| Devnet deploy budget | The stripped sBPFv3 ELF is 216,056 bytes. `--max-len 216056` uses that exact capacity. The devnet preflight budget is **0.594183075 SOL** for the program, four smoke transactions on a fresh Predict market and two funded offers. It accounts for the metadata creation fees and credits the exercised vault rent against inventory funding. [Verified sBPFv3 artifact](https://github.com/sailoroarthur/Hackaton/actions/runs/47711489940) |
| Read-only devnet premium | Predict market `13dYqw192U6NuzMvNEzvELoEHg8D8dSL5UxdXNoDmA87`, confirmed slot `530249447`. One YES at a 0.35 mUSDC gross floor for one hour. Spot 0.20, strike distance 0.15, premium 0.160544 mUSDC, fee-adjusted sell 0.194479 mUSDC and net floor 0.189456 mUSDC. [Raw quote snapshot](evidence/devnet-premium.json) |
| Local maker | Six vaults held their exact gross payouts. Re-running refill created zero duplicates. The test exercised one offer, opened a replacement and reclaimed an expired offer. The sponsored run started the maker at the system account rent minimum. [Local replay evidence](evidence/local-maker.json) · [Sponsored run](evidence/local-maker-sponsored.json) |
| Browser release | Playwright recorded public revision `91826264846ed2655157e9ffc0633fd41d824e25` at 1280×720. It selected lot, strike and expiry, displayed the four premium components, and completed Protect → Simulate price drop → Exercise. The fixture showed a 52 mUSDC unprotected loss, 35 mUSDC gross payout and 30 mUSDC net protected loss. [Public REPLAY app](https://sailoroarthur.github.io/Hackaton/) · [Verified Pages run](https://github.com/sailoroarthur/Hackaton/actions/runs/47714070969) |
| Submission video | FFmpeg exported a 90-second H.264 MP4 at 1280×720 and 25 fps, with no audio track. The REPLAY label stays visible through the title card. The captioned recording and evidence cards distinguish illustrative prices, local settlement and the read-only devnet quote. [Public MP4](https://raw.githubusercontent.com/sailoroarthur/Hackaton/main/docs/demo.mp4) |

## REPLAY · Local settlement

| Account | Before exercise | After exercise |
|---|---:|---:|
| Holder YES | 100 | 0 |
| Maker YES | 0 | 100 |
| Holder test collateral | 5 | 40 |
| Maker test collateral | 65 | 65 |
| Vault escrow | 35 | 0 |

The 5-unit premium was paid before this snapshot. The separate 60 entry and 8 sale quote are scenario values used in the replay. The program test forced a failed collateral transfer and verified rollback of the YES delivery. Local receipts have no public Solscan links.

## `pnpm test:go-live`

An empty local wallet blocked before sending. The harness funded exactly the quoted local minimum and interrupted the first run after finalized exercise. On resume the local test used the remaining quoted amount, then finished with zero SOL. The holder delivered 10 fixture YES and received 4.8 fixture collateral. The local Git remote received generated docs and the fixture manifest. The third run preserved the same revision. [Local balances, offer PDAs and signatures](evidence/local-go-live.json)

```text
PASS smoke LOCAL VALIDATOR FIXTURE · illustrative prices · 4 transactions
PASS inventory 2 funded vaults
PASS local Git publication 4a62b93b93d56eba15ee02c2de0cfbcd7cf7437e
PASS balance 0.000000000 SOL · required 0.000000000 SOL
PASS local release proof: 4 smoke receipts, 2 funded offers and both exercise transfers
PASS release resumed after interruption; second publish preserved the revision
```

## Funding attempts

Close-out CLI retries against devnet each returned `airdrop request failed`. The finalized balance remained 0 SOL.

- Try 1 · 0.5 SOL · rejected.
- Try 2 · 1 SOL · rejected after 2 seconds of backoff.
- Try 3 · 0.5 SOL · rejected after 4 seconds of backoff.
- Try 4 · 1 SOL · rejected after 8 seconds of backoff.
- Try 5 · 0.5 SOL · rejected after 12 seconds of backoff.

Earlier results:

- CLI 0.5 SOL returned `airdrop request failed`.
- CLI 1 SOL after four seconds returned `airdrop request failed`.
- Predict builder faucet finalized 1,000 mUSDC and returned `sol: 0`, `solSkipped: reserve`. [Receipt](https://solscan.io/tx/5vei3rQdtBt7PnuU2tmFz1ogcx7EhoUP48kZvjt9rm9VAATGDtmcqVPhraSVzehvQ4iAwEH5gEsympxpnyqr42g1?cluster=devnet)
- Solana’s programmatic faucet returned HTTP 429 with a verification page.
