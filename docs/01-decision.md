# Phase 1 · Choose one wedge

Fifteen candidates. The first filter is ownership of a specific workflow. Scores here are product judgments.

| # | Candidate | Decision |
|---|---|---|
| 1 · A | Event-hedged SOL perps | Kill. FOMC/ETF outcomes carry basis and timing risk, and a submitted perp order can fill after the hedge. An external payout also cannot move the venue's liquidation price. |
| 2 · B | Event-implied leverage caps | Kill. Market depth, manipulation sensitivity and risk ownership require a venue partner and calibration. A dashboard or keeper cannot enforce an external venue's limits. |
| 3 · C | Borrow against outcome SPL tokens | Kill. The $1-to-$0 cliff creates severe liquidation and oracle risk, with little time to prove a viable lending market. |
| 4 · D | Resolution-risk rule audit plus Blink | Kill. Several existing tools compare venue rules. A quantified haircut requires calibration, and a venue can add a rules panel. |
| 5 · E | Prediction-versus-perp basis executor | Kill. A simplified volatility model is not an arbitrage proof. Settlement source, timing, venue fills and fees can break the trade. |
| 6 | **Outcome Backstop** | Advance. A YES holder buys a pre-funded protective put before an event or resolution and keeps the position’s upside. |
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

**Build Outcome Backstop.** A trader with a profitable thesis can still face a sharp mark-to-market loss before a scheduled event or market resolution. pm-AMM provides a curve price for an open, tradable market, and the proceeds for a full lot can fall sharply. Outcome Backstop gives the trader the right to sell a fixed lot of YES at the funded strike until expiry. The trader pays a premium and keeps the tokens and their upside until exercise. A maker bot derives premiums from the live pool, locks the entire payout, and reclaims unused collateral after expiry. The exact YES lot and collateral change hands atomically. Distribution starts with prediction-market front ends and wallet integrations. Maker premium revenue and any later fee share remain hypotheses.

## Pre-mortem

| Likely loss | Mitigation built into the sprint |
|---|---|
| The audience mistakes the put for a market order | Open with the same YES lot after a price drop. Show the unprotected loss, the funded exercise payout, and the protected loss after premium. Then show the upside case and the exercise deadline. |
| Program or market integration slips | Put a real devnet buy, funding, acceptance and exercise ahead of the browser and bot. Record the four signatures before enabling either layer. |
| The price model looks arbitrary | Expose spot, strike distance, time, and the four premium components. Use a pinned, unit-tested demo quote rule and label it as a heuristic. Show actual vault and premium amounts. |
| The judge needs a wallet or finds zero supply | Use the official devnet burner hook behind one “Try live demo” tap. Fund and replenish bounded offers with a separate maker signer. Keep a no-signing replay when RPC or faucet access fails. |
| The demo blurs devnet and mainnet evidence | Label the staged devnet price move and segregate its receipts. Record one mainnet proof only after both live sides work on devnet. Its own cluster label and explorer links identify a builder-controlled exercise. |
