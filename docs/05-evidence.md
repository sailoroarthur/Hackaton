# Verified evidence

| Check | Evidence |
|---|---|
| Rust program | The [SBF build, seven LiteSVM cases and the generated-IDL client test](https://github.com/sailoroarthur/Hackaton/actions/runs/47704745554) passed. The 260,056-byte CI artifact hash matched before the eight local tests passed. |
| JavaScript checks | Build, typecheck, lint and seven payoff/premium tests passed locally and in [CI](https://github.com/sailoroarthur/Hackaton/actions/runs/47704745660). |
| Devnet faucet | [Finalized mUSDC claim](https://solscan.io/tx/2rvP9mU1pYnTPX47urcLfN7STtTL3yPNi7VDJiEXtUXudhwn1cFJs22R3q58sHTz9Wg9YkHY8habWy2yG9QSVpCV?cluster=devnet), 1,000 mUSDC. The faucet skipped SOL and public RPC rejected an airdrop with HTTP 410. |
| Backstop deployment and round-trip | Deployment preflight measured 0 SOL and an estimated 1.46058105 SOL budget for the staged deploy and smoke. A credit of 2 test SOL covers this estimate. Declared program ID `768L37YQMxcxpUPLirPhkZC9xTGLuQEVrf2jop93uB7o`. |
| Browser and maker service | Pending successful Task 1 devnet gate. |

Disposable devnet fee payer `HFgkd5fpqoKAaYkVnbyTEFYPqQ2eHGDuYDUcrYf217bc`. Local test token and replay price fixtures are illustrative. The recorded faucet receipt proves test collateral funding only. After devnet funding, execute `pnpm deploy:devnet` followed by `pnpm smoke:devnet` with the disposable keys directory configured.


## Local exercise balances

These are LiteSVM fixture balances, shown in display units. The atomic test also forces a frozen payout destination and checks that YES delivery rolls back.

| Token account | Before exercise | After exercise |
|---|---:|---:|
| Holder YES | 100 | 0 |
| Maker YES | 0 | 100 |
| Holder test collateral | 5 | 40 |

The buyer had already paid the 5-unit premium before the first column. This is local execution evidence. It has no devnet explorer receipt.
