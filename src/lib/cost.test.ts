import { describe, expect, it } from 'vitest';
import { computeBurnRateSummary, computeChannelRollups, computeModelRollups } from './cost';
import type { LedgerEntry } from '../types';

const now = Date.now();
const sampleEntries: LedgerEntry[] = [
  {
    id: '1',
    timestamp: new Date(now - 120_000).toISOString(),
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    channel: 'auth-fix',
    agent: 'Claude Code',
    path: '/anthropic/v1/messages',
    statusCode: 200,
    streaming: true,
    durationMs: 1400,
    inputTokens: 20000,
    outputTokens: 1000,
    cacheReadTokens: 10000,
    cacheWriteTokens: 0,
    totalTokens: 21000,
    contextWindow: 200000,
    contextFillPct: 10.0,
    costUsd: 0.048,
  },
  {
    id: '2',
    timestamp: new Date(now - 60_000).toISOString(),
    provider: 'openai',
    model: 'gpt-4.1-mini',
    channel: 'auth-fix',
    agent: 'Cursor',
    path: '/openai/v1/chat/completions',
    statusCode: 200,
    streaming: true,
    durationMs: 900,
    inputTokens: 10000,
    outputTokens: 500,
    cacheReadTokens: 5000,
    cacheWriteTokens: 0,
    totalTokens: 10500,
    contextWindow: 1000000,
    contextFillPct: 1.0,
    costUsd: 0.0033,
  },
];

describe('cost analytics', () => {
  it('computes burn rate, cache hit ratio, and channel/model rollups', () => {
    const summary = computeBurnRateSummary(sampleEntries, 60, now);
    expect(summary.totalRequests).toBe(2);
    expect(summary.totalSpendUsd).toBeCloseTo(0.0513, 4);
    expect(summary.hourlyBurnRateUsd).toBeGreaterThan(0);
    expect(summary.cacheHitPct).toBeCloseTo(33.3, 1);

    const channels = computeChannelRollups(sampleEntries);
    expect(channels).toHaveLength(1);
    expect(channels[0].agents).toEqual(['Claude Code', 'Cursor']);

    const models = computeModelRollups(sampleEntries);
    expect(models).toHaveLength(2);
    expect(models[0].model).toBe('claude-sonnet-4-20250514');
  });
});
