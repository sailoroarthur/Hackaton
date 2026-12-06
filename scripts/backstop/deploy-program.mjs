import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Keypair, PublicKey } from "@solana/web3.js";
import { BACKSTOP_PROGRAM_ID } from "./instructions.mjs";
import { readSigner } from "./rpc.mjs";

const loader = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
export function readBinary(path) {
  const binary = readFileSync(path);
  assert(binary.length >= 64 && binary.readUInt32BE(0) === 0x7f454c46 && binary.readUInt32LE(48) === 3,
    "Use the stripped sBPFv3 Backstop artifact from Anchor CI");
  return binary;
}

export async function inspectDeployment(connection, paths, binary, payer) {
  const existing = await connection.getAccountInfo(BACKSTOP_PROGRAM_ID, "finalized");
  if (existing) {
    assert(existing.executable && existing.owner.equals(loader), "Unexpected account at the Backstop program address");
    const dataAddress = new PublicKey(existing.data.subarray(4, 36));
    const data = await connection.getAccountInfo(dataAddress, "finalized");
    assert(data?.owner.equals(loader) && data.data.subarray(45).equals(binary), "Deployed program bytecode differs from the selected ELF");
    assert(data.data[12] === 1 && new PublicKey(data.data.subarray(13, 45)).equals(payer), "Program authority differs from the disposable deployer");
    return { deployed: true, dataAddress };
  }
  assert(!await connection.getAccountInfo(BACKSTOP_PROGRAM_ID, "confirmed"),
    "Backstop is awaiting finality; rerun before sending more SOL");
  const buffer = existsSync(paths.buffer) ? await connection.getAccountInfo(readSigner(paths.buffer).publicKey) : null;
  if (buffer) assert(buffer.owner.equals(loader) && buffer.data.length === 37 + binary.length && buffer.data[4] === 1 &&
    new PublicKey(buffer.data.subarray(5, 37)).equals(payer), "Staging buffer authority or size differs from the release");
  return { deployed: false, buffer };
}

export function deploymentPaths(keyDir) {
  return { program: resolve(keyDir, "program.json"), payer: resolve(keyDir, "deployer.json"),
    buffer: resolve(keyDir, "deploy-buffer-keypair.json"), binary: resolve(process.env.BACKSTOP_SO ?? "target/deploy/backstop.so") };
}

export async function deployProgram(connection, paths, binary, payer, inspection, cli) {
  let signature;
  if (!inspection.deployed) {
    assert(readSigner(paths.program).publicKey.equals(BACKSTOP_PROGRAM_ID), "Program signer does not match the declared ID");
    if (!existsSync(paths.buffer)) writeFileSync(paths.buffer, JSON.stringify(Array.from(Keypair.generate().secretKey)), { flag: "wx", mode: 0o600 });
    const result = execFileSync(cli, ["--url", connection.rpcEndpoint, "--keypair", paths.payer, "--commitment", "finalized",
      "program", "deploy", "--program-id", paths.program, "--buffer", paths.buffer, "--max-len", String(binary.length),
      "--max-sign-attempts", "2", "--use-rpc", "--output", "json", paths.binary], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
    ({ signature } = JSON.parse(result));
    inspection = await inspectDeployment(connection, paths, binary, payer);
    assert(inspection.deployed, "Deployment is awaiting finality; rerun to inspect the same executable");
  }
  if (!signature) {
    const data = await connection.getAccountInfo(inspection.dataAddress, "finalized");
    const deploySlot = Number(data.data.readBigUInt64LE(4));
    const rows = await connection.getSignaturesForAddress(inspection.dataAddress, { limit: 25 }, "finalized");
    signature = rows.find((row) => !row.err && row.slot === deploySlot)?.signature;
  }
  assert(signature, "Deployment receipt is not indexed yet; rerun safely");
  console.log(`PASS deploy ${signature}`);
  return signature;
}
