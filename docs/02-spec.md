# Phase 2 · Outcome Backstop

**User.** A prediction trader holding 100 YES tokens in a thin market several hours before resolution. The trader wants time for their thesis to play out without relying on finding a bid later. A market maker can quote the trader a price for that right and earn a premium.

**Why now.** Predict exposes transferable outcome mints and a runnable devnet market. A separate program can hold collateral and settle a sale of those mints without asking the venue for a fill or replacing its market or resolver. The first integration targets one verified YES mint from one pm-AMM market.

**Core flow.** Buy a fixed lot of actual pm-AMM YES tokens → read a maker offer with its exact funded vault amount → accept and pay premium once → compare a real sell quote for that same lot to the contract payout → exercise before deadline → verify outcome-token and collateral deltas and view the Solana Explorer receipt. A purchased right stays live even if the venue's quote disappears. The maker posts the offer outside the trader flow. The app offers a link to the reference market as a buy fallback.

```mermaid
flowchart LR
    M[Maker wallet] -->|Deposit fixed payout| A[Anchor offer and PDA vault]
    U[Trader wallet] -->|Buy outcome tokens| P[Predict pm-AMM]
    P -->|Real outcome tokens| U
    UI[React app] -->|Read sell quote and offer| R[Solana RPC]
    R --> P
    R --> A
    UI -->|Show terms and request signature| U
    U -->|Accept then exercise| A
    A -->|Collateral to holder| U
    A -->|Outcome tokens to maker| M
    R -->|Confirmed signature and balance deltas| UI
```

**On-chain.** The new Anchor program has a fixed-lot funded offer and four operations. `fund_offer` creates the maker+nonce PDA and PDA-owned vault and transfers exactly `payout_raw` from the maker. `accept_offer` requires Open and chain time before `accept_until`, pins the buyer as holder and pays the premium once. `exercise` requires Active, the holder signature and chain time strictly before `exercise_until`; it transfers the full lot holder → maker and `payout_raw` vault → holder in one atomic transaction. `reclaim` lets the maker cancel while Open or reclaim a timed-out Active offer at or after expiry. Exercise and reclaim share the offer lock. A failed transfer rolls back the entire operation. Validate `0 < lot`, `0 < payout`, `0 ≤ premium < payout`, `now < accept_until < exercise_until`, distinct mints, all signer/PDA/authority/mint bindings, canonical vault and exact transfer quantities. Ensure donations of dust cannot block exercise or reclamation. Maker settlement ATA is created or verified when funding, and may be recreated idempotently if closed. Pin test collateral; bind the supported outcome mint against the configured pm-AMM market in the reference UI and setup script. The generic program trusts the participant's chosen outcome mint, and the demo UI only offers the verified one. Seed the market end after all demo offer expiries.

**Off-chain.** Vite/React screen, pm-AMM SDK and upstream exact quote helper, Solana RPC via `@solana/kit` for reads and receipt checks, wallet or devnet burner for signing. Legacy web3.js/Anchor adapter isolated for the pm-AMM SDK. Offer/clock/vault and transaction deltas come from the devnet ledger. The venue quote is indicative until the user signs a swap. Test examples use pm-AMM mUSDC. The optional Pyth SOL/USD context carries source time and confidence. Keeper and Blink upgrades are optional at the last cut.

**Payoff.** Example only: 100 YES acquired for 60 mUSDC, one 5 mUSDC premium, 35 mUSDC reserved. If the executable venue quote later falls to 8, the holder can receive 35 gross by exercising. Net floor after the premium is 30 before network fees, or a loss of 30 on the 60 entry cost. Gross exercise advantage over selling is 27 after the premium is already sunk. If the venue pays 50, selling beats 35; if the holder still holds a winning 100-token lot until redemption, settlement would pay 100 gross. Replay uses these sample amounts. Live demo uses actual quotes and deltas.

**MVP limits and risks.** One mint, full-lot offers, no perpetuals, lending, partial exercise, off-chain order matching, liquidity subsidies, automated exercise, pooled underwriting, production integration or mainnet funds. A holder must retain or reacquire the lot and land the exercise before expiry. The maker funds the entire payout and takes the token's downside. The fixture creator can resolve its own mock event. The small public test inventory may be consumed, and demo setup must restore it. No integration is claimed for forecast/Token-2022 transfer fees or hooks.

**What's new during this hackathon.** The funded offer state machine, atomic exercise and verification client, fixed-lot quote comparison and self-serve devnet flow are the proposed new work. Predict's market, pricing curve, SPL tokens, SDK, faucet and manual resolution are reused. Anchor and Solana SDKs are third-party components. Update this statement before submission to match the actual commit and receipts.
