export type LlmProvider = 'anthropic' | 'openai' | 'gemini' | 'ollama';

export interface ModelPricing {
  provider: LlmProvider;
  inputPer1M: number;
  outputPer1M: number;
  cacheReadPer1M?: number;
  cacheWritePer1M?: number;
  contextWindow: number;
}

export type PricingCatalog = Record<string, ModelPricing>;

export interface GuardrailConfig {
  hourlyBudgetUsd: number;
  channelBudgetUsd: number;
  loopWindowSeconds: number;
  loopMaxRequests: number;
  enforceHardBlock: boolean;
}

export interface RelayBridgeConfig {
  enabled: boolean;
  url: string;
  postEveryNRequests: number;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  provider: LlmProvider;
  model: string;
  channel: string;
  agent: string;
  path: string;
  statusCode: number;
  streaming: boolean;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  totalTokens: number;
  contextWindow: number;
  contextFillPct: number;
  costUsd: number;
  guardrailTriggered?: string;
}

export interface GuardrailAlert {
  id: string;
  timestamp: string;
  channel: string;
  reason: string;
  blocked: boolean;
}

export type TokenLedgerTab = 'overview' | 'channels' | 'models' | 'guardrails' | 'setup';

export interface ChannelCostRollup {
  channel: string;
  agents: string[];
  models: string[];
  requests: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheHitPct: number;
  avgContextFillPct: number;
  maxContextFillPct: number;
  totalCostUsd: number;
  avgDurationMs: number;
  lastActiveAt: string;
}

export interface ModelCostRollup {
  model: string;
  provider: LlmProvider;
  requests: number;
  totalTokens: number;
  cacheHitPct: number;
  avgContextFillPct: number;
  totalCostUsd: number;
  avgCostPerRequestUsd: number;
}
