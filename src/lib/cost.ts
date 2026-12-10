import type { ChannelCostRollup, LedgerEntry, ModelCostRollup } from '../types';

export interface BurnRateSummary {
  totalSpendUsd: number;
  hourlyBurnRateUsd: number;
  tokensPerMinute: number;
  cacheHitPct: number;
  avgContextFillPct: number;
  totalRequests: number;
  totalTokens: number;
}

export function computeBurnRateSummary(
  entries: LedgerEntry[],
  windowMinutes = 60,
  nowMs = Date.now()
): BurnRateSummary {
  const cutoff = nowMs - windowMinutes * 60_000;
  const recent = entries.filter((e) => Date.parse(e.timestamp) >= cutoff);

  const totalSpendUsd = entries.reduce((s, e) => s + e.costUsd, 0);
  const totalTokens = entries.reduce((s, e) => s + e.totalTokens, 0);

  const recentSpend = recent.reduce((s, e) => s + e.costUsd, 0);
  const recentTokens = recent.reduce((s, e) => s + e.totalTokens, 0);

  let spanMinutes = windowMinutes;
  if (recent.length >= 2) {
    const timestamps = recent.map((e) => Date.parse(e.timestamp));
    const minTs = Math.min(...timestamps);
    const maxTs = Math.max(...timestamps);
    spanMinutes = Math.max(1, (maxTs - minTs) / 60_000);
  } else if (recent.length === 1) {
    spanMinutes = Math.max(1, (nowMs - Date.parse(recent[0].timestamp)) / 60_000);
  }

  const hourlyBurnRateUsd = recent.length > 0 ? (recentSpend / spanMinutes) * 60 : 0;
  const tokensPerMinute = recent.length > 0 ? recentTokens / spanMinutes : 0;

  const totalInput = entries.reduce((s, e) => s + e.inputTokens, 0);
  const totalCacheRead = entries.reduce((s, e) => s + e.cacheReadTokens, 0);
  const denom = totalInput + totalCacheRead;
  const cacheHitPct = denom > 0 ? Number(((totalCacheRead / denom) * 100).toFixed(1)) : 0;

  const avgContextFillPct =
    entries.length > 0
      ? Number((entries.reduce((s, e) => s + e.contextFillPct, 0) / entries.length).toFixed(1))
      : 0;

  return {
    totalSpendUsd,
    hourlyBurnRateUsd,
    tokensPerMinute,
    cacheHitPct,
    avgContextFillPct,
    totalRequests: entries.length,
    totalTokens,
  };
}

export function computeChannelRollups(entries: LedgerEntry[]): ChannelCostRollup[] {
  const byChannel = new Map<string, LedgerEntry[]>();
  for (const e of entries) {
    const ch = e.channel || 'general';
    const list = byChannel.get(ch) || [];
    list.push(e);
    byChannel.set(ch, list);
  }

  const rollups: ChannelCostRollup[] = [];
  for (const [channel, list] of byChannel.entries()) {
    const sorted = [...list].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    const inputTokens = list.reduce((s, e) => s + e.inputTokens, 0);
    const outputTokens = list.reduce((s, e) => s + e.outputTokens, 0);
    const cacheReadTokens = list.reduce((s, e) => s + e.cacheReadTokens, 0);
    const denom = inputTokens + cacheReadTokens;

    rollups.push({
      channel,
      agents: Array.from(new Set(list.map((e) => e.agent))),
      models: Array.from(new Set(list.map((e) => e.model))),
      requests: list.length,
      totalTokens: list.reduce((s, e) => s + e.totalTokens, 0),
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheHitPct: denom > 0 ? Number(((cacheReadTokens / denom) * 100).toFixed(1)) : 0,
      avgContextFillPct: Number(
        (list.reduce((s, e) => s + e.contextFillPct, 0) / list.length).toFixed(1)
      ),
      maxContextFillPct: Math.max(...list.map((e) => e.contextFillPct)),
      totalCostUsd: Number(list.reduce((s, e) => s + e.costUsd, 0).toFixed(6)),
      avgDurationMs: Math.round(list.reduce((s, e) => s + e.durationMs, 0) / list.length),
      lastActiveAt: sorted[0].timestamp,
    });
  }

  return rollups.sort((a, b) => b.totalCostUsd - a.totalCostUsd);
}

export function computeModelRollups(entries: LedgerEntry[]): ModelCostRollup[] {
  const byModel = new Map<string, LedgerEntry[]>();
  for (const e of entries) {
    const list = byModel.get(e.model) || [];
    list.push(e);
    byModel.set(e.model, list);
  }

  const rollups: ModelCostRollup[] = [];
  for (const [model, list] of byModel.entries()) {
    const input = list.reduce((s, e) => s + e.inputTokens, 0);
    const cacheRead = list.reduce((s, e) => s + e.cacheReadTokens, 0);
    const denom = input + cacheRead;
    const totalCostUsd = list.reduce((s, e) => s + e.costUsd, 0);

    rollups.push({
      model,
      provider: list[0].provider,
      requests: list.length,
      totalTokens: list.reduce((s, e) => s + e.totalTokens, 0),
      cacheHitPct: denom > 0 ? Number(((cacheRead / denom) * 100).toFixed(1)) : 0,
      avgContextFillPct: Number(
        (list.reduce((s, e) => s + e.contextFillPct, 0) / list.length).toFixed(1)
      ),
      totalCostUsd: Number(totalCostUsd.toFixed(6)),
      avgCostPerRequestUsd: Number((totalCostUsd / list.length).toFixed(6)),
    });
  }

  return rollups.sort((a, b) => b.totalCostUsd - a.totalCostUsd);
}

export function formatUsd(amount: number): string {
  if (amount >= 1) return `$${amount.toFixed(2)}`;
  if (amount >= 0.01) return `$${amount.toFixed(3)}`;
  return `$${amount.toFixed(4)}`;
}
