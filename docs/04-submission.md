# Phase 4 · Submission assets

Draft copy for the completed prototype. Replace bracketed evidence fields and include only features verified in the release.

## Title and tagline

**Outcome Backstop**

**Lock a price floor on your YES position. Keep the upside.**

## Full submission description

> A prediction trader holds YES ahead of a decisive event. The market still quotes a price, but it can reprice before the trader is ready to leave. Outcome Backstop offers a protective put on a fixed lot. Pay a premium once and lock in the right to sell that lot at a fixed strike until expiry. Hold the tokens when their upside is worth more. Exercise if the floor is more valuable.
>
> A maker bot derives the premium from live Predict pm-AMM reserves, strike distance, lot impact and time to expiry, then reserves the full collateral payout before acceptance. The UI explains the charge and compares the same position's unprotected loss with gross exercise proceeds and net protected P&L after premium. A trader can try the devnet flow in one tap with an automatically funded burner.
>
> On Solana, the existing YES position is a transferable SPL token. Backstop's Anchor program exchanges the lot for the maker's reserved collateral in one atomic exercise. The app uses test assets on devnet. [If recorded: The short video also shows one separately labeled mainnet settlement with native USDC and throwaway wallets.]
>
> New for this hackathon: the fully funded protective-put escrow and atomic exercise, the live-pool premium model and itemized display, the maker quote/fund/reclaim bot, and the same-lot payoff and receipt experience. The MIT-licensed open-source **sparkfun-labs/pm-amm** project provides the prediction market, creator resolution, curve and outcome mints, SDK/math and exact quote helpers, faucet and burner-wallet kit. The program also uses Anchor and the Solana SDKs.
>
> Devnet app [verified URL] · Code [public repo] · Video [verified link] · Exercise receipt [confirmed devnet URL] · [If recorded: mainnet clip receipt]

## 90-second video

Use the same lot, entry cost and timestamp for both sides of the opening comparison. The numbers below are sample amounts. Replace them with actual devnet values or visibly label the shot “Illustrative scenario”. Identify the controlled devnet price move and the builder-controlled role wallets.

| Time | Shot | Voice |
|---|---|---|
| 0–5s | Split screen on the same 100 YES after a price drop. Show **unprotected loss 52** beside **protected payout 35 gross**. Sample or devnet badge stays visible. | “Same YES position, same drop. With a price floor, this lot still pays thirty-five on exercise.” |
| 5–12s | Show entry 60, current quote 8, premium 5, gross floor 35 and net protected loss 30. | “An unprotected sale loses fifty-two. With the put, the net loss is thirty after the premium, before network fees.” |
| 12–20s | Move the scenario price above the strike and highlight “Keep YES”. Leave the term and premium visible. | “If YES rises instead, keep the position and its upside. The premium is the cost of that choice.” |
| 20–33s | Fresh-browser “Try live demo”; show the maker bot's premium components and funded offer. | “One tap opens the devnet demo. The maker prices the put from pool state, strike and time, and funds the entire payout first.” |
| 33–50s | Show devnet buy, accept and exercise with the correct wallet and pending/confirmed state. | “Buy YES, accept the protection, then exercise before expiry. Solana sends YES to the maker and collateral to the holder together.” |
| 50–65s | Open devnet explorer, highlight both token deltas. Flash a separate expired-offer reclaim receipt if verified. | “Both legs are confirmed in this transaction. The maker can recover unused collateral after the offer expires.” |
| 65–82s | Clearly labeled mainnet take showing real USDC, buy/fund/accept/exercise and linked exercise receipt. If the gate fails, use a clearly labeled devnet receipt recap. | Mainnet: “Here’s one small settlement using real USDC, run separately with throwaway wallets.” Fallback: “The devnet receipt records the exact YES and collateral amounts.” |
| 82–90s | Close on the devnet URL and repo. Credit sparkfun-labs/pm-amm on screen. | “Outcome Backstop. Lock a price floor on YES and keep the upside.” |

## Final six-hour checklist

- **06:00** Feature freeze. Check CI, served SHA, offer supply and confirmed fund, buy, accept, exercise and expiry reclaim receipts.
- **07:00** Incognito and mobile checks. Use a fresh burner, test faucet failure/replay, confirm premium terms and every explorer link.
- **08:00** Export and upload. Verify 90 seconds, first-20-second payoff, devnet/mainnet labels, captions and unauthenticated playback.
- **09:00** Confirm README, public repo, open-source attribution and truthful new-work summary. Remove unused evidence placeholders. Mainnet remains a video-only capture.
- **10:00** Submit the actual evidence links via the [official event page](https://hackathons.solana.com/hackathons/perps-and-prediction-markets). Save confirmation and reopen the entry.
- **11:00** Check every link and saved entry before noon Brasília. Portal edits close at 18:00 Brasília.
