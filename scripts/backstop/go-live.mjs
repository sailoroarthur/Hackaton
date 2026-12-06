import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { relative, resolve, dirname, sep } from "node:path";
import { Connection } from "@solana/web3.js";
import { calculateDeployBudget, COLLATERAL, releaseStages, sol } from "./deploy-budget.mjs";
import { deployProgram, deploymentPaths, inspectDeployment, readBinary } from "./deploy-program.mjs";
import { predictClient, smoke } from "./compact-smoke.mjs";
import { preflightGit, publishRelease, renderRelease, runChecks } from "./publish-release.mjs";
import { atomicWrite, createJournal, journalSender, lock, stringify } from "./release-state.mjs";
import { offerCount, seedInventory } from "./release-inventory.mjs";
import { connectDevnet, readSigner } from "./rpc.mjs";
import { BACKSTOP_PROGRAM_ID } from "./instructions.mjs";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";

const local = process.argv.includes("--local");
const mode = process.argv.includes("--check") ? "check" : process.argv.includes("--deploy") ? "deploy" :
  process.argv.includes("--smoke") ? "smoke" : "release";
const keyDir = resolve(process.env.BACKSTOP_KEYS_DIR ?? "/tmp/backstop-devnet-keys");
const keyRel = relative(process.cwd(), keyDir);
assert(keyRel.startsWith(`..${sep}`), "Key directory must be outside the working tree");
const cli = process.env.BACKSTOP_SOLANA_BIN ?? (existsSync("/tmp/backstop-agave44/solana-release/bin/solana")
  ? "/tmp/backstop-agave44/solana-release/bin/solana" : "solana");
const paths = deploymentPaths(keyDir);
const payer = readSigner(paths.payer);
const maker = readSigner(resolve(keyDir, "maker.json"));
const binary = readBinary(paths.binary);
const localUrl = process.env.BACKSTOP_LOCAL_RPC;
if (local) assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(localUrl ?? ""), "Local proof requires a loopback validator");
const connection = local ? new Connection(localUrl, "confirmed") : await connectDevnet();
const genesis = await connection.getGenesisHash();
if (local) assert.notEqual(genesis, "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG");
const stateDir = resolve(keyDir, local ? `local-${genesis}` : "release-devnet");
mkdirSync(stateDir, { recursive: true, mode: 0o700 });
const unlock = lock(resolve(stateDir, "run.lock"));
try {
  const journal = createJournal(resolve(stateDir, "journal.json"), { genesis, payer: payer.publicKey.toBase58(),
    maker: maker.publicKey.toBase58(), binary: createHash("sha256").update(binary).digest("hex") });
  for (const transaction of Object.values(journal.state.transactions).filter(transaction => !transaction.confirmed)) {
    const [status] = (await connection.getSignatureStatuses([transaction.signature], { searchTransactionHistory: true })).value;
    if (status?.confirmationStatus === "finalized" && !status.err) transaction.confirmed = true;
  }
  const inspection = await inspectDeployment(connection, paths, binary, payer.publicKey);
  const budget = await calculateDeployBudget(connection, payer.publicKey, binary, { ...inspection, maker: maker.publicKey, local });
  const finalized = name => journal.state.transactions[name]?.confirmed;
  const funded = Object.entries(journal.state.transactions).filter(([name, transaction]) => name.startsWith("inventory-") && transaction.confirmed).length;
  const smokeRent = releaseStages.reduce((sum, name) => sum + (finalized(name) ? 0 : budget.stages[name]), 0);
  const makerLamports = await connection.getBalance(maker.publicKey, "confirmed");
  const protectedAlready = finalized("protect");
  const makerExtra = Math.max(0, makerLamports - budget.systemAccountRent);
  const credit = (!protectedAlready || !finalized("exercise") ? budget.returnedVaultRent : 0) + (protectedAlready ? makerExtra : 0);
  const inventory = mode === "smoke" || journal.state.evidence.inventory ? 0 :
    Math.max(0, budget.inventory * (offerCount - funded) / offerCount - credit);
  const minimum = budget.deployment + smokeRent + inventory;
  const balance = await connection.getBalance(payer.publicKey, "finalized");
  if (balance < minimum) {
    console.error(`BLOCKED · send ${sol(minimum - balance)} ${local ? "local test" : "devnet"} SOL to ${payer.publicKey}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS balance ${sol(balance)} SOL · required ${sol(minimum)} SOL`);
    if (mode !== "check") {
      if (mode === "release") preflightGit(local);
      if (!local && !journal.state.evidence.smoke) {
        const ata = getAssociatedTokenAddressSync(COLLATERAL, payer.publicKey);
        const required = finalized("market") ? 100_000_000n : 150_000_000n;
        const balance = async () => await connection.getAccountInfo(ata)
          ? BigInt((await connection.getTokenAccountBalance(ata)).value.amount) : 0n;
        if (await balance() < required) {
          const response = await fetch("https://pm-amm-devnet.vercel.app/api/faucet", {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ wallet: payer.publicKey.toBase58() }), signal: AbortSignal.timeout(15_000),
          });
          const claim = await response.json().catch(() => null);
          assert(response.ok && claim?.signature, `Predict mUSDC faucet HTTP ${response.status}: ${claim?.error ?? "no receipt"}`);
          journal.state.evidence.faucet = claim.signature;
          journal.save();
          assert(await balance() >= required, `Predict faucet receipt ${claim.signature} is awaiting indexing; rerun safely`);
        }
      }
      const evidence = journal.state.evidence;
      if (!evidence.deployment) {
        if (mode === "smoke") assert(inspection.deployed, "Deploy the Backstop program before smoke");
        evidence.deployment = await deployProgram(connection, paths, binary, payer.publicKey, inspection, cli);
        journal.save();
      }
      if (mode === "smoke" || mode === "release") {
        const context = { connection, payer, maker, local, journal, client: local ? null : predictClient(connection),
          send: journalSender(connection, journal, payer) };
        const proof = await smoke(context);
        const evidencePath = resolve(process.env.BACKSTOP_EVIDENCE ?? resolve(stateDir, "smoke.json"));
        mkdirSync(dirname(evidencePath), { recursive: true });
        atomicWrite(evidencePath, stringify({ programId: BACKSTOP_PROGRAM_ID.toBase58(), deployment: evidence.deployment,
          faucet: evidence.faucet, ...proof }), 0o600);
        console.log(`PASS smoke ${proof.mode} · ${Object.keys(proof.signatures).length} transactions`);
        if (mode === "release") {
          if (local && process.env.BACKSTOP_LOCAL_PAUSE_AFTER_SMOKE === "1") {
            throw new Error("LOCAL TEST INTERRUPTION after finalized smoke");
          }
          const offers = await seedInventory(context, proof);
          renderRelease({ deployment: evidence.deployment, faucet: evidence.faucet, smoke: proof, inventory: offers, local });
          runChecks(cli);
          await publishRelease(local);
        }
      }
    }
  }
} finally { unlock(); }
