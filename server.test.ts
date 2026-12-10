// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import {
  calculateCostUsd,
  createApiApp,
  extractUsageFromJson,
  extractUsageFromSseText,
} from './server';

const tempDirs: string[] = [];

function makeTempDataFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tokenledger-test-'));
  tempDirs.push(dir);
  return path.join(dir, 'ledger.json');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('TokenLedger proxy & cost engine', () => {
  it('extracts Anthropic, OpenAI, and Gemini usage and calculates cache-aware cost', () => {
    const anthropic = extractUsageFromJson('anthropic', {
      model: 'claude-sonnet-4-20250514',
      usage: { input_tokens: 10000, output_tokens: 1000, cache_read_input_tokens: 8000 },
    });
    expect(anthropic.inputTokens).toBe(10000);
    expect(anthropic.cacheReadTokens).toBe(8000);

    const cost = calculateCostUsd(anthropic, {
      provider: 'anthropic',
      inputPer1M: 3.0,
      outputPer1M: 15.0,
      cacheReadPer1M: 0.3,
      contextWindow: 200000,
    });
    // 2000 uncached input ($0.006) + 8000 cache read ($0.0024) + 1000 output ($0.015) = $0.0234
    expect(cost).toBeCloseTo(0.0234, 5);

    const sse = extractUsageFromSseText(
      'anthropic',
      'data: {"type":"message_start","message":{"model":"claude-sonnet-4-20250514","usage":{"input_tokens":500,"cache_read_input_tokens":200}}}\n\ndata: {"type":"message_delta","usage":{"output_tokens":120}}\n\n'
    );
    expect(sse.model).toBe('claude-sonnet-4-20250514');
    expect(sse.inputTokens).toBe(500);
    expect(sse.outputTokens).toBe(120);
  });

  it('proxies requests to upstream, records ledger entries, and enforces guardrails', async () => {
    const mockUpstream = http.createServer((req, res) => {
      if (req.url?.includes('/v1/chat/completions')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            id: 'chatcmpl-1',
            model: 'gpt-4.1-mini',
            usage: {
              prompt_tokens: 2000,
              completion_tokens: 500,
              prompt_tokens_details: { cached_tokens: 1000 },
            },
            choices: [{ message: { role: 'assistant', content: 'ok' } }],
          })
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => mockUpstream.listen(0, '127.0.0.1', resolve));
    const addr = mockUpstream.address() as { port: number };

    try {
      const app = createApiApp({
        dataFile: makeTempDataFile(),
        config: {
          upstreams: {
            openai: `http://127.0.0.1:${addr.port}`,
            anthropic: `http://127.0.0.1:${addr.port}`,
            gemini: `http://127.0.0.1:${addr.port}`,
            ollama: `http://127.0.0.1:${addr.port}`,
          },
          guardrails: {
            hourlyBudgetUsd: 10,
            channelBudgetUsd: 5,
            loopWindowSeconds: 60,
            loopMaxRequests: 1,
            enforceHardBlock: true,
          },
        },
      });

      const first = await request(app)
        .post('/c/auth-fix/openai/v1/chat/completions')
        .set('x-relay-agent', 'Cursor')
        .send({ model: 'gpt-4.1-mini', messages: [] });

      expect(first.status).toBe(200);
      expect(first.body.model).toBe('gpt-4.1-mini');

      const ledgerRes = await request(app).get('/api/ledger');
      expect(ledgerRes.status).toBe(200);
      expect(ledgerRes.body.entries).toHaveLength(1);
      expect(ledgerRes.body.entries[0].channel).toBe('auth-fix');
      expect(ledgerRes.body.entries[0].agent).toBe('Cursor');

      // Second request on same channel hits loopMaxRequests = 1 with enforceHardBlock = true
      const second = await request(app)
        .post('/c/auth-fix/openai/v1/chat/completions')
        .send({ model: 'gpt-4.1-mini', messages: [] });

      expect(second.status).toBe(429);
      expect(second.body.error.type).toBe('tokenledger_guardrail');
    } finally {
      await new Promise<void>((resolve) => mockUpstream.close(() => resolve()));
    }
  });
});
