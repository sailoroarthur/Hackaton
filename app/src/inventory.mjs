import { Buffer } from "buffer/index.js";
import { PmAmmClient } from "@pm-amm/sdk";
import { AccountLayout, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { Connection, PublicKey } from "@solana/web3.js";
import {
  BACKSTOP_PROGRAM_ID,
  decodeOffer,
  FUND_OFFER_DISCRIMINATOR,
  offerAddresses,
} from "../../scripts/backstop/instructions.mjs";
import { DEVNET } from "./burner/burner.ts";

const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const MEMO_PROGRAM = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

function readOnly() {
  const connection = new Connection(DEVNET.rpc, {
    commitment: "confirmed",
    disableRetryOnRateLimit: true,
  });
  const client = PmAmmClient.readOnly(connection, DEVNET.programId, DEVNET.usdcMint);
  return { connection, client };
}

export async function getLiveInventory() {
  const { connection, client } = readOnly();
  const response = await fetch(new URL("live-config.json", document.baseURI), {
    cache: "no-store",
    signal: AbortSignal.timeout(7_000),
  });
  if (!response.ok) return null;

  const config = await response.json();
  if (config?.cluster !== "devnet" || config.programId !== BACKSTOP_PROGRAM_ID.toBase58() ||
      typeof config.maker !== "string" || typeof config.market !== "string" ||
      !Array.isArray(config.offers) || config.offers.length !== 2 || new Set(config.offers).size !== 2) return null;
  const maker = new PublicKey(config.maker);
  const market = new PublicKey(config.market);

  const [genesis, program, state] = await Promise.all([
    connection.getGenesisHash(),
    connection.getAccountInfo(BACKSTOP_PROGRAM_ID, "confirmed"),
    client.fetchMarket(market),
  ]);
  if (genesis !== DEVNET_GENESIS || !program?.executable || !state || state.resolved ||
      !state.collateralMint.equals(DEVNET.usdcMint)) return null;
  const now = Math.floor(Date.now() / 1_000);
  if (state.endTs.toNumber() <= now) return null;
  const yesMint = client.yesMint(market);
  const addresses = config.offers.map((id) => new PublicKey(id));
  const entries = await connection.getMultipleAccountsInfo(addresses, "confirmed");
  const candidates = [];
  for (const [index, account] of entries.entries()) {
    if (!account?.owner.equals(BACKSTOP_PROGRAM_ID)) continue;
    const pubkey = addresses[index];
    let terms;
    try {
      terms = decodeOffer(account.data);
    } catch {
      continue;
    }
    const { offer, vault } = offerAddresses(terms.maker, terms.nonce);
    if (terms.state !== "open" || !terms.collateralMint.equals(DEVNET.usdcMint) ||
        !terms.yesMint.equals(yesMint) || !terms.maker.equals(maker) ||
        !pubkey.equals(offer) || terms.acceptUntil <= BigInt(now) ||
        terms.exerciseUntil <= terms.acceptUntil ||
        terms.exerciseUntil >= BigInt(state.endTs.toNumber())) continue;
    candidates.push({ ...terms, id: pubkey.toBase58(), pubkey, vault });
  }

  const checked = candidates.slice(0, 24);
  const vaults = checked.length
    ? await connection.getMultipleAccountsInfo(checked.map((offer) => offer.vault), "confirmed") : [];
  const offers = checked.filter((offer, index) => {
    const account = vaults[index];
    if (!account?.owner.equals(TOKEN_PROGRAM_ID) || account.data.length < AccountLayout.span) return false;
    const token = AccountLayout.decode(account.data);
    return token.owner.equals(offer.pubkey) && token.mint.equals(DEVNET.usdcMint) &&
      token.amount >= offer.payout;
  });
  offers.sort((a, b) => (a.payout < b.payout ? -1 : a.payout > b.payout ? 1 : a.id.localeCompare(b.id)));
  if (offers.length === 0) return null;
  const name = new TextDecoder().decode(Uint8Array.from(state.name)).replace(/\0+$/, "");
  return { connection, client, market, name: name || "Predict pm-AMM market", maker, offers };
}

export function reconcileMemo(data, offer, market) {
  if (data?.v !== 1 || data.offer !== offer.id || data.market !== market.toBase58() ||
      !Number.isFinite(data.spot) || data.spot < 0 || data.spot > 1 ||
      !Number.isSafeInteger(data.obs) || data.obs <= 0 ||
      !Number.isSafeInteger(data.price) || data.price < 0) return null;

  const rawParts = [data.intrinsic, data.time, data.impact, data.carry];
  if (rawParts.some((part) => typeof part !== "string" || !/^\d{1,20}$/.test(part))) return null;
  const components = rawParts.map(BigInt);
  if (components.reduce((total, part) => total + part, 0n) !== offer.premium) return null;
  return { components, spot: data.spot, sellProceedsRaw: BigInt(data.price), observedAtUnixSeconds: data.obs };
}

export function solscan(signature) {
  return `https://solscan.io/tx/${signature}?cluster=devnet`;
}

export async function getFundedBreakdown(inventory, offer) {
  const signatures = await inventory.connection.getSignaturesForAddress(offer.pubkey, { limit: 6 }, "confirmed");
  for (const entry of signatures) {
    if (entry.err || !entry.memo) continue;
    let data;
    try {
      data = JSON.parse(entry.memo.replace(/^\[\d+\]\s+/, ""));
    } catch {
      continue;
    }
    const breakdown = reconcileMemo(data, offer, inventory.market);
    if (!breakdown) continue;
    const tx = await inventory.connection.getTransaction(entry.signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    if (!tx?.meta || tx.meta.err) continue;
    const keys = tx.transaction.message.getAccountKeys();
    const instructions = tx.transaction.message.compiledInstructions;
    const matchesFunding = instructions.some((instruction) => {
      const signer = instruction.accountKeyIndexes[0];
      const pda = instruction.accountKeyIndexes[1];
      return keys.get(instruction.programIdIndex)?.equals(BACKSTOP_PROGRAM_ID) &&
        tx.transaction.message.isAccountSigner(signer) &&
        keys.get(signer)?.equals(offer.maker) &&
        keys.get(pda)?.equals(offer.pubkey) &&
        Buffer.from(instruction.data.subarray(0, 8)).equals(Buffer.from(FUND_OFFER_DISCRIMINATOR));
    });
    const hasMemo = instructions.some((instruction) => keys.get(instruction.programIdIndex)
      ?.toBase58() === MEMO_PROGRAM);
    if (matchesFunding && hasMemo) return { ...breakdown, signature: entry.signature };
  }
  return null;
}
