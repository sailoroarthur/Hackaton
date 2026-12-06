# Outcome Backstop · Submission kit

Submit to the **Perps and Prediction Markets main track** today, using the verified build and evidence available. The [submission page](https://hackathons.solana.com/hackathons/perps-and-prediction-markets/submit) requires sign-in. The official close is Tue 8 Dec at 18:00 Brasília, and the organizer accepts edits until close.

## Form copy

| Field | Value |
|---|---|
| Project name | Outcome Backstop |
| Tagline | Lock a price floor on YES. Keep the upside. |
| Track | Perps and Prediction Markets · Main track |
| Category, if shown | Prediction Markets |
| Repository | https://github.com/sailoroarthur/Hackaton |
| Live demo | Use the verified public Outcome Backstop URL when published. Leave blank if only the local executable demo is available. |
| Video | Paste the public or unlisted URL of the actual recording. |
| Team or social fields, if shown | Use the registered builder's actual profile and solo team. |

**Description to paste**

> A trader who owns YES tokens can still be right about the eventual outcome and take a large loss if they need to exit after a price drop. Outcome Backstop gives that trader a protective put on a fixed lot of YES. The maker reserves the entire payout in a Solana vault. The trader pays a premium for the right to sell at the fixed strike before expiry, and can keep the tokens and their upside while holding them.
>
> On exercise, an Anchor program atomically sends the YES lot to the maker and the reserved collateral to the trader. The same transaction either completes both transfers or rolls them back. The payoff comparison shows the unprotected loss, gross exercise payout, and net protected loss after premium on the same lot.
>
> New for the hackathon: the five-instruction Anchor put escrow, its lifecycle tests and transaction client, the pm-AMM premium model, and the devnet smoke runner. The project reuses MIT-licensed Predict pm-AMM from sparkfun-labs, including the on-chain curve and market, outcome mints, SDK, exact quote helpers, and devnet faucet. Any replay or locally controlled token fixture is identified in the evidence.

Add this sentence only when a verified receipt exists: “The linked Solana devnet exercise receipt shows both token transfers and the before-and-after balances.” Mention the live browser or funded maker inventory only if confirmed. Select the sponsor bounty only when the actual submission uses real pm-AMM as a core working path and includes the required evidence.

## 90-second voiceover and shot list

The default cut can be recorded with the README and local test evidence. If the devnet path passes, replace the local verification segment with its alternate audio and actual explorer receipts. Keep the on-screen labels `REPLAY • SAMPLE AMOUNTS`, `LOCAL TEST` or `DEVNET • TEST ASSETS` visible where they apply.

| Time | Shot | Say verbatim |
|---|---|---|
| 0–5s | Split screen on the same 100 YES after a price drop: **52 loss without put** and **35 gross payout with put**. | “Same YES lot. Same price drop. The floor changes the outcome.” |
| 5–20s | Highlight the entry cost 60, sale quote 8, premium 5, floor 35, net payout 30. | “This lot cost sixty. After the drop, selling it returns eight, for a loss of fifty-two. With the put, exercise returns thirty-five. Subtract the five premium and the protected loss is thirty, before network fees.” |
| 20–32s | Change the illustrative quote to 80. Highlight Hold YES and the expiry. | “If YES goes up instead, the holder can keep the position. The premium is the cost of keeping that choice through the exercise deadline.” |
| 32–49s | Trace Maker → Vault → Holder on the architecture diagram. Show funding and acceptance identifiers only if verified. | “Before acceptance, a separate maker posts the full payout. The trader pays the premium to lock the strike. The maker can recover unused funds after expiry.” |
| 49–68s | Show the passing local lifecycle test output and both asserted deltas. Or use the verified devnet exercise receipt and highlight the two SPL transfers. | Local: “This program test checks the exact balance changes. YES leaves the trader and collateral enters the trader’s account. It also checks that a failed collateral transfer rolls back the YES transfer.” Devnet alternate: “These are both legs in one confirmed devnet transaction. The holder sent the exact YES lot and received the fixed payout. The maker received the lot and the vault released the collateral.” |
| 68–82s | Show the premium breakdown in the source or live app, and the SparkFun Labs dependency credit. | “The premium reference uses market price, a trade-impact probe, strike distance, time and funding carry. Predict pm-AMM provides the underlying market and the SDK.” |
| 82–90s | End card with Outcome Backstop and the working repo or app URL. | “Outcome Backstop. Lock a price floor on YES. Keep the upside.” |

## Recording checklist

1. Set 1920×1080 and large browser or terminal text. Disable alerts and keep all keypair contents and private paths off-screen.
2. Film and label the sample opening. Hold each number long enough to read. Keep the four prices in the table internally consistent.
3. Capture fresh passing test output. If devnet ran, open the exercise explorer entry and show payer, mint, both transfer directions and before/after data. Keep the staged price move labeled.
4. Record the voiceover word for word. Choose the local or devnet alternative based on evidence. Trim to 90 seconds and add captions.
5. Upload public or unlisted. Open the finished watch page in an incognito window before pasting its link.

## Portal checklist

1. Sign in and register at the [official submission form](https://hackathons.solana.com/hackathons/perps-and-prediction-markets/submit).
2. Paste the project name, tagline and description. Use the main track and verified links. The public repo is sufficient for the organizer's minimum of one link.
3. Click **Submit** today, reopen the saved entry, and keep the confirmation. Add any later-verified links by Tue 8 Dec at 18:00 Brasília.
