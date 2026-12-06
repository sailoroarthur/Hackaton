# Phase 4 · Submission assets

Draft copy for a completed prototype. Fill the evidence fields after checking the actual release. If a listed feature is missing, edit the matching sentence before submitting.

## Title and tagline

**Outcome Backstop**

**Lock in an exit price for a prediction position before the market thins out.**

## Full submission description

> A trader owns YES tokens in a thin prediction market. They still believe in the outcome, but the next time they want to sell, the bid could be gone. Outcome Backstop lets them buy the right to sell a fixed lot until a deadline. An independent market maker locks the full payout in a Solana vault before the trader accepts and pays the premium.
>
> In the demo, the trader buys actual Predict pm-AMM outcome tokens on devnet. The app shows the amount available from selling the lot today and the maker-funded exercise payout. If the trader exercises, one Solana transaction transfers the tokens to the maker and the reserved collateral to the trader. The right requires the exact lot and expires at the timestamp shown in the app.
>
> Solana makes those two legs composable. The position is an SPL token from an existing prediction market. The new Anchor program can transfer it and release collateral atomically with one wallet signature. Pricing and market resolution remain with Predict. The devnet market uses test collateral and a creator-resolved test event.
>
> New for this hackathon: the funded offer program, acceptance and exercise client, side-by-side exit comparison and labeled demo replay. We reused Predict's MIT-licensed pm-AMM, SDK and devnet infrastructure, SPL Token, Anchor and Solana client libraries. See the README for the exact dependency versions, deployment and transaction receipts.
>
> Demo: [verified deployed URL] · Code: [public repo] · Video: [public/unlisted URL] · Devnet exercise: [confirmed explorer URL]

## 90-second video

Use clean-browser capture in the candidate build. Record the trade and exercise on devnet as actual transactions. The release may use a previously recorded confirmed transaction if the RPC stalls during a second take. Use the actual UI values in the recording.

| Time | Shot | Voice |
|---|---|---|
| 0–5s | Split view of live sell quote and fixed payout. Highlight the actual values and devnet badge. | “The bid just dropped. This trader can still sell their tokens for the price they locked in earlier.” |
| 5–15s | Show the holder's actual YES wallet balance and Predict market. | “Outcome Backstop gives a trader who holds prediction tokens a fixed-price exit until a deadline.” |
| 15–28s | Show maker fund receipt and locked balance. Show acceptance and premium. | “The market maker funded the entire payout first. The trader paid this premium, and the offer is now exercisable until this time.” |
| 28–44s | Compare the current same-lot sell quote to exercise. Keep network, gross and premium values readable. | “These are two ways to sell the same lot. The market quote changed after a separate devnet trade. The vault still holds the agreed payout.” |
| 44–60s | Click Exercise. Capture pending confirmation and recorded actual success. | “I exercise the right. The trader sends the outcome tokens and receives the reserved collateral in one Solana transaction.” |
| 60–75s | Click explorer; point to successful status and both SPL balance deltas. | “Here are the two token transfers in the same confirmed devnet transaction.” |
| 75–85s | Return to receipt, then show the expiry and optional keep-upside view. | “The maker earns a premium and takes the tokens on exercise. The trader can hold them if continuing the position is worth more.” |
| 85–90s | End card with demo URL and repo. | “Try Outcome Backstop on Solana devnet.” |

## Final six-hour checklist

- **06:00** Freeze. Check the release commit, CI result, Pages artifact and served SHA. Verify the on-chain ID, cluster, mints, unexpired offers, and real fund/buy/accept/exercise signatures.
- **07:00** Open demo in incognito on desktop and mobile. Test an empty-wallet first run, replay, low balance or expired offer, and every explorer link.
- **08:00** Export the 90-second video. Publish as public/unlisted, watch it in an unauthenticated window, verify captions and actual receipts.
- **09:00** Confirm README, repo visibility, MIT and upstream credits, devnet disclosures and reproducible commands. Replace all placeholders in the event description. Invite actual teammates in the portal if any contributed as team members. Confirm only one submission for the team.
- **10:00** Submit via the [official competition page](https://hackathons.solana.com/hackathons/perps-and-prediction-markets), save the confirmation and reopen the saved entry. Include the repo, live demo, video and explorer when each is verified and accessible.
- **11:00** Run the link check one last time. Make copy or access fixes in the existing entry and confirm submission by noon Brasília. The portal remains editable until 18:00 Brasília.
