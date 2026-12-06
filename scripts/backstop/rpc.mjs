import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { ComputeBudgetProgram, Connection, Keypair, Transaction } from "@solana/web3.js";

export const DEVNET_RPC = "https://api.devnet.solana.com";
const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";

export async function connectDevnet() {
  const connection = new Connection(process.env.BACKSTOP_DEVNET_RPC || DEVNET_RPC, "confirmed");
  if (await connection.getGenesisHash() !== DEVNET_GENESIS) {
    throw new Error("This command is restricted to Solana devnet");
  }
  return connection;
}

export function readSigner(path) {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, "utf8"))));
}

export async function sendConfirmed(connection, payer, instructions, additionalSigners = [], computeUnits = 250_000) {
  const lifetime = await connection.getLatestBlockhash();
  const transaction = new Transaction({
    feePayer: payer.publicKey,
    blockhash: lifetime.blockhash,
    lastValidBlockHeight: lifetime.lastValidBlockHeight,
  }).add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: computeUnits }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1_000 }),
    ...instructions,
  );
  const signers = [payer, ...additionalSigners];
  const preview = await connection.simulateTransaction(transaction, signers);
  if (preview.value.err) {
    throw new Error(`Simulation failed: ${JSON.stringify(preview.value.err)}\n${preview.value.logs?.join("\n")}`);
  }
  transaction.sign(...signers);
  const signature = await connection.sendRawTransaction(transaction.serialize(), { preflightCommitment: "confirmed" });
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const status = (await connection.getSignatureStatuses([signature])).value[0];
    if (status?.err) throw new Error(`Transaction ${signature} failed: ${JSON.stringify(status.err)}`);
    if (["confirmed", "finalized"].includes(status?.confirmationStatus)) return signature;
    if (attempt % 4 === 3 && await connection.getBlockHeight() > lifetime.lastValidBlockHeight) {
      throw new Error(`Blockhash expired before confirmation: ${signature}`);
    }
    await delay(1_250);
  }
  throw new Error(`Confirmation pending for ${signature}. Check its status before rebuilding.`);
}
