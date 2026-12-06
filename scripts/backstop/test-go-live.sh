#!/usr/bin/env bash
set -euo pipefail
source_root=$PWD
runtime=${BACKSTOP_SOLANA_BIN:-/tmp/backstop-agave44/solana-release/bin/solana}
source_keys=${BACKSTOP_KEYS_DIR:-/tmp/backstop-devnet-keys}
fixture=$(mktemp -d)
validator_pid=
cleanup() {
  if [[ -n $validator_pid ]]; then kill "$validator_pid" 2>/dev/null || true; wait "$validator_pid" 2>/dev/null || true; fi
  rm -rf "$fixture"
}
trap cleanup EXIT
mkdir "$fixture/keys" "$fixture/checkout"
cp "$source_keys/program.json" "$fixture/keys/program.json"
for role in deployer maker; do
  "${runtime%solana}solana-keygen" new --no-bip39-passphrase --silent -o "$fixture/keys/$role.json" >/dev/null
done
git ls-files -z --cached --others --exclude-standard | sort -zu | tar -cf - --null -T - | tar -xf - -C "$fixture/checkout"
ln -s "$source_root/node_modules" "$fixture/checkout/node_modules"
git init -q --bare --initial-branch=main "$fixture/remote.git"
cd "$fixture/checkout"
git init -q --initial-branch=main
git config user.name 'Outcome Backstop Local Test'
git config user.email local-test@example.invalid
git add .
git commit -qm 'Local fixture baseline'
git remote add origin "$fixture/remote.git"
git push -q -u origin main
rpc_port=${BACKSTOP_RELEASE_TEST_PORT:-19211}
export BACKSTOP_LOCAL_RPC=http://127.0.0.1:$rpc_port
export BACKSTOP_KEYS_DIR="$fixture/keys"
export BACKSTOP_SOLANA_BIN="$runtime"
export BACKSTOP_SO="$source_root/target/deploy/backstop.so"
export BACKSTOP_LEGACY_SO="$source_root/target/sbfv0/backstop.so"
export BACKSTOP_MAKER_TEST_SO="$BACKSTOP_SO"
RAYON_NUM_THREADS=2 SOLANA_RAYON_THREADS=2 "${runtime%solana}solana-test-validator" --ledger "$fixture/ledger" \
  --bind-address 127.0.0.1 --rpc-port "$rpc_port" --gossip-port "$((rpc_port + 2))" \
  --faucet-port "$((rpc_port + 3))" --dynamic-port-range "$((rpc_port + 10))-$((rpc_port + 39))" \
  --quiet > "$fixture/validator.log" 2>&1 &
validator_pid=$!
for ((i=0; i<50; i++)); do
  if curl -fs --max-time 1 "$BACKSTOP_LOCAL_RPC/health" | grep -Fxq ok; then break; fi
  sleep 0.4
done
if ! output=$(pnpm go-live --local --check 2>&1); then
  echo "$output" | grep 'BLOCKED · send'
  minimum=$(awk '/BLOCKED · send/{print $4}' <<< "$output")
else
  echo 'Expected the empty local payer to block' >&2
  exit 1
fi
"$runtime" airdrop "$minimum" --url "$BACKSTOP_LOCAL_RPC" --keypair "$BACKSTOP_KEYS_DIR/deployer.json" --commitment finalized >/dev/null
if BACKSTOP_LOCAL_PAUSE_AFTER_SMOKE=1 pnpm go-live --local > "$fixture/first-run.log" 2>&1; then
  echo 'Expected the local interruption' >&2
  exit 1
fi
cat "$fixture/first-run.log"
grep -Fq 'LOCAL TEST INTERRUPTION after finalized smoke' "$fixture/first-run.log"
pnpm go-live --local
revision=$(git rev-parse HEAD)
pnpm go-live --local
[[ $(git rev-parse HEAD) == "$revision" ]]
node --input-type=module -e 'import assert from "node:assert/strict"; import fs from "node:fs"; const e=JSON.parse(fs.readFileSync("docs/evidence/release.json")); assert.equal(e.cluster,"local-validator-fixture"); assert.equal(e.inventory.length,2); assert.equal(Object.keys(e.smoke.signatures).length,4); assert.equal(e.smoke.afterExercise.vault,"0"); console.log("PASS local release proof: 4 smoke receipts, 2 funded offers and both exercise transfers");'
echo 'PASS release resumed after interruption; second publish preserved the revision'
