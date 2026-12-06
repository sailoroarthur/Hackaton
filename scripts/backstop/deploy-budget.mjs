import assert from "node:assert/strict";
import { ComputeBudgetProgram, Keypair, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";

const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
export const OFFER_COUNT = 6;
export const PRIORITY_PRICE = 1_000;
export const SMOKE_MIN_BALANCE_LAMPORTS = 120_000_000;

export async function calculateDeployBudget(rpc, payer, length, binary) {
  const maxLength = Math.ceil(length * 115 / 100);
  const signer = Keypair.generate().publicKey;
  const buffer = Keypair.generate().publicKey;
  const recentBlockhash = (await rpc.getLatestBlockhash()).blockhash;
  const budgetInstructions = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: PRIORITY_PRICE }),
  ];
  const write = new TransactionInstruction({
    programId: LOADER,
    keys: [
      { pubkey: buffer, isSigner: false, isWritable: true },
      { pubkey: payer, isSigner: true, isWritable: false },
    ],
    // Agave serializes the write variant, offset and vector length before the bytes.
    data: Buffer.alloc(16),
  });
  const transaction = new Transaction({ feePayer: payer, recentBlockhash }).add(write, ...budgetInstructions);
  // Agave v2.3.13 reserves one byte for shortvec growth.
  const chunkSize = 1_232 - transaction.serialize({ requireAllSignatures: false }).length - 1;
  let writes = 0;
  for (let offset = 0; offset < binary.length; offset += chunkSize) {
    if (binary.subarray(offset, offset + chunkSize).some((byte) => byte)) writes += 1;
  }

  async function fee(requiredSigners, units) {
    const message = new Transaction({ feePayer: payer, recentBlockhash }).add(
      ComputeBudgetProgram.setComputeUnitLimit({ units }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: PRIORITY_PRICE }),
      new TransactionInstruction({
        programId: LOADER,
        keys: requiredSigners === 2 ? [{ pubkey: signer, isSigner: true, isWritable: false }] : [],
      }),
    ).compileMessage();
    const { value } = await rpc.getFeeForMessage(message, "confirmed");
    assert(value !== null, "Devnet could not quote the transaction fee");
    return value;
  }

  const [programRent, programDataRent, offerRent, tokenRent, singleMaxFee, doubleMaxFee, makerFee] = await Promise.all([
    rpc.getMinimumBalanceForRentExemption(36),
    rpc.getMinimumBalanceForRentExemption(maxLength + 45),
    rpc.getMinimumBalanceForRentExemption(186),
    rpc.getMinimumBalanceForRentExemption(165),
    fee(1, 1_400_000),
    fee(2, 1_400_000),
    fee(2, 250_000),
  ]);
  // Loader-v3 drains the staging buffer back to the payer before allocating ProgramData.
  const inventoryRent = OFFER_COUNT * (offerRent + tokenRent) + 2 * tokenRent;
  const deploymentFees = writes * singleMaxFee + 2 * doubleMaxFee;
  // Keep enough SOL after deploy for the existing smoke check and six maker offers.
  const smokeAndInventory = SMOKE_MIN_BALANCE_LAMPORTS + inventoryRent + OFFER_COUNT * makerFee;
  return {
    maxLength,
    writes,
    programRentLamports: programRent + programDataRent,
    inventoryRentLamports: inventoryRent,
    deploymentFeeBudgetLamports: deploymentFees,
    smokeAndInventoryReserveLamports: smokeAndInventory,
    budgetLamports: programRent + programDataRent + deploymentFees + smokeAndInventory,
  };
}
