/**
 * React hook: a funded devnet burner wallet + a signing pm-AMM client.
 *
 *   const { client, publicKey, balances, status, error, refresh } = useBurnerWallet();
 *   await client?.send.swap(market, "usdcToYes", 5_000_000, minOut);
 *   refresh();
 *
 * See burner.ts for the DEVNET-ONLY caveat.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Connection } from "@solana/web3.js";
import type { Keypair } from "@solana/web3.js";
import type { PmAmmClient } from "@pm-amm/sdk";
import {
  DEVNET,
  type Balances,
  createBurnerClient,
  ensureFunded,
  getBalances,
  keypairWallet,
  loadOrCreateBurner,
} from "./burner.js";

export type BurnerStatus = "loading" | "funding" | "ready" | "error";

export function useBurnerWallet(opts: { storageKey?: string } = {}) {
  const { storageKey } = opts;
  const connection = useMemo(() => new Connection(DEVNET.rpc, "confirmed"), []);
  const [keypair, setKeypair] = useState<Keypair | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [status, setStatus] = useState<BurnerStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [faucetReceipt, setFaucetReceipt] = useState<string | null>(null);
  const [retryAfterSecs, setRetryAfterSecs] = useState<number | undefined>();

  // localStorage only exists in the browser: create/load after mount (SSR-safe).
  useEffect(() => {
    try {
      setKeypair(loadOrCreateBurner(storageKey));
    } catch {
      setError("Wallet storage is unavailable in this browser. Replay is available.");
      setStatus("error");
    }
  }, [storageKey]);

  const client: PmAmmClient | null = useMemo(
    () => (keypair ? createBurnerClient(connection, keypair) : null),
    [connection, keypair],
  );
  const signTransaction = useMemo(() => keypair ? keypairWallet(keypair).signTransaction : null, [keypair]);

  // Fund on first load (and whenever the wallet changes), if it is low.
  useEffect(() => {
    if (!keypair) return;
    let cancelled = false;
    setStatus("funding");
    ensureFunded(connection, keypair.publicKey).then(({ balances, fund }) => {
      if (cancelled) return;
      setBalances(balances);
      if (fund?.funded) setFaucetReceipt(fund.signature);
      if (balances.sol < 0.003 || balances.usdc === 0) {
        setError(fund && !fund.funded ? fund.reason : "The faucet supplied no usable SOL for fees. Replay is available.");
        if (fund && !fund.funded) setRetryAfterSecs(fund.retryAfterSecs);
        setStatus("error");
      } else {
        setError(null);
        setStatus("ready");
      }
    }).catch(() => {
      if (!cancelled) {
        setStatus("error");
        setError("The devnet RPC is unavailable. Replay is available.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [connection, keypair]);

  /** Re-read balances (call after a trade). */
  const refresh = useCallback(async () => {
    if (keypair) setBalances(await getBalances(connection, keypair.publicKey));
  }, [connection, keypair]);

  return {
    publicKey: keypair?.publicKey ?? null,
    client,
    connection,
    balances,
    status,
    error,
    refresh,
    faucetReceipt,
    retryAfterSecs,
    signTransaction,
  };
}
