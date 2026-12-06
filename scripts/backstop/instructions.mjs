import { Buffer } from "buffer/index.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";

export const BACKSTOP_PROGRAM_ID = new PublicKey("768L37YQMxcxpUPLirPhkZC9xTGLuQEVrf2jop93uB7o");

function integer(value, signed = false) {
  const data = Buffer.alloc(8);
  if (signed) {
    data.writeBigInt64LE(BigInt(value));
  } else {
    data.writeBigUInt64LE(BigInt(value));
  }
  return data;
}

// Discriminators are pinned by the generated Anchor IDL test.
const DISCRIMINATORS = {
  accept: [65, 150, 70, 216, 133, 6, 107, 4],
  cancel: [232, 219, 223, 41, 219, 236, 220, 190],
  exercise: [144, 79, 103, 64, 241, 78, 80, 174],
  fund_offer: [128, 209, 213, 129, 94, 209, 230, 219],
  reclaim: [44, 177, 236, 249, 145, 109, 163, 186],
  Offer: [215, 88, 60, 71, 170, 162, 73, 229],
};

export const FUND_OFFER_DISCRIMINATOR = Object.freeze(DISCRIMINATORS.fund_offer);

export function offerAddresses(maker, nonce) {
  const [offer] = PublicKey.findProgramAddressSync(
    [Buffer.from("offer"), maker.toBuffer(), integer(nonce)],
    BACKSTOP_PROGRAM_ID,
  );
  const [vault] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), offer.toBuffer()],
    BACKSTOP_PROGRAM_ID,
  );
  return { offer, vault };
}

const read = (pubkey) => ({ pubkey, isSigner: false, isWritable: false });
const write = (pubkey) => ({ pubkey, isSigner: false, isWritable: true });
const signer = (pubkey, isWritable = false) => ({ pubkey, isSigner: true, isWritable });

function instruction(name, keys, args = []) {
  return new TransactionInstruction({
    programId: BACKSTOP_PROGRAM_ID,
    keys,
    data: Buffer.concat([Buffer.from(DISCRIMINATORS[name]), ...args]),
  });
}

export function fundOffer(accounts, terms) {
  return instruction("fund_offer", [
    signer(accounts.maker, true),
    write(accounts.offer),
    write(accounts.vault),
    read(accounts.yesMint),
    read(accounts.collateralMint),
    write(accounts.makerCollateral),
    read(TOKEN_PROGRAM_ID),
    read(SystemProgram.programId),
  ], [
    integer(terms.nonce),
    integer(terms.lot),
    integer(terms.payout),
    integer(terms.premium),
    integer(terms.acceptUntil, true),
    integer(terms.exerciseUntil, true),
  ]);
}

export function acceptOffer(accounts) {
  return instruction("accept", [
    signer(accounts.holder),
    write(accounts.offer),
    read(accounts.vault),
    read(accounts.maker),
    read(accounts.yesMint),
    read(accounts.collateralMint),
    read(accounts.holderYes),
    write(accounts.holderCollateral),
    write(accounts.makerCollateral),
    read(TOKEN_PROGRAM_ID),
  ]);
}

export function exerciseOffer(accounts) {
  return instruction("exercise", [
    signer(accounts.holder),
    write(accounts.offer),
    write(accounts.vault),
    write(accounts.maker),
    read(accounts.yesMint),
    read(accounts.collateralMint),
    write(accounts.holderYes),
    write(accounts.makerYes),
    write(accounts.holderCollateral),
    write(accounts.makerCollateral),
    read(TOKEN_PROGRAM_ID),
  ]);
}

function release(name, accounts) {
  return instruction(name, [
    signer(accounts.maker, true),
    write(accounts.offer),
    write(accounts.vault),
    read(accounts.collateralMint),
    write(accounts.makerCollateral),
    read(TOKEN_PROGRAM_ID),
  ]);
}

export const cancelOffer = (accounts) => release("cancel", accounts);
export const reclaimOffer = (accounts) => release("reclaim", accounts);

export function decodeOffer(rawData) {
  const data = Buffer.from(rawData);
  if (data.length < 186) throw new Error("Truncated offer account");
  if (!Buffer.from(DISCRIMINATORS.Offer).equals(data.subarray(0, 8))) {
    throw new Error("Unexpected offer discriminator");
  }
  return {
    maker: new PublicKey(data.subarray(8, 40)),
    holder: new PublicKey(data.subarray(40, 72)),
    yesMint: new PublicKey(data.subarray(72, 104)),
    collateralMint: new PublicKey(data.subarray(104, 136)),
    nonce: data.readBigUInt64LE(136),
    lot: data.readBigUInt64LE(144),
    payout: data.readBigUInt64LE(152),
    premium: data.readBigUInt64LE(160),
    acceptUntil: data.readBigInt64LE(168),
    exerciseUntil: data.readBigInt64LE(176),
    bump: data[184],
    state: ["open", "active", "exercised", "reclaimed", "canceled"][data[185]],
  };
}
