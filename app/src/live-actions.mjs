import { CU, PROTOCOL_DAO } from "@pm-amm/sdk";
import {
  AccountLayout,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { ComputeBudgetProgram, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import {
  acceptOffer,
  BACKSTOP_PROGRAM_ID,
  decodeOffer,
  exerciseOffer,
} from "../../scripts/backstop/instructions.mjs";
import { minOutput, quoteSwap } from "../../scripts/pm-amm/upstream-helpers.ts";
import { confirmSignature } from "./burner/faucet.mjs";

function addresses(offer, holder) {
  return {
    offer: offer.pubkey,
    vault: offer.vault,
    yesMint: offer.yesMint,
    collateralMint: offer.collateralMint,
    maker: offer.maker,
    holder,
    holderYes: getAssociatedTokenAddressSync(offer.yesMint, holder),
    holderCollateral: getAssociatedTokenAddressSync(offer.collateralMint, holder),
    makerYes: getAssociatedTokenAddressSync(offer.yesMint, offer.maker),
    makerCollateral: getAssociatedTokenAddressSync(offer.collateralMint, offer.maker),
  };
}

async function send(wallet, extra, onSignature, computeUnits = 250_000) {
  const { connection, signTransaction, publicKey } = wallet;
  const lifetime = await connection.getLatestBlockhash("confirmed");
  const message = new TransactionMessage({
    payerKey: publicKey,
    recentBlockhash: lifetime.blockhash,
    instructions: [
      ComputeBudgetProgram.setComputeUnitLimit({ units: computeUnits }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1_000 }),
      ...extra,
    ],
  }).compileToV0Message();
  const unsigned = new VersionedTransaction(message);
  const simulation = await connection.simulateTransaction(unsigned, {
    sigVerify: false,
    commitment: "confirmed",
  });
  if (simulation.value.err) throw new Error(`Devnet preflight: ${JSON.stringify(simulation.value.err)}`);
  const signed = await signTransaction(unsigned);
  const signature = await connection.sendRawTransaction(signed.serialize(), {
    preflightCommitment: "confirmed",
    maxRetries: 2,
  });
  onSignature(signature);
  await confirmSignature(connection, signature, lifetime.lastValidBlockHeight);
  return signature;
}

async function currentOffer(connection, selection, holder, state) {
  const account = await connection.getAccountInfo(selection.pubkey, "confirmed");
  if (!account?.owner.equals(BACKSTOP_PROGRAM_ID)) throw new Error("The selected offer is unavailable.");
  const fresh = decodeOffer(account.data);
  if (fresh.state !== state || !fresh.maker.equals(selection.maker) ||
      fresh.lot !== selection.lot || fresh.payout !== selection.payout ||
      fresh.premium !== selection.premium ||
      !fresh.yesMint.equals(selection.yesMint) ||
      !fresh.collateralMint.equals(selection.collateralMint) ||
      fresh.exerciseUntil !== selection.exerciseUntil ||
      (state === "active" && !fresh.holder.equals(holder))) {
    throw new Error("The offer state changed. Check the receipt or pick another funded offer.");
  }
  const deadline = state === "open" ? fresh.acceptUntil : fresh.exerciseUntil;
  if (deadline <= BigInt(Math.floor(Date.now() / 1_000))) throw new Error("This offer has expired.");
  return fresh;
}

async function amount(connection, key) {
  const account = await connection.getAccountInfo(key, "confirmed");
  if (!account) return 0n;
  if (!account.owner.equals(TOKEN_PROGRAM_ID)) throw new Error("Unexpected token account owner.");
  return AccountLayout.decode(account.data).amount;
}

function positiveBuy(pool, amountIn, needed) {
  const result = quoteSwap(pool, "usdcToYes", amountIn);
  return minOutput(result) >= needed;
}

export function quotePurchase(pool, wanted) {
  const needed = Number(wanted);
  if (!Number.isSafeInteger(needed) || needed <= 0) throw new Error("Invalid YES purchase lot.");
  let upper = Math.max(needed, 1_000_000);
  if (!positiveBuy(pool, upper, needed)) {
    upper = Math.max(2 * needed, 2_000_000);
    if (!positiveBuy(pool, upper, needed)) throw new Error("This lot exceeds the bounded demo buy.");
  }
  let lower = 1;
  while (lower < upper) {
    const mid = Math.floor((lower + upper) / 2);
    if (positiveBuy(pool, mid, needed)) upper = mid;
    else lower = mid + 1;
  }
  return { amountIn: lower, minOut: minOutput(quoteSwap(pool, "usdcToYes", lower)) };
}

async function receiptDeltas(connection, signature, accounts) {
  let receipt;
  for (const delayMs of [0, 350, 750, 1500]) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    receipt = await connection.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    if (receipt) break;
  }
  if (!receipt || !receipt.meta || receipt.meta.err) throw new Error(`Receipt indexed separately. Check Solscan for ${signature}.`);
  const keys = receipt.transaction.message.getAccountKeys();
  const read = (list, index) => BigInt(list?.find((item) => item.accountIndex === index)?.uiTokenAmount.amount ?? "0");
  return Object.fromEntries(Object.entries(accounts).map(([name, address]) => {
    let index = -1;
    for (let i = 0; i < keys.length; i += 1) {
      if (keys.get(i).equals(address)) index = i;
    }
    if (index < 0) throw new Error("Receipt omitted an expected token account.");
    return [name, read(receipt.meta.postTokenBalances, index) - read(receipt.meta.preTokenBalances, index)];
  }));
}

export async function protect(wallet, inventory, selection, setReceipt, setEntry) {
  const holder = wallet.publicKey;
  const { connection, client } = wallet;
  const accounts = addresses(selection, holder);
  await currentOffer(connection, selection, holder, "open");
  const pool = await client.fetchMarket(inventory.market);
  if (!pool || pool.resolved || !pool.yesMint.equals(selection.yesMint)) throw new Error("The market is unavailable.");

  const before = await amount(connection, accounts.holderYes);
  if (before < selection.lot) {
    // A separate full-lot buy gives this run a defensible receipt-based cost.
    const quote = quotePurchase(pool, selection.lot);
    const feeOwners = [PROTOCOL_DAO, pool.authority];
    const yes = client.yesMint(inventory.market);
    const no = client.noMint(inventory.market);
    const ata = (mint, owner) => createAssociatedTokenAccountIdempotentInstruction(
      holder, getAssociatedTokenAddressSync(mint, owner, true), owner, mint,
    );
    const ix = await client.ix.swap({
      signer: holder,
      market: inventory.market,
      direction: "usdcToYes",
      amountIn: quote.amountIn,
      minOutput: quote.minOut,
      creatorAuthority: pool.authority,
    });
    const buy = await send(wallet, [ata(yes, holder), ata(no, holder),
      ...feeOwners.filter((owner, index) => feeOwners.findIndex((other) => other.equals(owner)) === index)
        .map((owner) => ata(selection.collateralMint, owner)), ix],
    (signature) => setReceipt("buy", signature), CU.HEAVY);
    const deltas = await receiptDeltas(connection, buy, {
      yes: accounts.holderYes,
      collateral: accounts.holderCollateral,
    });
    if (deltas.yes < selection.lot || deltas.collateral >= 0n) throw new Error("Buy receipt is inconsistent with the selected lot.");
    const basis = ((-deltas.collateral) * selection.lot + deltas.yes - 1n) / deltas.yes;
    setEntry({ raw: basis, kind: "Receipt-based cost allocated to this lot" });
  } else {
    const quote = quotePurchase(pool, selection.lot);
    setEntry({ raw: BigInt(quote.amountIn), kind: "Current replacement cost • existing YES balance" });
  }

  await currentOffer(connection, selection, holder, "open");
  const accept = await send(wallet, [acceptOffer(accounts)], (signature) => setReceipt("protect", signature));
  const active = await currentOffer(connection, selection, holder, "active");
  if (active.premium !== selection.premium) throw new Error("Accepted premium did not reconcile.");
  return accept;
}

export async function exercise(wallet, selection, setReceipt) {
  const { connection, publicKey } = wallet;
  await currentOffer(connection, selection, publicKey, "active");
  const accounts = addresses(selection, publicKey);
  const makerYesAccount = createAssociatedTokenAccountIdempotentInstruction(
    publicKey, accounts.makerYes, accounts.maker, accounts.yesMint,
  );
  const signature = await send(wallet, [makerYesAccount, exerciseOffer(accounts)],
    (tx) => setReceipt("exercise", tx));
  const deltas = await receiptDeltas(connection, signature, {
    holderYes: accounts.holderYes,
    makerYes: accounts.makerYes,
    holderCollateral: accounts.holderCollateral,
    vault: accounts.vault,
  });
  if (deltas.holderYes !== -selection.lot || deltas.makerYes !== selection.lot ||
      deltas.holderCollateral !== selection.payout || deltas.vault > -selection.payout) {
    throw new Error(`Exercise receipt did not reconcile. See Solscan for ${signature}.`);
  }
  return deltas;
}
