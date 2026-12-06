# Outcome Backstop · Submission kit

[Official submission form](https://hackathons.solana.com/hackathons/perps-and-prediction-markets/submit). Submit today. Edits close Tue 8 Dec at 18:00 Brasília.

<!-- backstop-release:start -->
The published app is in **REPLAY**. Use the REPLAY copy and script. The LIVE copy applies after the release command verifies deployment, exercise, and public Pages.
<!-- backstop-release:end -->

## Form copy · REPLAY

| Field | Value |
|---|---|
| Project name | Outcome Backstop |
| Tagline | Lock a price floor on YES. Keep the upside. |
| Track, if shown | Main track |
| Category, if shown | Prediction Markets |
| Repository | https://github.com/sailoroarthur/Hackaton |
| App / demo | https://sailoroarthur.github.io/Hackaton/ |
| Video | [PASTE PUBLIC OR UNLISTED VIDEO URL] |
| Team or social fields, if shown | Registered builder’s profile and solo team. |

### Description · REPLAY

> Outcome Backstop is a protective put on a fixed lot of YES prediction tokens. A maker reserves the full payout in a Solana vault. The trader pays a premium for the right to sell at a fixed strike before expiry and keeps the upside while holding YES. Exercise delivers the YES lot to the maker and collateral to the trader in one atomic transaction.
>
> Built during the hackathon: an Anchor escrow with fund, accept, exercise, reclaim and cancel; a maker refill and reclaim tool; a premium breakdown from confirmed, accrued pm-AMM state; and a browser demo comparing the same lot with and without the floor. The project reuses the MIT-licensed Predict pm-AMM program, SDK, quote helpers and devnet burner kit from sparkfun-labs.
>
> Limitations: the published demonstration is labeled REPLAY. Settlement and inventory were exercised locally, and the devnet premium quote was read-only. Replay numbers are illustrative. The public Backstop devnet round-trip is pending funding and verification.

## Form copy · LIVE

| Field | Value |
|---|---|
| Project name | Outcome Backstop |
| Tagline | Lock a price floor on YES. Keep the upside. |
| Track, if shown | Main track |
| Category, if shown | Prediction Markets |
| Repository | https://github.com/sailoroarthur/Hackaton |
| App / demo | https://sailoroarthur.github.io/Hackaton/ |
| Video | [PASTE PUBLIC OR UNLISTED VIDEO URL] |
| Team or social fields, if shown | Registered builder’s profile and solo team. |

### Description · LIVE

> Outcome Backstop is a protective put on a fixed lot of YES prediction tokens. A maker reserves the full payout in a Solana vault. The trader pays a premium for the right to sell at a fixed strike before expiry and keeps the upside while holding YES. Exercise delivers the YES lot to the maker and collateral to the trader in one atomic transaction.
>
> Built during the hackathon: an Anchor escrow with fund, accept, exercise, reclaim and cancel; a maker refill and reclaim tool; a premium breakdown from confirmed, accrued pm-AMM state; and a browser demo comparing the same lot with and without the floor. The project reuses the MIT-licensed Predict pm-AMM program, SDK, quote helpers and devnet burner kit from sparkfun-labs.
>
> Limitations: the app uses Solana devnet test assets in one Predict market with fixed lots and two initial funded offer slots. A fresh browser wallet depends on faucet availability, and the price-drop control is illustrative. The linked evidence includes the verified on-chain exercise and both token transfers. https://github.com/sailoroarthur/Hackaton/blob/main/docs/05-evidence.md

## 90-second video · REPLAY

| Time | Shot | Word-for-word voiceover |
|---|---|---|
| 0–5s | Show the same YES lot on both sides with REPLAY visible. | “Same YES lot, same price drop. Watch what a price floor changes.” |
| 5–20s | Start with the 100-YES replay offer. Highlight entry 60, quote 8, payout 35 and premium 5. | “This lot cost sixty. At a sale quote of eight, the loss is fifty-two. Exercising at thirty-five, after a five-unit premium, brings the protected loss down to thirty before network fees.” |
| 20–35s | Select the lot and strike, show expiry and pricing components. | “The trader buys a protective put. The strike and expiry are fixed, and the maker reserves the full payout up front. The trader can still hold YES and keep its upside.” |
| 35–50s | Click Protect → Simulate price drop → Exercise. Keep REPLAY visible. | “Here is the sequence in replay. I accept the floor, run the price-drop scenario, and exercise. These prices are illustrative.” |
| 50–70s | Open evidence and show local validator or LiteSVM balance deltas and atomic rollback. Briefly distinguish the devnet faucet receipt. | “The actual program tests transferred the entire YES lot to the maker and collateral to the holder. A failed collateral transfer rolled the trade back. The devnet explorer link shown here is a faucet receipt. Exercise was tested locally.” |
| 70–83s | Show confirmed devnet quote snapshot and MIT dependency credit. | “The pricing model reads the Predict pool state in devnet. The demo's market integration reuses SparkFun Labs’ open-source pm-AMM.” |
| 83–90s | Show end card and repo/app links. | “Outcome Backstop. Lock a price floor on YES. Keep the upside.” |

## 90-second video · LIVE

| Time | Shot | Word-for-word voiceover |
|---|---|---|
| 0–5s | Same live lot, price-drop scenario, loss and protected payout side by side. | “Same YES lot, same price drop. This trader already locked in a floor.” |
| 5–20s | Point to the two loss figures and gross payout. Show the scenario label. | “On the left is the loss at the lower sale quote. On the right is the payout funded by a maker and the protected loss after paying the premium. Both sides use the same position.” |
| 20–35s | Fresh browser, Try live demo, choose the lot, strike and expiry. | “I’m opening the devnet demo with a throwaway wallet. I choose a funded offer and see exactly what the premium costs.” |
| 35–52s | Show confirmed YES buy and Protect, then click Simulate price drop. | “The wallet buys actual YES tokens on Predict devnet. Protect pays the premium and activates the fixed strike. I simulate a lower market price to show the downside scenario.” |
| 52–69s | Click Exercise. Hold on the confirmed result and both exact deltas. | “I exercise before expiry. In one transaction, Solana sends my YES lot to the maker and releases the reserved collateral to my wallet.” |
| 69–83s | Open the verified Solscan exercise receipt and highlight both token transfers. | “Here is the confirmed devnet receipt. It shows both token transfers in the same transaction. The original position comes from SparkFun Labs’ open-source pm-AMM.” |
| 83–90s | Show end card and app link. | “Outcome Backstop. Lock a price floor on YES. Keep the upside.” |

## Recording and submission

1. Record at 1080p. Use large numbers, show mode and cluster badges, and keep keys and private paths off-screen.
2. Follow the matching timeline. Keep the first comparison within five seconds. For LIVE, use a verified exercise receipt and both actual balance deltas. For REPLAY, show local tests and label the sample prices.
3. Trim to 90 seconds, add captions, upload public or unlisted, and check the watch link in a signed-out window.
4. Sign in to the submission form, paste the fields and choose the matching copy. The public repo meets the one-link minimum. Add the video when uploaded.
5. Click Submit today. Reopen the entry and keep the confirmation. Update it before close if the devnet proof arrives.
