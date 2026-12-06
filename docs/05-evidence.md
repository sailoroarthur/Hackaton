# Outcome Backstop · Evidence

| Check | Result |
|---|---|
| Anchor SBF | Eight tests passed across generated IDL compatibility and seven lifecycle cases, covering all five instructions and atomic rollback. [Anchor CI](https://github.com/sailoroarthur/Hackaton/actions/workflows/program.yml) |
| Devnet collateral | [Finalized faucet claim](https://solscan.io/tx/2rvP9mU1pYnTPX47urcLfN7STtTL3yPNi7VDJiEXtUXudhwn1cFJs22R3q58sHTz9Wg9YkHY8habWy2yG9QSVpCV?cluster=devnet), 1,000 mUSDC. The faucet later responded 429 and three CLI airdrops failed. |
| Devnet deploy budget | The 260,056-byte binary uses a 520,112-byte allocation. At the sampled devnet rent and fee schedule, the planned program, six maker offers and quoted fee budget total **1.352931025 devnet SOL**. The extra 1 SOL margin covers smoke setup and retries. |
| Backstop devnet state | Reserved program ID `768L37YQMxcxpUPLirPhkZC9xTGLuQEVrf2jop93uB7o`. The deployment command stopped at its balance check before sending a transaction. At finalized slot `530253457`, the disposable fee payer `HFgkd5fpqoKAaYkVnbyTEFYPqQ2eHGDuYDUcrYf217bc` had 0 SOL and 1,000 mUSDC. The smoke and public inventory require a funded fee payer. |
| Live premium | Read-only Predict devnet market `13dYqw192U6NuzMvNEzvELoEHg8D8dSL5UxdXNoDmA87`, confirmed slot `530249447`. One YES at a 0.35 mUSDC gross floor for one hour. Spot 0.20, strike distance 0.15, premium 0.160544 mUSDC, fee-adjusted sell 0.194479 mUSDC and net floor 0.189456 mUSDC. No transaction was sent. [Raw quote snapshot](evidence/devnet-premium.json) |
| Local maker | Six vaults held their exact gross payouts. Re-running refill created zero duplicates. The test exercised one offer, opened a replacement and reclaimed an expired offer. The sponsored run started the maker at the system account rent minimum. [Local replay evidence](evidence/local-maker.json) · [Sponsored run](evidence/local-maker-sponsored.json) |
| Browser release | Public revision `51b9113784e322cfc4fe9c809e444dcd060d93b5` completed Protect → Simulate price drop → Exercise with the REPLAY label. At a 390-pixel viewport the results fit without horizontal scrolling. [Public REPLAY app](https://sailoroarthur.github.io/Hackaton/) · [Verified Pages run](https://github.com/sailoroarthur/Hackaton/actions/runs/47709904344) |

## REPLAY · Local settlement

| Account | Before exercise | After exercise |
|---|---:|---:|
| Holder YES | 100 | 0 |
| Maker YES | 0 | 100 |
| Holder test collateral | 5 | 40 |
| Maker test collateral | 65 | 65 |
| Vault escrow | 35 | 0 |

The 5-unit premium was paid before this snapshot. The separate 60 entry and 8 sale quote are scenario values used in the replay. The program test forced a failed collateral transfer and verified rollback of the YES delivery. Local receipts have no public Solscan links.
