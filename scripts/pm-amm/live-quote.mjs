import { createRequire } from "node:module";
import { PublicKey } from "@solana/web3.js";
import { quoteConfirmedPool, readConfirmedPool } from "../../app/src/live-premium.mjs";
import { connectDevnet } from "../backstop/rpc.mjs";

const { PmAmmClient } = createRequire(import.meta.url)("@pm-amm/sdk");
const programId = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const collateralMint = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");

const [marketAddress, lot = "1000000", payout = "350000", expirySeconds = "3600"] =
  process.argv.slice(2);
if (!marketAddress || !/^\d+$/.test(expirySeconds)) {
  throw new Error("Usage: node scripts/pm-amm/live-quote.mjs MARKET [LOT_RAW PAYOUT_RAW EXPIRY_SECONDS]");
}

const connection = await connectDevnet();
const client = PmAmmClient.readOnly(connection, programId, collateralMint, { commitment: "confirmed" });
const pool = await readConfirmedPool(connection, client, new PublicKey(marketAddress));
const quote = quoteConfirmedPool(pool, {
  lotRaw: BigInt(lot),
  payoutRaw: BigInt(payout),
  exerciseUntilUnixSeconds: Math.floor(Date.now() / 1000) + Number(expirySeconds),
});

const snapshot = {
  mode: "DEVNET READ-ONLY · actual pool, indicative premium",
  commitment: "confirmed",
  programId: programId.toBase58(),
  marketId: pool.marketAccount.marketId.toString(),
  marketEndsAtUnixSeconds: pool.marketEndsAtUnixSeconds,
  lastAccrualUnixSeconds: pool.lastAccrualUnixSeconds,
  ...quote,
};
console.log(JSON.stringify(snapshot, (_, value) => typeof value === "bigint" ? value.toString() : value, 2));
