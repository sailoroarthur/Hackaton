#!/usr/bin/env bash
set -euo pipefail

program_id=768L37YQMxcxpUPLirPhkZC9xTGLuQEVrf2jop93uB7o
binary=${BACKSTOP_SO:-target/deploy/backstop.so}
validator=${BACKSTOP_VALIDATOR_BIN:-solana-test-validator}
rpc_port=${BACKSTOP_TEST_RPC_PORT:-19061}
export BACKSTOP_LOCAL_RPC=http://127.0.0.1:$rpc_port
ledger=$(mktemp -d)
validator_pid=

cleanup() {
  if [[ -n $validator_pid ]]; then
    kill "$validator_pid" 2>/dev/null || true
    wait "$validator_pid" 2>/dev/null || true
  fi
  rm -rf "$ledger"
}
trap cleanup EXIT

RAYON_NUM_THREADS=2 SOLANA_RAYON_THREADS=2 "$validator" \
  --ledger "$ledger" --bind-address 127.0.0.1 --rpc-port "$rpc_port" \
  --gossip-port "$((rpc_port + 2))" --faucet-port "$((rpc_port + 3))" \
  --dynamic-port-range "$((rpc_port + 10))-$((rpc_port + 39))" \
  --bpf-program "$program_id" "$binary" --quiet > "$ledger/validator.log" 2>&1 &
validator_pid=$!

online=false
for (( attempt=0; attempt<50; attempt++ )); do
  if ! kill -0 "$validator_pid" 2>/dev/null; then
    break
  fi
  if curl --silent --fail --max-time 2 "$BACKSTOP_LOCAL_RPC/health" | grep -Fxq "ok"; then
    online=true
    break
  fi
  sleep 0.4
done

if [[ $online != true ]]; then
  cat "$ledger/validator.log" >&2
  exit 1
fi

node --test scripts/maker/local-validator.test.mjs
