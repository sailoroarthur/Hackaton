import localEvidence from "../../docs/evidence/local-maker.json" with { type: "json" };

const fixture = localEvidence.replay;
export const REPLAY_MARKET = "Local test • fixed YES lot";
export const REPLAY_DROP = BigInt(fixture.simulatedSellRaw);
export const REPLAY_ENTRY = BigInt(fixture.entryCostRaw);
export const REPLAY_LOT = BigInt(fixture.lotRaw);
export const REPLAY_UPSIDE = 80_000_000n;

// The first row matches the local validator fund/accept/exercise balances. The adjacent
// alternatives are sample terms so judges can experiment without signing.
export const REPLAY_OFFERS = [
  {
    id: "fixture35",
    lot: REPLAY_LOT,
    payout: BigInt(fixture.payoutRaw),
    premium: BigInt(fixture.premiumRaw),
    hours: 6,
    components: ["intrinsic", "time", "impact", "carry"].map((part) => BigInt(fixture.premiumPartsRaw[part])),
    evidence: true,
  },
  {
    id: "sample30",
    lot: REPLAY_LOT,
    payout: 30_000_000n,
    premium: 4_000_000n,
    hours: 12,
    components: [0n, 2_000_000n, 1_100_000n, 900_000n],
  },
  {
    id: "sample40",
    lot: REPLAY_LOT,
    payout: 40_000_000n,
    premium: 7_000_000n,
    hours: 24,
    components: [0n, 3_800_000n, 1_800_000n, 1_400_000n],
  },
  {
    id: "sample50",
    lot: 50_000_000n,
    payout: 17_500_000n,
    premium: 2_500_000n,
    hours: 6,
    components: [0n, 1_250_000n, 750_000n, 500_000n],
  },
];

export function scaleReplay(raw, lot) {
  return raw * lot / REPLAY_LOT;
}

export function usd(raw, options = {}) {
  const sign = raw < 0n ? "−" : options.signed && raw > 0n ? "+" : "";
  const magnitude = raw < 0n ? -raw : raw;
  const units = Number(magnitude) / 1_000_000;
  const decimals = units > 0 && units < 0.01 ? 6 : 2;
  return `${sign}${units.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
