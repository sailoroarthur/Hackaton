import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { resolve } from "node:path";
import { BACKSTOP_PROGRAM_ID } from "./instructions.mjs";
import { connectDevnet, readSigner } from "./rpc.mjs";

const walletDir = process.env.BACKSTOP_KEYS_DIR;
assert(walletDir, "Set BACKSTOP_KEYS_DIR to the disposable devnet key directory");
const deployerPath = resolve(walletDir, "deployer.json");
const programPath = resolve(walletDir, "program.json");
const payer = readSigner(deployerPath).publicKey;
assert(readSigner(programPath).publicKey.equals(BACKSTOP_PROGRAM_ID), "Program signer does not match the declared Anchor ID");

const binary = process.env.BACKSTOP_SO ?? "target/deploy/backstop.so";
const length = statSync(binary).size;
const rpc = await connectDevnet();
const existing = await rpc.getAccountInfo(BACKSTOP_PROGRAM_ID);
assert(!existing, "A program account already exists. Verify its bytecode before using it.");
const [programRent, bufferRent, programDataRent, balance] = await Promise.all([
  rpc.getMinimumBalanceForRentExemption(36),
  rpc.getMinimumBalanceForRentExemption(length + 37),
  rpc.getMinimumBalanceForRentExemption(length + 45),
  rpc.getBalance(payer),
]);
const budget = programRent + bufferRent + programDataRent + 120_000_000;
console.log(JSON.stringify({
  cluster: "devnet",
  payer: payer.toBase58(),
  program: BACKSTOP_PROGRAM_ID.toBase58(),
  binaryBytes: length,
  balanceLamports: balance,
  budgetLamports: budget,
}, null, 2));
if (process.argv.includes("--check")) {
  process.exitCode = balance < budget ? 1 : 0;
} else {
  assert(balance >= budget, "Insufficient devnet SOL for deployment rent, staging buffer and smoke");
  const result = spawnSync(process.env.BACKSTOP_SOLANA_BIN ?? "solana", [
    "--url", rpc.rpcEndpoint,
    "--keypair", deployerPath,
    "--commitment", "confirmed",
    "program", "deploy", "--program-id", programPath,
    "--max-len", String(length),
    "--max-sign-attempts", "2",
    "--use-rpc",
    "--with-compute-unit-price", "1000",
    "--output", "json",
    binary,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, "Solana deployment failed");
  assert((await rpc.getAccountInfo(BACKSTOP_PROGRAM_ID))?.executable, "Deploy response did not produce an executable account");
  console.log(`PASS https://solscan.io/account/${BACKSTOP_PROGRAM_ID.toBase58()}?cluster=devnet`);
}
