import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import type {
  GuardrailAlert,
  GuardrailConfig,
  LedgerEntry,
  LlmProvider,
  ModelPricing,
  PricingCatalog,
  RelayBridgeConfig,
} from './src/types.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface TokenLedgerConfig {
  port: number;
  host: string;
  dataFile: string;
  maxEntries: number;
  upstreams: Record<LlmProvider, string>;
  relay: RelayBridgeConfig;
  guardrails: GuardrailConfig;
}

const DEFAULT_CONFIG: TokenLedgerConfig = {
  port: 3050,
  host: '0.0.0.0',
  dataFile: 'data/ledger.json',
  maxEntries: 1000,
  upstreams: {
    anthropic: 'https://api.anthropic.com',
    openai: 'https://api.openai.com',
    gemini: 'https://generativelanguage.googleapis.com',
    ollama: 'http://localhost:11434',
  },
  relay: {
    enabled: false,
    url: 'http://localhost:3045',
    postEveryNRequests: 5,
  },
  guardrails: {
    hourlyBudgetUsd: 10,
    channelBudgetUsd: 5,
    loopWindowSeconds: 60,
    loopMaxRequests: 15,
    enforceHardBlock: false,
  },
};

export function loadConfig(): TokenLedgerConfig {
  const configPath = path.resolve(__dirname, 'tokenledger.config.json');
  let fileCfg: Partial<TokenLedgerConfig> = {};
  if (fs.existsSync(configPath)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch {
      fileCfg = {};
    }
  }

  return {
    port: Number(process.env.PORT || fileCfg.port || DEFAULT_CONFIG.port),
    host: process.env.HOST || fileCfg.host || DEFAULT_CONFIG.host,
    dataFile: process.env.TOKENLEDGER_DATA_FILE || fileCfg.dataFile || DEFAULT_CONFIG.dataFile,
    maxEntries: Number(
      process.env.TOKENLEDGER_MAX_ENTRIES || fileCfg.maxEntries || DEFAULT_CONFIG.maxEntries
    ),
    upstreams: { ...DEFAULT_CONFIG.upstreams, ...(fileCfg.upstreams || {}) },
    relay: {
      ...DEFAULT_CONFIG.relay,
      ...(fileCfg.relay || {}),
      ...(process.env.RELAY_URL ? { url: process.env.RELAY_URL } : {}),
    },
    guardrails: { ...DEFAULT_CONFIG.guardrails, ...(fileCfg.guardrails || {}) },
  };
}

export function loadPricing(pricingPath = path.resolve(__dirname, 'pricing.json')): PricingCatalog {
  try {
    if (fs.existsSync(pricingPath)) {
      return JSON.parse(fs.readFileSync(pricingPath, 'utf8')) as PricingCatalog;
    }
  } catch {
    // fallback below
  }
  return {
    'ollama-local': {
      provider: 'ollama',
      inputPer1M: 0,
      outputPer1M: 0,
      cacheReadPer1M: 0,
      contextWindow: 32768,
    },
  };
}

export function resolveModelPricing(
  model: string,
  provider: LlmProvider,
  catalog: PricingCatalog
): ModelPricing {
  if (catalog[model]) return catalog[model];
  const lower = model.toLowerCase();
  const prefixMatch = Object.keys(catalog).find((k) => lower.startsWith(k.toLowerCase()));
  if (prefixMatch) return catalog[prefixMatch];

  const defaults: Record<LlmProvider, ModelPricing> = {
    anthropic: {
      provider: 'anthropic',
      inputPer1M: 3.0,
      outputPer1M: 15.0,
      cacheReadPer1M: 0.3,
      cacheWritePer1M: 3.75,
      contextWindow: 200000,
    },
    openai: {
      provider: 'openai',
      inputPer1M: 2.0,
      outputPer1M: 8.0,
      cacheReadPer1M: 0.5,
      contextWindow: 128000,
    },
    gemini: {
      provider: 'gemini',
      inputPer1M: 0.3,
      outputPer1M: 1.2,
      cacheReadPer1M: 0.075,
      contextWindow: 1000000,
    },
    ollama: {
      provider: 'ollama',
      inputPer1M: 0,
      outputPer1M: 0,
      cacheReadPer1M: 0,
      contextWindow: 32768,
    },
  };
  return defaults[provider];
}

export interface ParsedUsage {
  model?: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export function extractUsageFromJson(provider: LlmProvider, data: unknown): ParsedUsage {
  if (!data || typeof data !== 'object') {
    return { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
  }
  const obj = data as Record<string, any>;

  if (provider === 'anthropic') {
    const usage = obj.usage || {};
    return {
      model: typeof obj.model === 'string' ? obj.model : undefined,
      inputTokens: Number(usage.input_tokens || 0),
      outputTokens: Number(usage.output_tokens || 0),
      cacheReadTokens: Number(usage.cache_read_input_tokens || 0),
      cacheWriteTokens: Number(usage.cache_creation_input_tokens || 0),
    };
  }

  if (provider === 'openai') {
    const usage = obj.usage || {};
    return {
      model: typeof obj.model === 'string' ? obj.model : undefined,
      inputTokens: Number(usage.prompt_tokens || usage.input_tokens || 0),
      outputTokens: Number(usage.completion_tokens || usage.output_tokens || 0),
      cacheReadTokens: Number(
        usage.prompt_tokens_details?.cached_tokens || usage.input_tokens_details?.cached_tokens || 0
      ),
      cacheWriteTokens: 0,
    };
  }

  if (provider === 'gemini') {
    const meta = obj.usageMetadata || {};
    return {
      model: typeof obj.modelVersion === 'string' ? obj.modelVersion : undefined,
      inputTokens: Number(meta.promptTokenCount || 0),
      outputTokens: Number(meta.candidatesTokenCount || 0),
      cacheReadTokens: Number(meta.cachedContentTokenCount || 0),
      cacheWriteTokens: 0,
    };
  }

  // ollama
  return {
    model: typeof obj.model === 'string' ? obj.model : undefined,
    inputTokens: Number(obj.prompt_eval_count || 0),
    outputTokens: Number(obj.eval_count || 0),
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  };
}

export function extractUsageFromSseText(provider: LlmProvider, rawSse: string): ParsedUsage {
  const acc: ParsedUsage = {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  };

  const lines = rawSse.split(/\r?\n/);
  for (const line of lines) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const parsed = JSON.parse(payload) as Record<string, any>;
      if (provider === 'anthropic') {
        if (parsed.message?.model) acc.model = parsed.message.model;
        if (parsed.message?.usage) {
          acc.inputTokens = Math.max(acc.inputTokens, Number(parsed.message.usage.input_tokens || 0));
          acc.cacheReadTokens = Math.max(
            acc.cacheReadTokens,
            Number(parsed.message.usage.cache_read_input_tokens || 0)
          );
          acc.cacheWriteTokens = Math.max(
            acc.cacheWriteTokens,
            Number(parsed.message.usage.cache_creation_input_tokens || 0)
          );
        }
        if (parsed.usage) {
          if (parsed.usage.input_tokens) acc.inputTokens = Math.max(acc.inputTokens, Number(parsed.usage.input_tokens));
          if (parsed.usage.output_tokens) acc.outputTokens = Math.max(acc.outputTokens, Number(parsed.usage.output_tokens));
        }
      } else {
        const u = extractUsageFromJson(provider, parsed);
        if (u.model) acc.model = u.model;
        acc.inputTokens = Math.max(acc.inputTokens, u.inputTokens);
        acc.outputTokens = Math.max(acc.outputTokens, u.outputTokens);
        acc.cacheReadTokens = Math.max(acc.cacheReadTokens, u.cacheReadTokens);
        acc.cacheWriteTokens = Math.max(acc.cacheWriteTokens, u.cacheWriteTokens);
      }
    } catch {
      // ignore partial/non-json SSE lines
    }
  }

  return acc;
}

export function calculateCostUsd(usage: ParsedUsage, pricing: ModelPricing): number {
  const uncachedInput = Math.max(0, usage.inputTokens - usage.cacheReadTokens);
  const inputCost = (uncachedInput / 1_000_000) * pricing.inputPer1M;
  const outputCost = (usage.outputTokens / 1_000_000) * pricing.outputPer1M;
  const cacheReadCost = (usage.cacheReadTokens / 1_000_000) * (pricing.cacheReadPer1M || 0);
  const cacheWriteCost = (usage.cacheWriteTokens / 1_000_000) * (pricing.cacheWritePer1M || 0);
  return Number((inputCost + outputCost + cacheReadCost + cacheWriteCost).toFixed(6));
}

export interface ApiAppOptions {
  dataFile?: string;
  pricingFile?: string;
  config?: Partial<TokenLedgerConfig>;
}

export function createApiApp(options: ApiAppOptions = {}) {
  const baseCfg = loadConfig();
  const config: TokenLedgerConfig = {
    ...baseCfg,
    ...(options.config || {}),
    upstreams: { ...baseCfg.upstreams, ...(options.config?.upstreams || {}) },
    relay: { ...baseCfg.relay, ...(options.config?.relay || {}) },
    guardrails: { ...baseCfg.guardrails, ...(options.config?.guardrails || {}) },
  };

  const dataFile = path.resolve(__dirname, options.dataFile ?? config.dataFile);
  const pricingFile = options.pricingFile
    ? path.resolve(__dirname, options.pricingFile)
    : path.resolve(__dirname, 'pricing.json');

  let pricingCatalog: PricingCatalog = loadPricing(pricingFile);
  let entries: LedgerEntry[] = [];
  let alerts: GuardrailAlert[] = [];
  const sseClients = new Set<Response>();

  function ensureDataDir() {
    const dir = path.dirname(dataFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  function loadLedger() {
    try {
      if (fs.existsSync(dataFile)) {
        const raw = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
        if (Array.isArray(raw.entries)) entries = raw.entries;
        if (Array.isArray(raw.alerts)) alerts = raw.alerts;
      }
    } catch {
      entries = [];
      alerts = [];
    }
  }

  function saveLedger() {
    ensureDataDir();
    fs.writeFileSync(
      dataFile,
      JSON.stringify(
        {
          entries: entries.slice(0, config.maxEntries),
          alerts: alerts.slice(0, 200),
        },
        null,
        2
      ),
      'utf8'
    );
  }

  function broadcast(event: string, data: unknown) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(payload);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  async function maybePostToRelay(entry: LedgerEntry, force = false) {
    if (!config.relay.enabled || !config.relay.url) return;
    if (!force && entries.length % Math.max(1, config.relay.postEveryNRequests) !== 0) return;

    const channelEntries = entries.filter((e) => e.channel === entry.channel);
    const channelSpend = channelEntries.reduce((s, e) => s + e.costUsd, 0);
    const endpoint = `${config.relay.url.replace(/\/+$/, '')}/api/posts`;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (process.env.RELAY_API_KEY) {
      headers.Authorization = `Bearer ${process.env.RELAY_API_KEY}`;
    }

    try {
      await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          schema: 1,
          task_id: entry.channel,
          agent: 'TokenLedger',
          channel: entry.channel,
          role: 'ops',
          step: channelEntries.length,
          phase: 'meta',
          status: entry.guardrailTriggered ? 'blocked' : 'note',
          milestone: Boolean(entry.guardrailTriggered),
          text: entry.guardrailTriggered
            ? `[Ops] Guardrail triggered on #${entry.channel}: ${entry.guardrailTriggered} (Channel total: $${channelSpend.toFixed(4)})`
            : `[Ops] ${entry.agent} (${entry.model}) — ${entry.totalTokens.toLocaleString()} tok, $${entry.costUsd.toFixed(4)} (${entry.contextFillPct}% ctx). Channel total: $${channelSpend.toFixed(4)}`,
          metrics: {
            duration_ms: entry.durationMs,
            model: entry.model,
            tokens: entry.totalTokens,
          },
        }),
      });
    } catch {
      // non-blocking if Relay is offline
    }
  }

  function evaluateGuardrails(channel: string): string | null {
    const now = Date.now();
    const hourAgo = now - 3600_000;
    const loopCutoff = now - config.guardrails.loopWindowSeconds * 1000;

    const hourlySpend = entries
      .filter((e) => Date.parse(e.timestamp) >= hourAgo)
      .reduce((s, e) => s + e.costUsd, 0);
    if (config.guardrails.hourlyBudgetUsd > 0 && hourlySpend >= config.guardrails.hourlyBudgetUsd) {
      return `Hourly budget limit reached ($${hourlySpend.toFixed(2)} / $${config.guardrails.hourlyBudgetUsd.toFixed(2)})`;
    }

    const channelSpend = entries
      .filter((e) => e.channel === channel)
      .reduce((s, e) => s + e.costUsd, 0);
    if (config.guardrails.channelBudgetUsd > 0 && channelSpend >= config.guardrails.channelBudgetUsd) {
      return `Channel #${channel} budget reached ($${channelSpend.toFixed(2)} / $${config.guardrails.channelBudgetUsd.toFixed(2)})`;
    }

    const recentChannelCount = entries.filter(
      (e) => e.channel === channel && Date.parse(e.timestamp) >= loopCutoff
    ).length;
    if (
      config.guardrails.loopMaxRequests > 0 &&
      recentChannelCount >= config.guardrails.loopMaxRequests
    ) {
      return `Loop detector: ${recentChannelCount} requests in ${config.guardrails.loopWindowSeconds}s on #${channel}`;
    }

    return null;
  }

  function recordEntry(
    params: Omit<LedgerEntry, 'id' | 'timestamp' | 'totalTokens' | 'contextWindow' | 'contextFillPct' | 'costUsd'>
  ): LedgerEntry {
    const pricing = resolveModelPricing(params.model, params.provider, pricingCatalog);
    const totalTokens = params.inputTokens + params.outputTokens;
    const contextFillPct =
      pricing.contextWindow > 0
        ? Number(((params.inputTokens / pricing.contextWindow) * 100).toFixed(1))
        : 0;
    const costUsd = calculateCostUsd(
      {
        model: params.model,
        inputTokens: params.inputTokens,
        outputTokens: params.outputTokens,
        cacheReadTokens: params.cacheReadTokens,
        cacheWriteTokens: params.cacheWriteTokens,
      },
      pricing
    );

    const entry: LedgerEntry = {
      ...params,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      totalTokens,
      contextWindow: pricing.contextWindow,
      contextFillPct,
      costUsd,
    };

    entries = [entry, ...entries].slice(0, config.maxEntries);
    saveLedger();
    broadcast('entry:created', entry);
    void maybePostToRelay(entry, Boolean(entry.guardrailTriggered));
    return entry;
  }

  function recordAlert(channel: string, reason: string, blocked: boolean): GuardrailAlert {
    const alert: GuardrailAlert = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      channel,
      reason,
      blocked,
    };
    alerts = [alert, ...alerts].slice(0, 200);
    saveLedger();
    broadcast('alert:created', alert);
    return alert;
  }

  loadLedger();

  const app = express();

  // Dashboard & Management APIs (JSON body parsed)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'tokenledger',
      entries: entries.length,
      alerts: alerts.length,
    });
  });

  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    sseClients.add(res);
    const ping = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(ping);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(ping);
      sseClients.delete(res);
    });
  });

  app.get('/api/ledger', (_req, res) => {
    res.json({ entries, alerts });
  });

  app.delete('/api/ledger', (_req, res) => {
    entries = [];
    alerts = [];
    saveLedger();
    broadcast('ledger:cleared', { clearedAt: new Date().toISOString() });
    res.json({ ok: true });
  });

  app.post('/api/ledger/simulate', express.json(), (req, res) => {
    const body = (req.body || {}) as Partial<{
      provider: LlmProvider;
      model: string;
      channel: string;
      agent: string;
      inputTokens: number;
      outputTokens: number;
      cacheReadTokens: number;
      durationMs: number;
    }>;

    const provider: LlmProvider = body.provider || 'anthropic';
    const model = body.model || 'claude-sonnet-4-20250514';
    const channel = body.channel || 'demo-feature';
    const agent = body.agent || 'Claude Code';

    const guardrailReason = evaluateGuardrails(channel);
    if (guardrailReason) {
      recordAlert(channel, guardrailReason, config.guardrails.enforceHardBlock);
      if (config.guardrails.enforceHardBlock) {
        return res.status(429).json({
          error: { message: guardrailReason, type: 'tokenledger_guardrail' },
        });
      }
    }

    const entry = recordEntry({
      provider,
      model,
      channel,
      agent,
      path: `/${provider}/v1/messages`,
      statusCode: 200,
      streaming: true,
      durationMs: Number(body.durationMs || 1850),
      inputTokens: Number(body.inputTokens ?? 24000),
      outputTokens: Number(body.outputTokens ?? 1450),
      cacheReadTokens: Number(body.cacheReadTokens ?? 16000),
      cacheWriteTokens: 0,
      guardrailTriggered: guardrailReason || undefined,
    });

    res.status(201).json({ entry });
  });

  app.get('/api/pricing', (_req, res) => {
    res.json({ pricing: pricingCatalog });
  });

  app.put('/api/pricing', express.json(), (req, res) => {
    const next = req.body?.pricing as PricingCatalog | undefined;
    if (!next || typeof next !== 'object') {
      return res.status(400).json({ error: '`pricing` object is required.' });
    }
    pricingCatalog = next;
    try {
      fs.writeFileSync(pricingFile, JSON.stringify(pricingCatalog, null, 2), 'utf8');
    } catch {
      // ignore if read-only in test
    }
    res.json({ pricing: pricingCatalog });
  });

  app.get('/api/config', (_req, res) => {
    res.json({
      guardrails: config.guardrails,
      relay: config.relay,
      upstreams: config.upstreams,
    });
  });

  app.patch('/api/config', express.json(), (req, res) => {
    if (req.body?.guardrails && typeof req.body.guardrails === 'object') {
      config.guardrails = { ...config.guardrails, ...req.body.guardrails };
    }
    if (req.body?.relay && typeof req.body.relay === 'object') {
      config.relay = { ...config.relay, ...req.body.relay };
    }
    broadcast('config:updated', { guardrails: config.guardrails, relay: config.relay });
    res.json({ guardrails: config.guardrails, relay: config.relay });
  });

  // Transparent LLM Proxy Handler
  async function handleProxy(
    req: Request,
    res: Response,
    provider: LlmProvider,
    channel: string,
    targetPath: string
  ) {
    const startMs = Date.now();
    const resolvedChannel =
      (req.headers['x-relay-channel'] as string | undefined)?.trim() || channel || 'general';
    const resolvedAgent =
      (req.headers['x-relay-agent'] as string | undefined)?.trim() || `${provider}-client`;

    const guardrailReason = evaluateGuardrails(resolvedChannel);
    if (guardrailReason) {
      recordAlert(resolvedChannel, guardrailReason, config.guardrails.enforceHardBlock);
      if (config.guardrails.enforceHardBlock) {
        return res.status(429).json({
          error: {
            message: `TokenLedger Guardrail: ${guardrailReason}`,
            type: 'tokenledger_guardrail',
          },
        });
      }
    }

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : req.body && typeof req.body === 'object'
        ? Buffer.from(JSON.stringify(req.body))
        : undefined;

    let reqModel = provider === 'ollama' ? 'ollama-local' : `${provider}-unknown`;
    let isStreaming = false;

    if (rawBody && rawBody.length > 0) {
      try {
        const parsedReq = JSON.parse(rawBody.toString('utf8')) as Record<string, any>;
        if (typeof parsedReq.model === 'string') reqModel = parsedReq.model;
        if (parsedReq.stream === true) isStreaming = true;
      } catch {
        // non-JSON body
      }
    }

    const upstreamBase = config.upstreams[provider].replace(/\/+$/, '');
    const queryIdx = req.originalUrl.indexOf('?');
    const querySuffix = queryIdx >= 0 ? req.originalUrl.slice(queryIdx) : '';
    const upstreamUrl = `${upstreamBase}${targetPath}${querySuffix}`;

    const forwardHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      const lower = key.toLowerCase();
      if (
        lower === 'host' ||
        lower === 'content-length' ||
        lower === 'connection' ||
        lower.startsWith('x-relay-')
      ) {
        continue;
      }
      if (typeof value === 'string') {
        forwardHeaders[key] = value;
      } else if (Array.isArray(value)) {
        forwardHeaders[key] = value.join(', ');
      }
    }

    try {
      const upstreamRes = await fetch(upstreamUrl, {
        method: req.method,
        headers: forwardHeaders,
        body:
          req.method !== 'GET' && req.method !== 'HEAD' && rawBody
            ? new Uint8Array(rawBody)
            : undefined,
      });

      res.status(upstreamRes.status);
      upstreamRes.headers.forEach((val, key) => {
        const lower = key.toLowerCase();
        if (lower === 'content-encoding' || lower === 'content-length' || lower === 'transfer-encoding') {
          return;
        }
        res.setHeader(key, val);
      });

      const contentType = upstreamRes.headers.get('content-type') || '';
      const sseResponse = isStreaming || contentType.includes('text/event-stream');

      if (sseResponse && upstreamRes.body) {
        const reader = upstreamRes.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            res.write(Buffer.from(value));
            if (sseBuffer.length < 256_000) {
              sseBuffer += decoder.decode(value, { stream: true });
            }
          }
        }
        res.end();

        const usage = extractUsageFromSseText(provider, sseBuffer);
        recordEntry({
          provider,
          model: usage.model || reqModel,
          channel: resolvedChannel,
          agent: resolvedAgent,
          path: targetPath,
          statusCode: upstreamRes.status,
          streaming: true,
          durationMs: Date.now() - startMs,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          cacheReadTokens: usage.cacheReadTokens,
          cacheWriteTokens: usage.cacheWriteTokens,
          guardrailTriggered: guardrailReason || undefined,
        });
      } else {
        const buf = Buffer.from(await upstreamRes.arrayBuffer());
        res.send(buf);

        let usage: ParsedUsage = {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
        };
        try {
          const json = JSON.parse(buf.toString('utf8'));
          usage = extractUsageFromJson(provider, json);
        } catch {
          // non-JSON response
        }

        recordEntry({
          provider,
          model: usage.model || reqModel,
          channel: resolvedChannel,
          agent: resolvedAgent,
          path: targetPath,
          statusCode: upstreamRes.status,
          streaming: false,
          durationMs: Date.now() - startMs,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          cacheReadTokens: usage.cacheReadTokens,
          cacheWriteTokens: usage.cacheWriteTokens,
          guardrailTriggered: guardrailReason || undefined,
        });
      }
    } catch (err) {
      res.status(502).json({
        error: {
          message: `TokenLedger upstream proxy error (${provider}): ${(err as Error).message}`,
          type: 'tokenledger_upstream_error',
        },
      });
    }
  }

  const rawParser = express.raw({ type: '*/*', limit: '10mb' });
  const providers: LlmProvider[] = ['anthropic', 'openai', 'gemini', 'ollama'];

  // Channel-prefixed proxy routes: /c/:channel/:provider/*
  app.all('/c/:channel/:provider/*', rawParser, (req, res) => {
    const provider = req.params.provider as LlmProvider;
    if (!providers.includes(provider)) {
      return res.status(404).json({ error: `Unknown provider: ${provider}` });
    }
    const prefix = `/c/${req.params.channel}/${provider}`;
    const restPath = req.path.startsWith(prefix) ? req.path.slice(prefix.length) || '/' : req.path;
    void handleProxy(req, res, provider, req.params.channel, restPath);
  });

  // Direct provider proxy routes: /:provider/*
  for (const provider of providers) {
    app.all(`/${provider}/*`, rawParser, (req, res) => {
      const prefix = `/${provider}`;
      const restPath = req.path.startsWith(prefix) ? req.path.slice(prefix.length) || '/' : req.path;
      void handleProxy(req, res, provider, 'general', restPath);
    });
  }

  return app;
}

async function startServer() {
  const config = loadConfig();
  const app = createApiApp();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(config.port, config.host, () => {
    console.log(`TokenLedger listening on http://localhost:${config.port}`);
  });
}

if (process.env.VITEST !== 'true' && process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().catch((err) => {
    console.error('Failed to start TokenLedger server:', err);
    process.exit(1);
  });
}
