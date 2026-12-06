import assert from "node:assert/strict";
import test from "node:test";
import { confirmSignature, readFaucet } from "../src/burner/faucet.mjs";
import { compareExitProceeds } from "../src/payoff.ts";
import { REPLAY_DROP, REPLAY_ENTRY, REPLAY_OFFERS } from "../src/replay.mjs";

const endpoint = "https://pm-amm-devnet.vercel.app/api/faucet";
const wallet = "disposable-test-wallet";

test("a rate-limited burner receives retry guidance and can continue in replay", async () => {
  const result = await readFaucet(async (url, options) => {
    assert.equal(url, endpoint);
    assert.deepEqual(JSON.parse(options.body), { wallet, role: "player" });
    return new Response(JSON.stringify({ error: "limited" }), {
      status: 429,
      headers: { "Retry-After": "90" },
    });
  }, endpoint, wallet);
  assert.equal(result.funded, false);
  assert.equal(result.retryAfterSecs, 90);
  assert.match(result.reason, /rate limited.*replay/i);
});

test("a network outage or faucet receipt missing its signature does not fund a burner", async () => {
  const unavailable = await readFaucet(async () => { throw new Error("network error"); }, endpoint, wallet);
  assert.deepEqual(unavailable, {
    funded: false,
    reason: "The devnet faucet could not be reached. Replay is available.",
  });
  const unsigned = await readFaucet(async () => Response.json({ amount: 1000 }), endpoint, wallet);
  assert.equal(unsigned.funded, false);
  assert.match(unsigned.reason, /no transaction/);
});

test("receipt polling separates confirmed, failed and expired transactions", async () => {
  const getStatus = (status) => async () => ({ value: [status] });
  await confirmSignature({ getSignatureStatuses: getStatus({ confirmationStatus: "confirmed" }) }, "confirmed");
  await assert.rejects(confirmSignature({ getSignatureStatuses: getStatus({ err: { InstructionError: [0, 1] } }) }, "failed"), /Transaction failed/);
  const expired = { getSignatureStatuses: getStatus(null), getBlockHeight: async () => 11 };
  await assert.rejects(confirmSignature(expired, "expired", 10), /blockhash expired/);
});

test("default replay preserves the verified local terms and its sample P&L comparison", () => {
  const offer = REPLAY_OFFERS[0];
  const quote = compareExitProceeds(REPLAY_DROP, offer.payout, offer.premium);
  assert.equal(offer.lot, 100_000_000n);
  assert.equal(offer.components.reduce((total, part) => total + part, 0n), offer.premium);
  assert.equal(quote.marketProceeds - REPLAY_ENTRY, -52_000_000n);
  assert.equal(quote.exerciseProceeds, 35_000_000n);
  assert.equal(quote.netFloorAfterPremium - REPLAY_ENTRY, -30_000_000n);
});
