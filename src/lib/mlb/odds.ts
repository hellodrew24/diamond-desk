/** Fair decimal odds from a probability. */
export function decimalOdds(p: number): number {
  const clamped = Math.min(0.97, Math.max(0.03, p));
  return 1 / clamped;
}

export function formatDecimal(odds: number): string {
  return odds.toFixed(2);
}

/** Payout on a $1 stake at decimal odds (includes stake). */
export function payoutOnStake(odds: number, stake = 1): number {
  return odds * stake;
}

export function formatPct(p: number): string {
  return `${(p * 100).toFixed(1)}%`;
}

/**
 * Synthetic "book" decimal odds: apply a 4.8% overround and a
 * deterministic 1–3% lean so the desk can show edge vs a market.
 * Not live sportsbook prices.
 */
export function marketDecimal(p: number, salt: string): number {
  const hash = [...salt].reduce((a, c) => a + c.charCodeAt(0), 0);
  const lean = ((hash % 7) - 3) * 0.008;
  const implied = Math.min(0.94, Math.max(0.08, p * 1.048 + lean));
  return 1 / implied;
}

export function edgePct(modelP: number, marketOdds: number): number {
  const marketP = 1 / marketOdds;
  return modelP - marketP;
}
