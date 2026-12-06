import assert from "node:assert/strict";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { PublicKey } from "@solana/web3.js";
import { quoteConfirmedPool, readConfirmedPool } from "../../app/src/live-premium.mjs";
import { BACKSTOP_PROGRAM_ID } from "../backstop/instructions.mjs";
import { connectDevnet, readSigner, sendConfirmed } from "../backstop/rpc.mjs";
import { inventorySlots, manageInventory } from "./inventory.mjs";

const require = createRequire(import.meta.url);
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");
const PREDICT_PROGRAM = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const TEST_COLLATERAL = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const config = JSON.parse(readFileSync(new URL("./inventory.json", import.meta.url), "utf8"));

const keyDirectory = process.env.BACKSTOP_KEYS_DIR;
assert(keyDirectory && process.env.BACKSTOP_MARKET, "Set BACKSTOP_KEYS_DIR and BACKSTOP_MARKET from the devnet smoke evidence");
const maker = readSigner(resolve(keyDirectory, "maker.json"));
const payer = process.env.BACKSTOP_MAKER_PAYER_KEYPAIR
  ? readSigner(resolve(process.env.BACKSTOP_MAKER_PAYER_KEYPAIR))
  : maker;
const market = new PublicKey(process.env.BACKSTOP_MARKET);
const connection = await connectDevnet();
assert((await connection.getAccountInfo(BACKSTOP_PROGRAM_ID, "confirmed"))?.executable, "Backstop is not deployed");
const client = PmAmmClient.fromProvider(
  new AnchorProvider(connection, new Wallet(maker), { commitment: "confirmed" }),
  PREDICT_PROGRAM,
  TEST_COLLATERAL,
);

const reclaimOnly = process.argv.includes("--reclaim-only");
const marketAccount = await client.fetchMarket(market);
assert(marketAccount?.collateralMint.equals(TEST_COLLATERAL), "Market does not use the Predict devnet test collateral");
const yesMint = client.yesMint(market);
assert(marketAccount.yesMint.equals(yesMint), "Unexpected market YES mint");
const makerYes = getAssociatedTokenAddressSync(yesMint, maker.publicKey);
const makerCollateral = getAssociatedTokenAddressSync(TEST_COLLATERAL, maker.publicKey);
assert(await connection.getAccountInfo(makerCollateral, "confirmed"), "Fund the maker collateral ATA first with devnet test funds");

const marketEnd = marketAccount.endTs.toNumber();
let pool;
const setup = {};
if (!reclaimOnly) {
  pool = await readConfirmedPool(connection, client, market);
  if (!await connection.getAccountInfo(makerYes, "confirmed")) {
    setup.makerYesAta = await sendConfirmed(connection, payer, [
      createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, makerYes, maker.publicKey, yesMint),
    ]);
  }
}

const report = await manageInventory({
  connection,
  signer: maker,
  payer,
  market,
  yesMint,
  collateralMint: TEST_COLLATERAL,
  makerCollateral,
  marketEnd,
  config,
  reclaimOnly,
  async quoteTerms({ lot, spotFactorBps, exerciseUntil, currentTime }) {
    if (!pool || currentTime - pool.observedAtUnixSeconds > 15) {
      pool = await readConfirmedPool(connection, client, market);
    }
    const quoteAt = Math.max(currentTime, pool.observedAtUnixSeconds);
    // Accruing liquidity rescales both reserves by the same factor, so the
    // marginal spot is unchanged by elapsed time in the same pool snapshot.
    const { marketState } = await import("../pm-amm/upstream-helpers.ts");
    const spot = marketState(pool.marketAccount, quoteAt).price;
    const payout = BigInt(Math.max(1, Math.floor(Number(lot) * spot * spotFactorBps / 10_000)));
    const quote = quoteConfirmedPool(pool, {
      lotRaw: lot,
      payoutRaw: payout,
      exerciseUntilUnixSeconds: exerciseUntil,
    }, quoteAt);
    return { ...quote, payout, sellQuoteRaw: Number(quote.sellProceedsRaw) };
  },
});

const manifest = { cluster: "devnet", programId: BACKSTOP_PROGRAM_ID.toBase58(),
  maker: maker.publicKey.toBase58(), market: market.toBase58(), offers: report.offers.map(({ offer }) => offer) };
const publishIndex = process.argv.indexOf("--publish");
if (publishIndex >= 0) {
  assert(process.argv[publishIndex + 1], "Specify a path after --publish");
  assert.equal(report.offers.length, inventorySlots(config).length, "Cannot publish incomplete inventory");
  const target = resolve(process.argv[publishIndex + 1]);
  const stage = `${target}.${process.pid}.tmp`;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(stage, JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
  renameSync(stage, target);
}

console.log(JSON.stringify({ mode: "DEVNET", ...manifest, setup, ...report }, null, 2));
