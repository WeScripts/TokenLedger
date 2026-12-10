import { describe, expect, it } from 'vitest';
import { buildLedgerCsv, buildLedgerMarkdown, buildLedgerZip } from './export';
import type { LedgerEntry } from '../types';

const sample: LedgerEntry[] = [
  {
    id: 'e-1',
    timestamp: '2026-12-10T12:00:00.000Z',
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    channel: 'auth-fix',
    agent: 'Claude Code',
    path: '/anthropic/v1/messages',
    statusCode: 200,
    streaming: true,
    durationMs: 1500,
    inputTokens: 12000,
    outputTokens: 800,
    cacheReadTokens: 6000,
    cacheWriteTokens: 0,
    totalTokens: 12800,
    contextWindow: 200000,
    contextFillPct: 6.0,
    costUsd: 0.0318,
  },
];

describe('export utilities', () => {
  it('generates valid CSV, Markdown, and PKZIP outputs', () => {
    const csv = buildLedgerCsv(sample);
    expect(csv).toContain('id,timestamp,provider,model,channel');
    expect(csv).toContain('claude-sonnet-4-20250514');

    const md = buildLedgerMarkdown(sample);
    expect(md).toContain('# TokenLedger Cost & Usage Report');
    expect(md).toContain('#auth-fix');

    const zip = buildLedgerZip(sample);
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);
  });
});
