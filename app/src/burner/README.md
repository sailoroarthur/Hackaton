# pm-AMM devnet burner integration

The TypeScript wallet and React hook are adapted from the [sparkfun-labs/pm-amm burner kit](https://github.com/sparkfun-labs/pm-amm/tree/d5b407b6dbb83272e7dcd5b767270d5fd64786f1/examples/burner-wallet), pinned to commit `d5b407b6dbb83272e7dcd5b767270d5fd64786f1`. See the adjacent upstream MIT notice. Adaptations retain the devnet faucet and signing client and add public RPC confirmation polling, surfaced retry information and faucet receipt, plus wallet-storage error handling for the demo. The live app never sends a burner key to a server.
