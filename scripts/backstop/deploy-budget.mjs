import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Keypair, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";

const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const { PROTOCOL_DAO } = createRequire(import.meta.url)("@pm-amm/sdk");
export const COLLATERAL = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
export const PREDICT = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
export const releaseStages = ["market", "buy", "protect", "exercise"];
export const sol = (lamports) => `${Math.floor(lamports / 1e9)}.${String(lamports % 1e9).padStart(9, "0")}`;

export async function calculateDeployBudget(rpc, payer, binary, { local = false, buffer, deployed, maker } = {}) {
  const signer = Keypair.generate().publicKey;
  const bufferKey = Keypair.generate().publicKey;
  const recentBlockhash = (await rpc.getLatestBlockhash()).blockhash;
  const write = new TransactionInstruction({
    programId: LOADER,
    keys: [{ pubkey: bufferKey, isSigner: false, isWritable: true },
      { pubkey: payer, isSigner: true, isWritable: false }],
    data: Buffer.alloc(16),
  });
  const message = new Transaction({ feePayer: payer, recentBlockhash }).add(write);
  // Agave reserves one byte for shortvec growth. A zero-priority write has no CU-price instruction.
  const chunkSize = 1_232 - message.serialize({ requireAllSignatures: false }).length - 1;
  let writes = 0;
  const staged = buffer?.data.subarray(37) ?? Buffer.alloc(binary.length);
  for (let offset = 0; offset < binary.length; offset += chunkSize) {
    const chunk = binary.subarray(offset, offset + chunkSize);
    if (!chunk.equals(staged.subarray(offset, offset + chunkSize))) writes += 1;
  }
  const twoSignatures = new Transaction({ feePayer: payer, recentBlockhash }).add(new TransactionInstruction({
    programId: LOADER, keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
  })).compileMessage();
  const daoAta = getAssociatedTokenAddressSync(COLLATERAL, PROTOCOL_DAO, true);
  const [rent, oneFee, twoFee, dao, makerBalance] = await Promise.all([
    Promise.all([0, 36, binary.length + 45, 82, 145, 165, 186, 443, 607].map((size) =>
      rpc.getMinimumBalanceForRentExemption(size))),
    rpc.getFeeForMessage(message.compileMessage()), rpc.getFeeForMessage(twoSignatures),
    local ? null : rpc.getAccountInfo(daoAta, "confirmed"),
    maker ? rpc.getBalance(maker, "confirmed") : 0,
  ]);
  assert(oneFee.value !== null && twoFee.value !== null, "Unable to quote the network fee");
  const [system, program, programData, mint, lp, token, offer, market, metadata] = rent;
  // Predict initializes two metadata accounts. The upstream Metaplex program also charges
  // the 0.01 SOL CreateMetadataAccountV3 fee per mint, as accounted on the devnet market.
  const marketRent = local ? 2 * mint + token : market + 2 * mint + token + lp + 2 * metadata + 20_000_000;
  const stages = {
    market: marketRent + oneFee.value,
    buy: (local ? 1 : 2 + Number(!dao)) * token + oneFee.value,
    protect: (local ? 2 : 3) * token + Math.max(0, system + offer + token - makerBalance) + twoFee.value,
    exercise: local ? oneFee.value : twoFee.value,
  };
  // Exercise refunds its vault rent to the maker, which helps fund the two inventory vaults.
  const inventory = 2 * (offer + token + twoFee.value);
  const deploymentFees = writes * oneFee.value + (buffer ? 1 : 2) * twoFee.value;
  const deployment = deployed ? 0 : program + programData - (buffer?.lamports ?? 0) + deploymentFees;
  return { maxLength: binary.length, writes, programRentLamports: program + programData,
    deployment, stages, inventory, returnedVaultRent: token, systemAccountRent: system };
}
