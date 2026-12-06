import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Keypair, SystemProgram } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import {
  acceptOffer,
  BACKSTOP_PROGRAM_ID,
  cancelOffer,
  exerciseOffer,
  fundOffer,
  offerAddresses,
  reclaimOffer,
} from "../../../scripts/backstop/instructions.mjs";

test("clients match the generated Anchor instruction order, discriminators and account privileges", () => {
  const idl = JSON.parse(readFileSync(new URL("../idl/backstop.json", import.meta.url), "utf8"));
  const maker = Keypair.generate().publicKey;
  const holder = Keypair.generate().publicKey;
  const freshKey = () => Keypair.generate().publicKey;
  const accounts = {
    ...offerAddresses(maker, 1n),
    maker,
    holder,
    yesMint: freshKey(),
    collateralMint: freshKey(),
    makerCollateral: freshKey(),
    holderCollateral: freshKey(),
    makerYes: freshKey(),
    holderYes: freshKey(),
    tokenProgram: TOKEN_PROGRAM_ID,
    systemProgram: SystemProgram.programId,
  };
  const terms = { nonce: 1n, lot: 100n, payout: 35n, premium: 5n, acceptUntil: 50n, exerciseUntil: 90n };
  const clients = {
    fund_offer: fundOffer(accounts, terms),
    accept: acceptOffer(accounts),
    exercise: exerciseOffer(accounts),
    cancel: cancelOffer(accounts),
    reclaim: reclaimOffer(accounts),
  };
  assert.equal(idl.address, BACKSTOP_PROGRAM_ID.toBase58());
  assert.equal(idl.instructions.length, Object.keys(clients).length);
  for (const spec of idl.instructions) {
    const client = clients[spec.name];
    assert.deepEqual([...client.data.subarray(0, 8)], spec.discriminator, spec.name);
    const expected = spec.accounts.map((meta) => {
      const name = meta.name.replace(/_(\w)/g, (_, letter) => letter.toUpperCase());
      return [accounts[name].toBase58(), Boolean(meta.signer), Boolean(meta.writable)];
    });
    const actual = client.keys.map((key) => [key.pubkey.toBase58(), key.isSigner, key.isWritable]);
    assert.deepEqual(actual, expected, spec.name);
  }
});
