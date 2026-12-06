import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AccountLayout,
  createFreezeAccountInstruction,
  createInitializeAccount3Instruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  createTransferCheckedInstruction,
  MINT_SIZE,
  ACCOUNT_SIZE,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { FailedTransactionMetadata, LiteSVM } from "litesvm";
import {
  acceptOffer,
  BACKSTOP_PROGRAM_ID,
  cancelOffer,
  decodeOffer,
  exerciseOffer,
  fundOffer,
  offerAddresses,
  reclaimOffer,
} from "../../../scripts/backstop/instructions.mjs";

const INITIAL_TIME = 1_800_000_000n;
const MIL = 1_000_000n;
const BINARY = process.env.BACKSTOP_SO ?? "target/deploy/backstop.so";

function fixture() {
  const vm = new LiteSVM();
  vm.addProgramFromFile(BACKSTOP_PROGRAM_ID, BINARY);
  const maker = Keypair.generate();
  const holder = Keypair.generate();
  const outsider = Keypair.generate();
  for (const signer of [maker, holder, outsider]) {
    assert(!(vm.airdrop(signer.publicKey, 2_000_000_000n) instanceof FailedTransactionMetadata));
  }

  function run(instructions, payer = maker, others = []) {
    vm.expireBlockhash();
    const transaction = new Transaction({ feePayer: payer.publicKey, recentBlockhash: vm.latestBlockhash() })
      .add(...instructions);
    transaction.sign(payer, ...others);
    return vm.sendTransaction(transaction);
  }

  function ok(instruction, payer, others) {
    const result = run(Array.isArray(instruction) ? instruction : [instruction], payer, others);
    assert(!(result instanceof FailedTransactionMetadata), result.toString());
  }

  function reject(instruction, pattern, payer, others) {
    const result = run([instruction], payer, others);
    assert(result instanceof FailedTransactionMetadata, result.toString());
    assert.match(result.meta().logs().join("\n"), pattern);
  }

  function allocateMint(decimals) {
    const mint = Keypair.generate();
    ok([
      SystemProgram.createAccount({
        fromPubkey: maker.publicKey,
        newAccountPubkey: mint.publicKey,
        programId: TOKEN_PROGRAM_ID,
        space: MINT_SIZE,
        lamports: Number(vm.minimumBalanceForRentExemption(BigInt(MINT_SIZE))),
      }),
      createInitializeMint2Instruction(mint.publicKey, decimals, maker.publicKey, maker.publicKey),
    ], maker, [mint]);
    return mint.publicKey;
  }

  function allocateTokens(mint, owner, amount = 0n) {
    const token = Keypair.generate();
    const instructions = [
      SystemProgram.createAccount({
        fromPubkey: maker.publicKey,
        newAccountPubkey: token.publicKey,
        programId: TOKEN_PROGRAM_ID,
        space: ACCOUNT_SIZE,
        lamports: Number(vm.minimumBalanceForRentExemption(BigInt(ACCOUNT_SIZE))),
      }),
      createInitializeAccount3Instruction(token.publicKey, mint, owner.publicKey),
    ];
    if (amount > 0n) {
      instructions.push(createMintToInstruction(mint, token.publicKey, maker.publicKey, amount));
    }
    ok(instructions, maker, [token]);
    return token.publicKey;
  }

  const yesMint = allocateMint(6);
  const collateralMint = allocateMint(6);
  const wrongYesMint = allocateMint(5);
  const accounts = {
    maker: maker.publicKey,
    holder: holder.publicKey,
    ...offerAddresses(maker.publicKey, 42n),
    yesMint,
    collateralMint,
    makerYes: allocateTokens(yesMint, maker),
    makerCollateral: allocateTokens(collateralMint, maker, 200n * MIL),
    holderYes: allocateTokens(yesMint, holder, 100n * MIL),
    holderCollateral: allocateTokens(collateralMint, holder, 10n * MIL),
    outsiderYes: allocateTokens(yesMint, outsider, 100n * MIL),
  };

  const terms = {
    nonce: 42n,
    lot: 100n * MIL,
    payout: 35n * MIL,
    premium: 5n * MIL,
    acceptUntil: INITIAL_TIME + 30n,
    exerciseUntil: INITIAL_TIME + 90n,
  };

  function at(unixTimestamp) {
    const clock = vm.getClock();
    clock.unixTimestamp = unixTimestamp;
    vm.setClock(clock);
  }

  function balance(address) {
    const account = vm.getAccount(address);
    return account ? AccountLayout.decode(account.data).amount : 0n;
  }

  at(INITIAL_TIME);
  return { vm, maker, holder, outsider, accounts, terms, ok, reject, at, balance, wrongYesMint };
}

test("fund, accept, and exercise atomically deliver the exact collateral and YES; return dust and reject repeat exercise", () => {
  const { vm, maker, holder, accounts, terms, ok, reject, balance } = fixture();
  ok(fundOffer(accounts, terms));
  assert.equal(balance(accounts.vault), terms.payout);
  assert.equal(balance(accounts.makerCollateral), 165n * MIL);
  ok(acceptOffer(accounts), holder);
  assert.equal(balance(accounts.holderCollateral), 5n * MIL);
  assert.equal(balance(accounts.makerCollateral), 170n * MIL);
  ok(createTransferCheckedInstruction(accounts.makerCollateral, accounts.collateralMint, accounts.vault, maker.publicKey, 7n, 6));
  ok(exerciseOffer(accounts), holder);
  assert.equal(balance(accounts.holderYes), 0n);
  assert.equal(balance(accounts.makerYes), terms.lot);
  assert.equal(balance(accounts.holderCollateral), 40n * MIL);
  assert.equal(balance(accounts.makerCollateral), 170n * MIL);
  assert.equal(vm.getAccount(accounts.vault), null);
  assert.equal(decodeOffer(vm.getAccount(accounts.offer).data).state, "exercised");
  reject(exerciseOffer(accounts), /AccountNotInitialized|WrongState/, holder);
  reject(fundOffer(accounts, terms), /already in use|already initialized/i);
});

test("fund rejects bad amounts, expiry, decimals, alias mints, vault substitution, and insufficient collateral", () => {
  const { accounts, terms, ok, reject, wrongYesMint } = fixture();
  for (const bad of [{ lot: 0n }, { payout: terms.lot + 1n }, { premium: terms.payout }]) {
    reject(fundOffer(accounts, { ...terms, ...bad }), /InvalidAmounts/);
  }
  assert.throws(() => fundOffer(accounts, { ...terms, lot: 2n ** 64n }), RangeError);
  reject(fundOffer(accounts, { ...terms, payout: 201n * MIL, lot: 201n * MIL }), /insufficient funds|0x1/);
  reject(fundOffer(accounts, { ...terms, acceptUntil: INITIAL_TIME }), /InvalidExpiry/);
  reject(fundOffer(accounts, { ...terms, exerciseUntil: terms.acceptUntil }), /InvalidExpiry/);
  reject(fundOffer({ ...accounts, yesMint: wrongYesMint }, terms), /InvalidMints/);
  reject(fundOffer({ ...accounts, yesMint: accounts.collateralMint }, terms), /InvalidMints/);
  reject(fundOffer({ ...accounts, vault: Keypair.generate().publicKey }, terms), /ConstraintSeeds/);
  ok(fundOffer(accounts, terms));
});

test("accept rejects wrong token accounts, too small a lot, expiry and a second acceptance", () => {
  const { maker, holder, accounts, terms, ok, reject, at } = fixture();
  ok(fundOffer(accounts, terms));
  reject(acceptOffer({
    ...accounts,
    holder: maker.publicKey,
    holderYes: accounts.makerYes,
    holderCollateral: accounts.makerCollateral,
  }), /SameParty/, maker);
  reject(acceptOffer({ ...accounts, holderYes: accounts.holderCollateral }), /ConstraintTokenMint/, holder);
  reject(acceptOffer({ ...accounts, holderYes: accounts.outsiderYes }), /ConstraintTokenOwner/, holder);
  ok(createTransferCheckedInstruction(accounts.holderYes, accounts.yesMint, accounts.makerYes, holder.publicKey, 1n, 6), holder);
  reject(acceptOffer(accounts), /InsufficientYes/, holder);
  at(terms.acceptUntil);
  reject(acceptOffer(accounts), /OfferExpired/, holder);
  at(INITIAL_TIME);
  ok(createTransferCheckedInstruction(accounts.makerYes, accounts.yesMint, accounts.holderYes, accounts.maker, 1n, 6));
  ok(acceptOffer(accounts), holder);
  reject(acceptOffer(accounts), /WrongState/, holder);
});

test("exercise binds the holder and the terms, enforces exact expiry, and rolls back YES if collateral transfer fails", () => {
  const { maker, holder, outsider, accounts, terms, ok, reject, at, balance } = fixture();
  ok(fundOffer(accounts, terms));
  ok(acceptOffer(accounts), holder);
  reject(exerciseOffer({ ...accounts, holder: outsider.publicKey }), /ConstraintHasOne/, outsider);
  reject(exerciseOffer({ ...accounts, yesMint: accounts.collateralMint }), /ConstraintHasOne/, holder);
  at(terms.exerciseUntil);
  reject(exerciseOffer(accounts), /OfferExpired/, holder);
  at(INITIAL_TIME);
  ok(createTransferCheckedInstruction(accounts.holderYes, accounts.yesMint, accounts.outsiderYes, holder.publicKey, 1n, 6), holder);
  reject(exerciseOffer(accounts), /InsufficientYes/, holder);
  ok(createTransferCheckedInstruction(accounts.outsiderYes, accounts.yesMint, accounts.holderYes, outsider.publicKey, 1n, 6), outsider);
  ok(createFreezeAccountInstruction(accounts.holderCollateral, accounts.collateralMint, maker.publicKey));
  reject(exerciseOffer(accounts), /frozen|0x11/i, holder);
  assert.equal(balance(accounts.holderYes), terms.lot);
  assert.equal(balance(accounts.makerYes), 0n);
  assert.equal(balance(accounts.vault), terms.payout);
});

test("maker-only cancellation returns collateral before acceptance and active offers cannot be canceled", () => {
  const first = fixture();
  first.ok(fundOffer(first.accounts, first.terms));
  first.reject(cancelOffer({ ...first.accounts, maker: first.outsider.publicKey }), /ConstraintSeeds|ConstraintHasOne/, first.outsider);
  first.ok(cancelOffer(first.accounts));
  assert.equal(first.balance(first.accounts.makerCollateral), 200n * MIL);
  assert.equal(decodeOffer(first.vm.getAccount(first.accounts.offer).data).state, "canceled");
  first.reject(cancelOffer(first.accounts), /AccountNotInitialized|WrongState/);

  const second = fixture();
  second.ok(fundOffer(second.accounts, second.terms));
  second.ok(acceptOffer(second.accounts), second.holder);
  second.reject(cancelOffer(second.accounts), /WrongState/);
});

test("reclaim waits for the applicable deadline for open and active offers and cannot execute twice", () => {
  for (const accepted of [false, true]) {
    const { vm, holder, accounts, terms, ok, reject, at, balance } = fixture();
    ok(fundOffer(accounts, terms));
    if (accepted) ok(acceptOffer(accounts), holder);
    const deadline = accepted ? terms.exerciseUntil : terms.acceptUntil;
    at(deadline - 1n);
    reject(reclaimOffer(accounts), /TooEarly/);
    at(deadline);
    ok(reclaimOffer(accounts));
    assert.equal(balance(accounts.makerCollateral), (accepted ? 205n : 200n) * MIL);
    assert.equal(decodeOffer(vm.getAccount(accounts.offer).data).state, "reclaimed");
    reject(reclaimOffer(accounts), /AccountNotInitialized|WrongState/);
  }
});


test("accept and exercise fail closed if the vault is underfunded in an injected test state", () => {
  const { vm, holder, accounts, terms, ok, reject, balance } = fixture();
  ok(fundOffer(accounts, terms));
  const vault = vm.getAccount(accounts.vault);
  const full = Buffer.from(vault.data);
  const short = Buffer.from(full);
  short.writeBigUInt64LE(terms.payout - 1n, 64);
  vm.setAccount(accounts.vault, { ...vault, data: short });
  reject(acceptOffer(accounts), /Underfunded/, holder);
  vm.setAccount(accounts.vault, { ...vault, data: full });
  ok(acceptOffer(accounts), holder);
  vm.setAccount(accounts.vault, { ...vault, data: short });
  reject(exerciseOffer(accounts), /Underfunded/, holder);
  assert.equal(balance(accounts.holderYes), terms.lot);
});
