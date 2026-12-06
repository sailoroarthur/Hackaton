import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { useBurnerWallet } from "./burner/useBurnerWallet.ts";
import { getFundedBreakdown, getLiveInventory, solscan } from "./inventory.mjs";
import { exercise as exerciseLive, protect as protectLive } from "./live-actions.mjs";
import { readLivePremium } from "./live-premium.mjs";
import { compareExitProceeds } from "./payoff.ts";
import {
  REPLAY_DROP,
  REPLAY_ENTRY,
  REPLAY_LOT,
  REPLAY_MARKET,
  REPLAY_OFFERS,
  REPLAY_UPSIDE,
  scaleReplay,
  usd,
} from "./replay.mjs";
import "./style.css";

const EVIDENCE = "https://github.com/sailoroarthur/Hackaton/blob/main/docs/05-evidence.md";
const SOURCE = "https://github.com/sailoroarthur/Hackaton";
const PM_AMM = "https://github.com/sparkfun-labs/pm-amm";
const RECEIPTS = [["faucet", "Faucet"], ["fund", "Maker funding"], ["buy", "Buy YES"],
  ["protect", "Protect"], ["exercise", "Exercise"]];
const CHARGES = ["Intrinsic value", "Time and strike distance", "Pool impact", "Collateral carry"];

const shortAmount = (raw) => (Number(raw) / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: 6 });
const netValue = (raw) => `${usd(raw, { signed: true })} mUSDC`;
const strike = (offer) => `${(Number(offer.payout) / Number(offer.lot)).toFixed(2)} mUSDC / YES`;
const expiry = (offer) => offer.hours
  ? `${offer.hours}h from replay start`
  : new Date(Number(offer.exerciseUntil) * 1_000).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

function BurnerWallet({ setWallet, showReplay, record }) {
  const { client, publicKey, connection, status, error, faucetReceipt, retryAfterSecs, signTransaction } =
    useBurnerWallet({ storageKey: "outcome-backstop-devnet-v1" });
  useEffect(() => {
    setWallet({ client, publicKey, connection, status, signTransaction });
  }, [client, publicKey, connection, status, signTransaction, setWallet]);
  useEffect(() => {
    if (faucetReceipt) record("faucet", faucetReceipt);
  }, [faucetReceipt, record]);

  if (status === "error") return (
    <div className="notice" role="alert">
      <p>{error}{retryAfterSecs ? ` Try again in ${Math.ceil(retryAfterSecs / 60)} min.` : ""}</p>
      <button type="button" className="text-button" onClick={showReplay}>Continue in replay</button>
    </div>
  );
  if (status !== "ready") return <output className="notice">Preparing a disposable devnet wallet…</output>;
  return (
    <output className="wallet">
      <span className="dot" />
      <span>Devnet burner ready</span>
      <span className="wallet-address">{publicKey.toBase58().slice(0, 5)}…{publicKey.toBase58().slice(-4)}</span>
    </output>
  );
}

function App() {
  const [inventory, setInventory] = useState(null);
  const [forcedReplay, setForcedReplay] = useState(false);
  const [started, setStarted] = useState(false);
  const [lot, setLot] = useState(REPLAY_LOT.toString());
  const [selection, setSelection] = useState("");
  const [locked, setLocked] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [receipts, setReceipts] = useState({});
  const [priceCase, setPriceCase] = useState("drop");
  const [didSimulate, setDidSimulate] = useState(false);
  const [stage, setStage] = useState("choose");
  const [error, setError] = useState("");
  const [entry, setEntry] = useState(null);
  const [funded, setFunded] = useState(null);
  const [price, setPrice] = useState(null);
  const [breakdownStatus, setBreakdownStatus] = useState("");
  const [lastExercise, setLastExercise] = useState(null);

  const isLive = Boolean(inventory) && !forcedReplay;
  const offers = isLive ? inventory.offers : REPLAY_OFFERS;
  const availableLots = [...new Set(offers.map((offer) => offer.lot.toString()))];
  const chosenLot = availableLots.includes(lot) ? lot : availableLots[0];
  const lotOffers = offers.filter((offer) => offer.lot.toString() === chosenLot);
  const offer = locked ?? lotOffers.find((item) => item.id === selection) ?? lotOffers[0];
  const busy = stage === "protecting" || stage === "exercising";
  const record = useCallback((name, signature) => setReceipts((current) =>
    current[name] === signature ? current : { ...current, [name]: signature }), []);

  useEffect(() => {
    if (!["choose", "exercised"].includes(stage) || locked) return;
    let canceled = false;
    const refresh = async () => {
      try {
        const result = await getLiveInventory();
        if (!canceled) setInventory(result);
      } catch {
        if (!canceled) setInventory(null);
      }
    };
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 20_000);
    return () => {
      canceled = true;
      clearInterval(timer);
    };
  }, [stage, locked]);

  useEffect(() => {
    setFunded(null);
    setPrice(null);
    setBreakdownStatus("");
    if (!isLive || !offer) return;
    let canceled = false;
    setBreakdownStatus("Checking the funded quote and current pool…");
    Promise.allSettled([
      getFundedBreakdown(inventory, offer),
      readLivePremium(inventory.connection, inventory.client, inventory.market, {
        lotRaw: offer.lot,
        payoutRaw: offer.payout,
        exerciseUntilUnixSeconds: Number(offer.exerciseUntil),
      }),
    ]).then(([memo, latest]) => {
      if (canceled) return;
      setFunded(memo.status === "fulfilled" ? memo.value : null);
      setPrice(latest.status === "fulfilled" ? latest.value : null);
      setBreakdownStatus(memo.status === "fulfilled" && memo.value
        ? "" : "Funding breakdown unavailable. The on-chain premium remains shown.");
    });
    return () => { canceled = true; };
  }, [isLive, inventory, offer]);

  function showReplay() {
    setForcedReplay(true);
    setStarted(true);
    setLocked(null);
    setStage("choose");
    setEntry(null);
    setError("");
    setReceipts({});
    setDidSimulate(false);
    setLastExercise(null);
  }

  function reset() {
    setLocked(null);
    setStage("choose");
    setEntry(null);
    setError("");
    setReceipts({});
    setPriceCase("drop");
    setDidSimulate(false);
    setLastExercise(null);
    setForcedReplay(false);
  }

  const estimatedEntry = isLive
    ? BigInt(Math.round(Number(offer.lot) * (price?.spot ?? funded?.spot ?? Number(offer.payout) / Number(offer.lot))))
    : scaleReplay(REPLAY_ENTRY, offer.lot);
  const basis = entry?.raw ?? estimatedEntry;
  const hypothesis = isLive
    ? priceCase === "up" ? (offer.lot * 8n / 10n) : offer.payout * 2n / 5n
    : scaleReplay(priceCase === "up" ? REPLAY_UPSIDE : REPLAY_DROP, offer.lot);
  const quoteProceeds = (isLive && !didSimulate && price?.sellProceedsRaw) ?? hypothesis;
  const shownQuote = typeof quoteProceeds === "bigint" ? quoteProceeds : hypothesis;
  const { marketProceeds, exerciseProceeds, netFloorAfterPremium } =
    compareExitProceeds(shownQuote, offer.payout, offer.premium);
  const unprotectedPnl = marketProceeds - basis;
  const protectedPnl = netFloorAfterPremium - basis;

  async function protect() {
    setError("");
    setStarted(true);
    if (!isLive) {
      setLocked(offer);
      setStage("protected");
      return;
    }
    if (wallet?.status !== "ready") return;
    setLocked(offer);
    setStage("protecting");
    try {
      await protectLive(wallet, inventory, offer, record, setEntry);
      setStage("protected");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStage("review");
    }
  }

  async function exerciseOffer() {
    setError("");
    if (!isLive) {
      setStage("exercised");
      return;
    }
    setStage("exercising");
    try {
      const deltas = await exerciseLive(wallet, offer, record);
      setLastExercise(deltas);
      setStage("exercised");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStage("review");
    }
  }

  const spot = isLive ? (funded?.spot ?? price?.spot) : 0.60;
  const strikeFraction = Number(offer.payout) / Number(offer.lot);
  const components = isLive ? funded?.components : offer.components;
  const location = !isLive || didSimulate || !price ? "Hypothetical price scenario" : "Confirmed pool quote";
  const receiptList = { ...receipts, ...(funded?.signature ? { fund: funded.signature } : {}) };
  const protectionActive = stage === "protected";
  const selectedStatus = stage === "exercised" ? "Exercised" : protectionActive ? "Protected" : "Choose protection";
  const canProtect = !busy && stage === "choose" && (!isLive || wallet?.status === "ready");

  return (
    <div className="shell">
      <header className="topbar">
        <a href={SOURCE} className="brand" aria-label="Outcome Backstop source code">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          Outcome Backstop
        </a>
        <span className={isLive ? "mode mode-live" : "mode"}><span className="dot" />{isLive ? "LIVE · SOLANA DEVNET" : "REPLAY - illustrative prices"}</span>
      </header>
      <main>
        <section className="hero" aria-labelledby="title">
          <div>
            <h1 id="title">Put a floor<br />under <em>YES.</em></h1>
            <p>Set a minimum exit price before the outcome. Pay a premium once and keep the upside while you hold.</p>
          </div>
          <div className="hero-actions">
            {!started && <button className="primary try" type="button" onClick={() => setStarted(true)}>
              {isLive ? "Try live demo" : "Try live demo (REPLAY)"} <span aria-hidden="true">↗</span>
            </button>}
            <p className="hero-mode">{isLive ? "Test assets only. No wallet extension required." :
              "Settlement was verified on a local validator. The separate Predict devnet quote was read-only."}</p>
            {!isLive && <a href={EVIDENCE}>View local test evidence <span aria-hidden="true">↗</span></a>}
          </div>
        </section>

        {started && isLive && <BurnerWallet setWallet={setWallet} showReplay={showReplay} record={record} />}
        <div className="workspace">
          <section className="panel setup" aria-label="Protection setup">
            <div className="panel-header">
              <h2>Set your floor</h2>
              <span className="status" aria-live="polite">{selectedStatus}</span>
            </div>
            <div className="fields">
              <label htmlFor="market">Market</label>
              <select id="market" value="yes" disabled={Boolean(locked)} onChange={() => {}}>
                <option value="yes">{isLive ? inventory.name : REPLAY_MARKET}</option>
              </select>
              <label htmlFor="lot">YES lot</label>
              <select id="lot" value={chosenLot} disabled={Boolean(locked)} onChange={(event) => { setLot(event.target.value); setSelection(""); }}>
                {availableLots.map((value) => <option key={value} value={value}>{shortAmount(BigInt(value))} YES</option>)}
              </select>
              <label htmlFor="strike">Strike and expiry</label>
              <select id="strike" value={offer.id} disabled={Boolean(locked)} onChange={(event) => setSelection(event.target.value)}>
                {(locked && !lotOffers.some((item) => item.id === locked.id) ? [locked] : lotOffers).map((item) =>
                  <option key={item.id} value={item.id}>{strike(item)} · {expiry(item)}</option>)}
              </select>
            </div>
            <dl className="market-facts">
              <div><dt>YES spot</dt><dd>{spot === undefined ? "—" : `${spot.toFixed(2)} mUSDC`}</dd></div>
              <div><dt>Strike distance</dt><dd>{spot === undefined ? "—" : `${((strikeFraction - spot) * 100).toFixed(1)}¢`}</dd></div>
              <div><dt>Exercise expiry</dt><dd>{expiry(offer)}</dd></div>
            </dl>
            <div className="breakdown">
              <h3>Premium breakdown <span>{isLive ? "Maker quote" : "Sample components"}</span></h3>
              {components ? <dl className="charges">
                {CHARGES.map((charge, index) => <div key={charge}><dt>{charge}</dt><dd>{usd(components[index])}</dd></div>)}
              </dl> : <output className="muted">{breakdownStatus}</output>}
              <dl className="totals">
                <div><dt>Total premium</dt><dd>{usd(offer.premium)} mUSDC</dd></div>
                <div><dt>Gross payout</dt><dd>{usd(offer.payout)} mUSDC</dd></div>
                <div><dt>Net floor</dt><dd>{usd(netFloorAfterPremium)} mUSDC</dd></div>
              </dl>
            </div>

            {error && <p className="notice" role="alert">{error}</p>}
            {!started && isLive ? <p className="muted">Open a devnet burner to protect this lot.</p> : null}
            <div className="transaction-actions">
              {stage !== "exercised" && stage !== "review" && (
                <>
                  {!protectionActive && stage !== "exercising" && <button type="button" className="primary" disabled={!canProtect} onClick={protect}>
                    {stage === "protecting" ? "Confirming protection…" : "Protect"}
                  </button>}
                  {(protectionActive || stage === "exercising") && <button type="button" className="primary" disabled={busy || !didSimulate} onClick={exerciseOffer}>
                    {stage === "exercising" ? "Confirming exercise…" : "Exercise"}
                  </button>}
                </>
              )}
              {(stage === "review" || stage === "exercised") && <button type="button" className="secondary" onClick={reset}>Start over</button>}
            </div>
          </section>

          <section className="panel result" aria-labelledby="outcome">
            <div className="panel-header">
              <h2 id="outcome">Same lot. Two outcomes.</h2>
              <span className="status">{shortAmount(offer.lot)} YES</span>
            </div>
            <p className="scenario-label"><span className="dot" />{location}</p>
            <div className="quote-summary">
              <div><span>Entry cost</span><strong>{usd(basis)} <small>mUSDC</small></strong></div>
              <div><span>Sale proceeds</span><strong>{usd(marketProceeds)} <small>mUSDC</small></strong></div>
            </div>
            {entry?.kind && <p className="muted">{entry.kind}</p>}
            <div className="comparison" aria-live="polite">
              <div className="metric metric-risk">
                <span>Unprotected {unprotectedPnl < 0n ? "loss" : "P&L"}</span>
                <strong>{netValue(unprotectedPnl)}</strong>
                <div className="meter" aria-hidden="true"><span style={{ width: "88%" }} /></div>
              </div>
              <div className="metric metric-floor">
                <span>Gross exercise payout</span>
                <strong>{netValue(exerciseProceeds)}</strong>
                <div className="meter" aria-hidden="true"><span style={{ width: "67%" }} /></div>
              </div>
              <div className="metric metric-net">
                <span>Net protected {protectedPnl < 0n ? "loss" : "P&L"}</span>
                <strong>{netValue(protectedPnl)}</strong>
                <div className="meter" aria-hidden="true"><span style={{ width: "53%" }} /></div>
              </div>
            </div>
            <div className="scenario-actions">
              <button type="button" className="secondary" disabled={busy}
                onClick={() => { setPriceCase("drop"); setDidSimulate(true); }}>
                Simulate price drop
              </button>
              <button type="button" className="text-button" disabled={busy}
                onClick={() => { setPriceCase("up"); setDidSimulate(true); }}>
                See upside
              </button>
            </div>
            <p className="scenario-note">
              {priceCase === "up" && didSimulate
                ? "The holder can keep YES or sell at the higher price. The premium is already paid."
                : didSimulate
                  ? "This price move is illustrative. The vault payout uses the selected strike."
                  : "The protected result includes the premium. Figures exclude network fees."}
            </p>
            {didSimulate && protectionActive && <p className="scenario-note">The put is ready to exercise before expiry.</p>}
            {stage === "exercised" && <output className="exercise-evidence">
              <strong>{isLive ? "Exercise confirmed" : "Replay exercise complete"}</strong>
              <span>{isLive && lastExercise
                ? `Holder YES ${shortAmount(lastExercise.holderYes)} · collateral +${shortAmount(lastExercise.holderCollateral)} mUSDC.`
                : offer.evidence
                  ? "Local test: holder −100 YES, maker +100 YES, holder +35 test collateral at exercise."
                  : "Illustrative terms. See the local test evidence for the verified fixture."}</span>
            </output>}
            <div className="receipts">
              <h3>Transaction receipts</h3>
              <dl>
                {RECEIPTS.map(([key, label]) => <div key={key}>
                  <dt>{label}</dt><dd>{isLive && receiptList[key]
                    ? <a href={solscan(receiptList[key])} target="_blank" rel="noreferrer">Solscan ↗</a>
                    : <span>{isLive ? "Pending" : "Replay"}</span>}</dd>
                </div>)}
              </dl>
            </div>
          </section>
        </div>
      </main>
      <footer>
        <span>{isLive ? "Protective puts on Solana devnet" : "Protective puts · local validator replay"}</span>
        <a href={PM_AMM}>sparkfun-labs / pm-AMM (MIT)</a>
        <a href={SOURCE}>Source ↗</a>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("app")).render(<App />);
