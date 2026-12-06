import type { Connection } from "@solana/web3.js";

export type FaucetResult =
  | { funded: true; signature: string; usdc: number; sol: number }
  | { funded: false; reason: string; retryAfterSecs?: number };

export function faucetError(
  status: number,
  body: { error?: string } | null,
  retryAfterHeader?: string | null,
): Extract<FaucetResult, { funded: false }>;

export function readFaucet(fetchFn: typeof fetch, faucetUrl: string, owner: string): Promise<FaucetResult>;

export function confirmSignature(
  connection: Connection,
  signature: string,
  lastValidBlockHeight?: number,
  delayMs?: number,
): Promise<void>;
