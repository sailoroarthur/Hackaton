# Maker inventory

`inventory.json` configures six opening offers across two lot sizes and three strike and expiry tiers. The maker funds the full payout in each SPL vault. Anyone can accept an open offer on devnet while the maker is offline, until that offer expires or is consumed. The app reads confirmed offer and vault accounts. The funding transaction memo ties the confirmed premium terms to the four raw premium components.

Use the public Predict market ID from a successful devnet smoke. The market needs enough time before resolution to list all configured expiries. The script uses the verified pm-AMM market, legacy six-decimal YES and collateral mints, a confirmed snapshot, and the shared premium adapter. The maker needs the test collateral. You can use a separate disposable payer for fees and rent.

```bash
BACKSTOP_KEYS_DIR=/tmp/backstop-devnet-keys \
  BACKSTOP_MAKER_PAYER_KEYPAIR=/tmp/backstop-devnet-keys/deployer.json \
  BACKSTOP_MARKET=<market-from-smoke> \
  node scripts/maker/maker.mjs --publish app/public/live-config.json
```

The public manifest contains the maker and market addresses. The browser discovers the inventory directly from the chain, so rerunning refill for the same market needs no web redeploy. Rerun with `--reclaim-only` to close expired open and active vaults without opening offers. Listing inventory uses deterministic slot nonces and never creates a second open offer for the same slot on a repeated run. The bot still counts active accepted offers against its exposure caps. Keys stay outside the repository.

To exercise the maker path on a fresh local Agave validator, build the Backstop binary first and run:

```bash
BACKSTOP_VALIDATOR_BIN=solana-test-validator \
  BACKSTOP_MAKER_LOCAL_EVIDENCE=/tmp/backstop-maker-local-evidence.json \
  bash scripts/maker/test-local.sh
```

The fixture mints local test assets. It confirms six funded vaults, a no-op refill, exact acceptance and exercise balances, one replacement offer and an expired offer reclaim. Fixture quotes used for the replay are simulated, and local signatures have no public Solscan receipts.
