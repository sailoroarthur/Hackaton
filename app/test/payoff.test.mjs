import assert from "node:assert/strict";
import { test } from "node:test";
import { compareExitProceeds } from "../src/payoff.ts";

test("compares proceeds for the same lot and accounts for the premium separately", () => {
  assert.deepEqual(compareExitProceeds(8_000_000n, 35_000_000n, 5_000_000n), {
    marketProceeds: 8_000_000n,
    exerciseProceeds: 35_000_000n,
    netFloorAfterPremium: 30_000_000n,
    exerciseAdvantage: 27_000_000n,
  });
});

test("keeps the premium out of the post-acceptance exit decision", () => {
  assert.equal(compareExitProceeds(35n, 35n, 5n).exerciseAdvantage, 0n);
  assert.equal(compareExitProceeds(50n, 35n, 5n).exerciseAdvantage, -15n);
});

test("rejects invalid amounts", () => {
  for (const amounts of [[-1n, 35n, 5n], [1n, 0n, 0n], [1n, 35n, -1n], [1n, 35n, 35n]]) {
    assert.throws(() => compareExitProceeds(...amounts), RangeError);
  }
});
