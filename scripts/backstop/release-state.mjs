import assert from "node:assert/strict";
import { readFileSync, renameSync, writeFileSync, openSync, closeSync, unlinkSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { ComputeBudgetProgram, Transaction } from "@solana/web3.js";
import bs58 from "bs58";

export const stringify = (data) => JSON.stringify(data, (_, value) => typeof value === "bigint" ? value.toString() : value, 2) + "\n";
export const explorer = (signature) => `https://solscan.io/tx/${signature}?cluster=devnet`;

export function readJson(path, fallback) {
  try { return JSON.parse(readFileSync(path, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; return fallback; }
}

export function atomicWrite(path, data, mode = 0o644) {
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, data, { mode });
  renameSync(temporary, path);
}

export function lock(path) {
  let fd;
  try { fd = openSync(path, "wx", 0o600); }
  catch (error) {
    if (error.code !== "EEXIST") throw error;
    const pid = Number(readFileSync(path, "utf8"));
    assert(Number.isSafeInteger(pid) && pid > 0, `Release lock ${path} is incomplete; verify the runner stopped before removing it.`);
    try { process.kill(pid, 0); }
    catch (reason) {
      if (reason.code !== "ESRCH") throw reason;
      unlinkSync(path);
      return lock(path);
    }
    throw new Error(`Release already running in process ${pid}`);
  }
  writeFileSync(fd, String(process.pid));
  closeSync(fd);
  return () => unlinkSync(path);
}

export function createJournal(path, identity) {
  const state = readJson(path, { identity, transactions: {}, evidence: {} });
  assert.deepEqual(state.identity, identity, "Saved release belongs to a different chain, payer or executable");
  return { state, save: () => atomicWrite(path, stringify(state), 0o600) };
}

export function journalSender(connection, journal, payer) {
  return async (name, build) => {
    let pending = journal.state.transactions[name];
    if (pending?.confirmed) return pending.signature;
    if (pending) {
      const status = (await connection.getSignatureStatuses([pending.signature], { searchTransactionHistory: true })).value[0];
      if (status?.err) {
        if (status.confirmationStatus !== "finalized") throw new Error(`${name} failed before finality: ${pending.signature}`);
        pending = null;
      } else if (status?.confirmationStatus === "finalized") {
        pending.confirmed = true;
        journal.save();
        return pending.signature;
      } else if (!status && await connection.getBlockHeight("finalized") > pending.lastValidBlockHeight) {
        pending = null;
      }
    }
    if (!pending) {
      const { instructions, signers = [], units = 250_000 } = await build();
      const lifetime = await connection.getLatestBlockhash("confirmed");
      const tx = new Transaction({ feePayer: payer.publicKey, blockhash: lifetime.blockhash,
        lastValidBlockHeight: lifetime.lastValidBlockHeight })
        .add(ComputeBudgetProgram.setComputeUnitLimit({ units }), ...instructions);
      tx.sign(payer, ...signers);
      const preview = await connection.simulateTransaction(tx);
      assert(!preview.value.err, `${name} simulation: ${JSON.stringify(preview.value.err)}\n${preview.value.logs?.join("\n")}`);
      pending = { signature: bs58.encode(tx.signature), raw: tx.serialize().toString("base64"),
        lastValidBlockHeight: lifetime.lastValidBlockHeight };
      journal.state.transactions[name] = pending;
      journal.save();
    }
    const raw = Buffer.from(pending.raw, "base64");
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const status = (await connection.getSignatureStatuses([pending.signature], { searchTransactionHistory: true })).value[0];
      assert(!status?.err, `${name} ${pending.signature}: ${JSON.stringify(status?.err)}`);
      if (status?.confirmationStatus === "finalized") {
        pending.confirmed = true;
        journal.save();
        console.log(`PASS ${name} ${pending.signature}`);
        return pending.signature;
      }
      if (!status && attempt % 8 === 0) {
        assert(await connection.getBlockHeight("finalized") <= pending.lastValidBlockHeight,
          `${name} expired; rerun to rebuild safely`);
        // A send can time out after being accepted. Always reconcile this same signature.
        try {
          await connection.sendRawTransaction(raw, { preflightCommitment: "confirmed", maxRetries: 2 });
        } catch (error) {
          console.warn(`${name} submission response: ${error.message}`);
        }
      }
      await delay(750);
    }
    throw new Error(`${name} confirmation pending for ${pending.signature}; rerun to resume`);
  };
}
