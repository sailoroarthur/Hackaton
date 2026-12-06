# Predict pm-AMM integration

`upstream-helpers.ts` is copied unchanged from [Predict's published helper](https://predict-pm-amm.dev/helpers/pm-amm-helpers.ts). SHA-256 `9aec15504a39e927fe2a6de57ba318e3837c576189ec988b454a11a42bdca6c6`. See [upstream MIT notice](LICENSE.upstream) and [sparkfun-labs/pm-amm](https://github.com/sparkfun-labs/pm-amm).

The runner uses the [devnet quickstart](https://predict-pm-amm.dev/quickstart/index.cjs) for faucet and market creation and the [SDK reference](https://predict-pm-amm.dev/llms.txt) for `fromProvider`, mint derivation, market reads and `ix.swap`. A separate controlled wallet buys NO to push the same-lot YES sell quote lower inside the test market.
