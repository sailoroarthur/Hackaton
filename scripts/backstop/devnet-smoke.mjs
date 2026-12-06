import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  AccountLayout,
  createAssociatedTokenAccountIdempotentInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
  getMint,
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { marketState, minOutput, quoteSwap } from "../pm-amm/upstream-helpers.ts";
import {
  acceptOffer,
  BACKSTOP_PROGRAM_ID,
  exerciseOffer,
  fundOffer,
  offerAddresses,
} from "./instructions.mjs";
import { connectDevnet, readSigner, sendConfirmed } from "./rpc.mjs";
import { SMOKE_MIN_BALANCE_LAMPORTS } from "./deploy-budget.mjs";

const require = createRequire(import.meta.url);
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { CU, PmAmmClient, PROTOCOL_DAO } = require("@pm-amm/sdk");
const PREDICT_PROGRAM = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const TEST_USDC = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const PREDICT_FAUCET = "https://pm-amm-devnet.vercel.app/api/faucet";
const M = 1_000_000n;
const explorer = (signature) => `https://solscan.io/tx/${signature}?cluster=devnet`;
const format = (value) => JSON.stringify(value, (_, v) => typeof v === "bigint" ? v.toString() : v, 2);

const keysDir = process.env.BACKSTOP_KEYS_DIR;
if (!keysDir) throw new Error("Set BACKSTOP_KEYS_DIR to a directory of disposable devnet signers");
const [deployer, maker, holder, mover] = ["deployer", "maker", "holder", "mover"]
  .map((role) => readSigner(resolve(keysDir, `${role}.json`)));
assert.equal(new Set([deployer, maker, holder, mover].map((signer) => signer.publicKey.toBase58())).size, 4);
const connection = await connectDevnet();
const client = PmAmmClient.fromProvider(
  new AnchorProvider(connection, new Wallet(deployer), { commitment: "confirmed" }),
  PREDICT_PROGRAM,
  TEST_USDC,
);
const fixture = process.argv.includes("--yes-fixture");
const preflight = process.argv.includes("--faucet-only");
const evidence = {
  mode: fixture ? "DEVNET FIXTURE — controlled YES-like mint, replay price scenario" : "LIVE PREDICT — devnet test market",
  programId: BACKSTOP_PROGRAM_ID.toBase58(),
  roles: Object.fromEntries(Object.entries({ deployer, maker, holder, mover })
    .map(([role, signer]) => [role, signer.publicKey.toBase58()])),
  signatures: {},
};

const ata = (mint, signer) => getAssociatedTokenAddressSync(mint, signer.publicKey);
const addAta = (mint, signer) => createAssociatedTokenAccountIdempotentInstruction(
  deployer.publicKey, ata(mint, signer), signer.publicKey, mint,
);

async function tokenBalance(account) {
  const info = await connection.getAccountInfo(account);
  if (!info) return 0n;
  assert(info.owner.equals(TOKEN_PROGRAM_ID));
  return AccountLayout.decode(info.data).amount;
}

async function record(name, signature, verify = true) {
  if (verify) {
    const status = (await connection.getSignatureStatuses([signature], { searchTransactionHistory: true })).value[0];
    assert(status && !status.err && ["confirmed", "finalized"].includes(status.confirmationStatus), name);
  }
  evidence.signatures[name] = signature;
  console.log(`${name}: ${explorer(signature)}`);
  if (process.env.BACKSTOP_EVIDENCE) {
    writeFileSync(process.env.BACKSTOP_EVIDENCE, format(evidence) + "\n", { mode: 0o600 });
  }
}

const sponsorCollateral = ata(TEST_USDC, deployer);
const sol = await connection.getBalance(deployer.publicKey);
if (await tokenBalance(sponsorCollateral) < 250n * M) {
  const response = await fetch(PREDICT_FAUCET, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet: deployer.publicKey.toBase58() }),
    signal: AbortSignal.timeout(20_000),
  });
  const claim = await response.json();
  assert(response.ok && claim.ok && claim.signature, `Predict faucet HTTP ${response.status}: ${claim.error ?? "no signature"}`);
  await record("faucet", claim.signature);
  console.log(format({ faucetMUsdc: claim.amount, faucetSol: claim.sol, solSkipped: claim.solSkipped }));
}
if (preflight) {
  console.log(format({ deployer: deployer.publicKey.toBase58(), lamports: await connection.getBalance(deployer.publicKey), collateralRaw: await tokenBalance(sponsorCollateral) }));
  process.exit(0);
}
assert(await connection.getBalance(deployer.publicKey) >= SMOKE_MIN_BALANCE_LAMPORTS,
  `Fund ${deployer.publicKey} with devnet SOL (before faucet: ${sol} lamports)`);
assert((await connection.getAccountInfo(BACKSTOP_PROGRAM_ID))?.executable, "Deploy and verify Backstop first");
assert((await connection.getAccountInfo(PREDICT_PROGRAM))?.executable || fixture, "Predict devnet program missing");
assert.equal((await getMint(connection, TEST_USDC, "confirmed", TOKEN_PROGRAM_ID)).decimals, 6);

const prepare = [maker, holder, mover].map((signer) => SystemProgram.transfer({
  fromPubkey: deployer.publicKey,
  toPubkey: signer.publicKey,
  lamports: 8_000_000,
}));
for (const [signer, amount] of [[maker, 30n * M], [holder, 15n * M], [mover, 100n * M]]) {
  prepare.push(
    addAta(TEST_USDC, signer),
    createTransferCheckedInstruction(sponsorCollateral, TEST_USDC, ata(TEST_USDC, signer), deployer.publicKey, amount, 6),
  );
}
await record("fund-role-wallets", await sendConfirmed(connection, deployer, prepare));

let market;
let yesMint;
let before;
let marketEndsAt;
if (fixture) {
  const mint = Keypair.generate();
  yesMint = mint.publicKey;
  await record("fixture-mint", await sendConfirmed(connection, deployer, [
    SystemProgram.createAccount({
      fromPubkey: deployer.publicKey,
      newAccountPubkey: yesMint,
      space: MINT_SIZE,
      lamports: await connection.getMinimumBalanceForRentExemption(MINT_SIZE),
      programId: TOKEN_PROGRAM_ID,
    }),
    createInitializeMint2Instruction(yesMint, 6, deployer.publicKey, null),
    addAta(yesMint, holder),
    createMintToInstruction(yesMint, ata(yesMint, holder), deployer.publicKey, 10n * M),
  ], [mint]));
  before = 6 * Number(M);
  evidence.entryCost = 6n * M;
} else {
  if (process.env.BACKSTOP_MARKET) {
    market = new PublicKey(process.env.BACKSTOP_MARKET);
  } else {
    const made = await client.send.createMarket({
      name: `Backstop devnet test ${new Date().toISOString().slice(0, 16)}`,
      durationSecs: 3 * 86_400,
      initialPriceBps: 5_000,
      depositUsdc: 50,
    });
    market = new PublicKey(made.marketPda);
    evidence.market = market.toBase58();
    await record("create-market", made.signature);
  }
  evidence.market = market.toBase58();
  const yes = client.yesMint(market);
  const no = client.noMint(market);
  yesMint = yes;
  marketEndsAt = (await readMarket()).endTs.toNumber();
  await record("prepare-outcome-accounts", await sendConfirmed(connection, deployer, [
    addAta(yes, holder), addAta(no, holder), addAta(yes, maker), addAta(yes, mover), addAta(no, mover),
  ]));
  const beforeBuy = await tokenBalance(ata(yes, holder));
  const collateralBeforeBuy = await tokenBalance(ata(TEST_USDC, holder));
  await swap("buy-yes", holder, "usdcToYes", 5_000_000);
  const actualPurchased = await tokenBalance(ata(yes, holder)) - beforeBuy;
  evidence.entryCost = collateralBeforeBuy - await tokenBalance(ata(TEST_USDC, holder));
  assert(actualPurchased > 0n, "No YES tokens acquired");
  evidence.lot = actualPurchased;
  before = quoteSwap(await readMarket(), "yesToUsdc", Number(actualPurchased)).out;
}

async function readMarket() {
  const state = await client.fetchMarket(market);
  assert(state && state.collateralMint.equals(TEST_USDC), "Market missing or collateral mismatch");
  const { expired, resolved } = marketState(state);
  assert(!expired && !resolved, "The market must still be tradable");
  return state;
}

async function swap(name, signer, direction, amountIn) {
  const state = await readMarket();
  const quote = quoteSwap(state, direction, amountIn);
  assert(quote.out > 0 && minOutput(quote) > 0, "Predict did not quote a positive trade");
  const instruction = await client.ix.swap({
    signer: signer.publicKey,
    market,
    direction,
    amountIn,
    minOutput: minOutput(quote),
    creatorAuthority: state.authority,
  });
  // Mirror send.swap's fee ATAs for the lower-level ix.swap path.
  const feeOwners = [PROTOCOL_DAO];
  if (!state.authority.equals(signer.publicKey)) feeOwners.push(state.authority);
  const feeAccounts = feeOwners.map((owner) => createAssociatedTokenAccountIdempotentInstruction(
    deployer.publicKey, getAssociatedTokenAddressSync(TEST_USDC, owner, true), owner, TEST_USDC,
  ));
  await record(name, await sendConfirmed(connection, deployer, [...feeAccounts, instruction], [signer], CU.HEAVY));
}

assert.equal((await getMint(connection, yesMint, "confirmed", TOKEN_PROGRAM_ID)).decimals, 6);
if (fixture) await record("prepare-maker-yes", await sendConfirmed(connection, deployer, [addAta(yesMint, maker)]));
evidence.yesMint = yesMint.toBase58();
evidence.collateralMint = TEST_USDC.toBase58();

const lot = evidence.lot ?? 10n * M;
const payout = BigInt(Math.floor(before * 0.8));
assert(payout > 0n && payout <= lot, "Invalid demo strike");
const premium = payout / 20n;
const nonce = randomBytes(8).readBigUInt64LE();
const now = await connection.getBlockTime(await connection.getSlot("confirmed"));
assert(Number.isSafeInteger(now), "Could not read confirmed chain time");
const exerciseUntil = Math.min(now + 240, (marketEndsAt ?? now + 500) - 1);
assert(exerciseUntil > now + 90, "The test market must stay open through the exercise window");
const accounts = {
  ...offerAddresses(maker.publicKey, nonce),
  maker: maker.publicKey,
  holder: holder.publicKey,
  yesMint,
  collateralMint: TEST_USDC,
  makerCollateral: ata(TEST_USDC, maker),
  holderCollateral: ata(TEST_USDC, holder),
  holderYes: ata(yesMint, holder),
  makerYes: ata(yesMint, maker),
};
const terms = { nonce, lot, payout, premium, acceptUntil: now + 90, exerciseUntil };
evidence.offer = accounts.offer.toBase58();
evidence.vault = accounts.vault.toBase58();
evidence.terms = terms;
await record("fund-offer", await sendConfirmed(connection, deployer, [fundOffer(accounts, terms)], [maker]));
assert.equal(await tokenBalance(accounts.vault), payout);
await record("accept", await sendConfirmed(connection, deployer, [acceptOffer(accounts)], [holder]));

let after;
if (fixture) {
  after = 1_500_000;
} else {
  await swap("mover-buys-no", mover, "usdcToNo", 65_000_000);
  after = quoteSwap(await readMarket(), "yesToUsdc", Number(lot)).out;
  assert(BigInt(after) < payout, "The staged trade did not push the same-lot quote below the floor");
}
evidence.marketQuote = { before, after, kind: fixture ? "REPLAY VALUES" : "real quotes from a controlled devnet move" };
evidence.payoff = {
  unprotectedPnl: BigInt(after) - evidence.entryCost,
  grossPayout: payout,
  netProtectedPnl: payout - premium - evidence.entryCost,
};

async function balances() {
  return {
    holderYes: await tokenBalance(accounts.holderYes),
    makerYes: await tokenBalance(accounts.makerYes),
    holderCollateral: await tokenBalance(accounts.holderCollateral),
    makerCollateral: await tokenBalance(accounts.makerCollateral),
    vault: await tokenBalance(accounts.vault),
  };
}

evidence.beforeExercise = await balances();
const exercise = await sendConfirmed(connection, deployer, [exerciseOffer(accounts)], [holder]);
await record("exercise", exercise);
evidence.afterExercise = await balances();

let tx;
for (const delayMs of [0, 500, 1_000, 2_000]) {
  await delay(delayMs);
  tx = await connection.getTransaction(exercise, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
  if (tx) break;
}
assert(tx?.meta && !tx.meta.err, "Exercise transaction metadata is missing");
const keys = tx.transaction.message.getAccountKeys();
function delta(pubkey) {
  const idx = keys.staticAccountKeys.findIndex((key) => key.equals(pubkey));
  assert(idx >= 0);
  const raw = (list) => BigInt(list?.find((x) => x.accountIndex === idx)?.uiTokenAmount.amount ?? "0");
  return raw(tx.meta.postTokenBalances) - raw(tx.meta.preTokenBalances);
}
evidence.exerciseDeltas = {
  holderYes: delta(accounts.holderYes),
  makerYes: delta(accounts.makerYes),
  holderCollateral: delta(accounts.holderCollateral),
  vault: delta(accounts.vault),
};
assert.deepEqual(evidence.exerciseDeltas, { holderYes: -lot, makerYes: lot, holderCollateral: payout, vault: -payout });
assert.equal(evidence.afterExercise.holderYes - evidence.beforeExercise.holderYes, -lot);
assert.equal(evidence.afterExercise.holderCollateral - evidence.beforeExercise.holderCollateral, payout);
if (process.env.BACKSTOP_EVIDENCE) writeFileSync(process.env.BACKSTOP_EVIDENCE, format(evidence) + "\n", { mode: 0o600 });
console.log(fixture ? "FALLBACK USED — devnet token settlement verified" : "PASS — real pm-AMM YES and both exercise legs confirmed");
console.log(format(evidence));
