const BASE_URL = (process.env.TOKENLEDGER_URL || 'http://localhost:3050').replace(/\/+$/, '');

const DEMO_REQUESTS = [
  {
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    channel: 'auth-refactor',
    agent: 'Claude Code',
    inputTokens: 18500,
    outputTokens: 1200,
    cacheReadTokens: 12000,
    durationMs: 1650,
  },
  {
    provider: 'openai',
    model: 'gpt-4.1-mini',
    channel: 'ui-polish',
    agent: 'Cursor',
    inputTokens: 14200,
    outputTokens: 890,
    cacheReadTokens: 8000,
    durationMs: 920,
  },
  {
    provider: 'gemini',
    model: 'gemini-2.5-pro',
    channel: 'perf-audit',
    agent: 'Antigravity',
    inputTokens: 64000,
    outputTokens: 2400,
    cacheReadTokens: 48000,
    durationMs: 2150,
  },
  {
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    channel: 'auth-refactor',
    agent: 'Claude Code',
    inputTokens: 162000,
    outputTokens: 1950,
    cacheReadTokens: 110000,
    durationMs: 2890,
  },
  {
    provider: 'ollama',
    model: 'ollama-local',
    channel: 'local-tests',
    agent: 'Codex CLI',
    inputTokens: 8400,
    outputTokens: 640,
    cacheReadTokens: 0,
    durationMs: 1340,
  },
];

async function main() {
  console.log(`Seeding ${DEMO_REQUESTS.length} simulated LLM requests into ${BASE_URL}...`);
  for (const req of DEMO_REQUESTS) {
    const res = await fetch(`${BASE_URL}/api/ledger/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      console.error(`Failed (${res.status}):`, await res.text());
    } else {
      console.log(`  + ${req.provider}/${req.model} -> #${req.channel} (${req.agent})`);
    }
  }
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
