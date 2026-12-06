# Phase 1 · Choose one wedge

Fifteen candidates. The first filter is ownership of a specific workflow. Scores here are product judgments.

| # | Candidate | Decision |
|---|---|---|
| 1 · A | Event-hedged SOL perps | Kill. FOMC/ETF outcomes carry basis and timing risk, and a submitted perp order can fill after the hedge. An external payout also cannot move the venue's liquidation price. |
| 2 · B | Event-implied leverage caps | Kill. Market depth, manipulation sensitivity and risk ownership require a venue partner and calibration. A dashboard or keeper cannot enforce an external venue's limits. |
| 3 · C | Borrow against outcome SPL tokens | Kill. The $1-to-$0 cliff creates severe liquidation and oracle risk, with little time to prove a viable lending market. |
| 4 · D | Resolution-risk rule audit plus Blink | Kill. Several existing tools compare venue rules. A quantified haircut requires calibration, and a venue can add a rules panel. |
| 5 · E | Prediction-versus-perp basis executor | Kill. A simplified volatility model is not an arbitrage proof. Settlement source, timing, venue fills and fees can break the trade. |
| 6 | **Outcome Backstop** | Advance. A thin-market trader buys a fixed-lot exit from an independent maker, funded on-chain before acceptance. |
| 7 | **ClaimSplit** | Advance. A private team puts an existing ticket into escrow and precommits an auditable split of any winning redemption. |
| 8 | **Event Grant** | Advance. A DAO sponsor escrows a milestone payment tied to the resolution state of an independently run market, with a bounded fallback refund. |
| 9 | OTC outcome-token RFQ | Kill. Atomic settlement for one immediate sale is an order-routing feature and external order flow is the hard part. |
| 10 | Sweep YES+NO into face value | Kill. Existing pair redemption is already a native primitive. |
| 11 | Wallet-wide winning-token sweep | Kill. The differentiator reduces to adding a claim-all button. |
| 12 | Solana LP loss budget with automatic withdrawal | Kill. External LP actions compound integration risk and don't prove a product in one demo. |
| 13 | Public perp order fill receipt | Kill. Wallets and explorers already display basic signatures, and a receipt-only product leaves execution unchanged. |
| 14 | Pyth-only automatic market resolver | Kill. The sponsor specifically suggests this adapter. Too easy to duplicate or add to the existing venue. |
| 15 | Mutual downside pool for ticket holders | Kill. Pooled underwriting, correlated losses and withdrawals create an unnecessary second protocol. Discrete maker-funded offers preserve the useful part. |

## Final scores

| Rank | Idea | Persona and pain | 30h | Solana | Novelty | 20s demo | Business / distribution | Total |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | **Outcome Backstop** | 5 | 4 | 5 | 4 | 5 | 4 | **27/30** |
| 2 | ClaimSplit | 4 | 5 | 5 | 3 | 5 | 4 | 26/30 |
| 3 | Event Grant | 4 | 4 | 5 | 4 | 4 | 4 | 25/30 |

**Build Outcome Backstop.** A limit order specifies a price. An accepted Backstop offer reserves a buyer's collateral and makes that price exercisable for a lot until a deadline, even if the venue's bid disappears. Binary outcome positions are fungible tokens. Solana gives the holder one transaction that transfers those exact tokens and releases the pre-funded test collateral. The analogous product is a physically settled put. The new product surface is offering, funding and exercising it on a third-party prediction position. Initial distribution would be an independent prediction market front end or wallet market-detail integration. Market makers earn the premium. A fee share on accepted quotes is a later revenue hypothesis.

## Pre-mortem

| Likely loss | Mitigation built into the sprint |
|---|---|
| Judges see a stop order or Melee Cashout LP | Open with the live market sale quote beside a fixed payout accepted earlier. Show the funded vault and expiry. Say explicitly what the option holder can exercise, whether or not a bid exists. |
| No working chain path by deadline | Resolve SDK shape and token ownership in the first two hours. Require devnet evidence of pm-AMM token acquisition, funded offer and settlement before extras. Keep verified signatures for video and a read-only transaction proof if public RPC stalls. |
| The economics look like free protection | Show reserve, premium, lot size and expiry before acceptance. Show the maker's worst-case payout less premium, plus the opportunity cost of the locked collateral. Treat maker demand and viable price as unvalidated. |
| Judges can't self-serve with an empty wallet | One devnet-only burner and faucet, pre-funded offers, a visible supply count and a no-signing replay. Ask three traders or builders to try the same flow, where contact is possible. Count unique external tester wallets separately from owner traces. |
| The program looks unsafe or theatrically staged | Fixed lot, legacy token only where verified, no price oracle in settlement, adversarial local tests, two-wallet receipts and exact token deltas. Label the test mints, creator resolution and deliberately moved demo market in the UI and video. |
