export function faucetError(status, body, retryAfterHeader) {
  const retryAfterSecs = Number(retryAfterHeader) || undefined;
  if (status === 429) {
    return {
      funded: false,
      reason: "The devnet faucet is rate limited. Continue in replay and try live again later.",
      retryAfterSecs,
    };
  }
  return { funded: false, reason: body?.error || `The devnet faucet returned HTTP ${status}.` };
}

export async function readFaucet(fetchFn, faucetUrl, owner) {
  try {
    const response = await fetchFn(faucetUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wallet: owner, role: "player" }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) return faucetError(response.status, body, response.headers.get("Retry-After"));
    if (!body?.signature) return { funded: false, reason: "The devnet faucet returned no transaction." };
    return { funded: true, signature: body.signature, usdc: body.amount, sol: body.sol ?? 0 };
  } catch {
    return { funded: false, reason: "The devnet faucet could not be reached. Replay is available." };
  }
}

export async function confirmSignature(connection, signature, lastValidBlockHeight, delayMs = 600) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const [status] = (await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    })).value;
    if (status?.err) throw new Error(`Transaction failed: ${JSON.stringify(status.err)}`);
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
      return;
    }
    if (lastValidBlockHeight && await connection.getBlockHeight("confirmed") > lastValidBlockHeight) {
      throw new Error(`The blockhash expired. Check Solscan before retrying ${signature}.`);
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  throw new Error(`Confirmation pending. Check Solscan before retrying ${signature}.`);
}
