# Verified evidence

| Check | Evidence |
|---|---|
| Rust program | Host `cargo check --locked -p backstop` passed. The five Anchor handlers and runtime tests are in `programs/backstop/`. |
| JavaScript checks | Build, typecheck, lint and seven payoff/premium tests passed locally. |
| Devnet faucet | [Finalized mUSDC claim](https://solscan.io/tx/2rvP9mU1pYnTPX47urcLfN7STtTL3yPNi7VDJiEXtUXudhwn1cFJs22R3q58sHTz9Wg9YkHY8habWy2yG9QSVpCV?cluster=devnet), 1,000 mUSDC. The faucet skipped SOL and public RPC rejected an airdrop with HTTP 410. |
| Backstop deployment and round-trip | Pending verified devnet SOL, deployment, and transaction receipts. Declared program ID `768L37YQMxcxpUPLirPhkZC9xTGLuQEVrf2jop93uB7o`. |
| Browser and maker service | Pending successful Task 1 devnet gate. |

Disposable devnet fee payer `HFgkd5fpqoKAaYkVnbyTEFYPqQ2eHGDuYDUcrYf217bc`. Local test token and replay price fixtures are illustrative. The recorded faucet receipt proves test collateral funding only.
