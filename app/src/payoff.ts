export interface ExitProceeds {
  marketProceeds: bigint;
  exerciseProceeds: bigint;
  netFloorAfterPremium: bigint;
  exerciseAdvantage: bigint;
}

/** Amounts are in the collateral mint's smallest unit, before network fees. */
export function compareExitProceeds(
  marketProceeds: bigint,
  escrowPayout: bigint,
  premiumPaid: bigint,
): ExitProceeds {
  if (marketProceeds < 0n || escrowPayout <= 0n || premiumPaid < 0n || premiumPaid >= escrowPayout) {
    throw new RangeError("Invalid quote or offer amounts");
  }

  return {
    marketProceeds,
    exerciseProceeds: escrowPayout,
    netFloorAfterPremium: escrowPayout - premiumPaid,
    exerciseAdvantage: escrowPayout - marketProceeds,
  };
}
