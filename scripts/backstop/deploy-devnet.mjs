import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Keypair } from "@solana/web3.js";
import { calculateDeployBudget, PRIORITY_PRICE } from "./deploy-budget.mjs";
import { BACKSTOP_PROGRAM_ID } from "./instructions.mjs";
import { connectDevnet, readSigner } from "./rpc.mjs";

const walletDir = process.env.BACKSTOP_KEYS_DIR;
assert(walletDir, "Set BACKSTOP_KEYS_DIR to the disposable devnet key directory");
const deployerPath = resolve(walletDir, "deployer.json");
const programPath = resolve(walletDir, "program.json");
const payer = readSigner(deployerPath).publicKey;
assert(readSigner(programPath).publicKey.equals(BACKSTOP_PROGRAM_ID), "Program signer does not match the declared Anchor ID");

const binary = process.env.BACKSTOP_SO ?? "target/deploy/backstop.so";
const bytes = readFileSync(binary);
const length = bytes.length;
assert(length >= 64 && bytes.readUInt32BE(0) === 0x7f454c46 && bytes.readUInt32LE(48) === 3,
  "Devnet requires an sBPFv3 ELF. Build Backstop with cargo build-sbf --arch v3.");
const rpc = await connectDevnet();
const existing = await rpc.getAccountInfo(BACKSTOP_PROGRAM_ID);
assert(!existing, "A program account already exists. Verify its bytecode before using it.");
const [estimate, balance] = await Promise.all([
  calculateDeployBudget(rpc, payer, length, bytes),
  rpc.getBalance(payer),
]);
const budget = estimate.budgetLamports;
console.log(JSON.stringify({
  cluster: "devnet",
  payer: payer.toBase58(),
  program: BACKSTOP_PROGRAM_ID.toBase58(),
  binaryBytes: length,
  balanceLamports: balance,
  shortfallLamports: Math.max(0, budget - balance),
  ...estimate,
}, null, 2));
if (process.argv.includes("--check")) {
  process.exitCode = balance < budget ? 1 : 0;
} else {
  assert(balance >= budget, "Insufficient devnet SOL for deployment rent, staging buffer and smoke");
  // An explicit buffer prevents the CLI from printing an ephemeral recovery phrase.
  const bufferPath = resolve(walletDir, "deploy-buffer-keypair.json");
  if (!existsSync(bufferPath)) {
    writeFileSync(bufferPath, JSON.stringify(Array.from(Keypair.generate().secretKey)), { flag: "wx", mode: 0o600 });
  }
  const result = spawnSync(process.env.BACKSTOP_SOLANA_BIN ?? "solana", [
    "--url", rpc.rpcEndpoint,
    "--keypair", deployerPath,
    "--commitment", "confirmed",
    "program", "deploy", "--program-id", programPath, "--buffer", bufferPath,
    "--max-len", String(estimate.maxLength),
    "--max-sign-attempts", "2",
    "--use-rpc",
    "--with-compute-unit-price", String(PRIORITY_PRICE),
    "--output", "json",
    binary,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, "Solana deployment failed");
  assert((await rpc.getAccountInfo(BACKSTOP_PROGRAM_ID))?.executable, "Deploy response did not produce an executable account");
  console.log(`PASS https://solscan.io/account/${BACKSTOP_PROGRAM_ID.toBase58()}?cluster=devnet`);
}
