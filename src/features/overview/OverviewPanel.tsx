import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Flame, Gauge, Layers, Play, Search, X, Zap } from 'lucide-react';
import type { GuardrailAlert, LedgerEntry, LlmProvider } from '../../types';
import { computeBurnRateSummary, formatUsd } from '../../lib/cost';
import { Badge, Button, Card } from '../../components/ui';

export function OverviewPanel({
  entries,
  alerts,
  onSimulate,
}: {
  entries: LedgerEntry[];
  alerts: GuardrailAlert[];
  onSimulate: () => void;
}) {
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState<LlmProvider | 'all'>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');

  const uniqueChannels = useMemo(
    () => Array.from(new Set(entries.map((e) => e.channel))).sort(),
    [entries]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (providerFilter !== 'all' && e.provider !== providerFilter) return false;
      if (channelFilter !== 'all' && e.channel !== channelFilter) return false;
      if (q) {
        const hay = `${e.channel} ${e.agent} ${e.provider} ${e.model}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, providerFilter, channelFilter, search]);

  const summary = computeBurnRateSummary(filteredEntries);

  const providerTotals = useMemo(() => {
    const map = new Map<LlmProvider, { count: number; cost: number }>();
    for (const e of entries) {
      const curr = map.get(e.provider) || { count: 0, cost: 0 };
      curr.count += 1;
      curr.cost += e.costUsd;
      map.set(e.provider, curr);
    }
    return Array.from(map.entries());
  }, [entries]);

  const chartData = [...filteredEntries]
    .slice(0, 20)
    .reverse()
    .map((e, idx) => ({
      idx: `#${idx + 1}`,
      cost: Number((e.costUsd * 100).toFixed(3)),
      tokens: e.totalTokens,
      model: e.model,
    }));

  const hasFilters =
    providerFilter !== 'all' || channelFilter !== 'all' || search.trim().length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Live Burn-Rate & Proxy Stream
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time token spend, cache hit efficiency, and context-window saturation across all proxied agents.
          </p>
        </div>
        <Button variant="primary" onClick={onSimulate}>
          <Play className="h-3.5 w-3.5" />
          Simulate Request
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by agent, #channel, or model..."
            className="h-8.5 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value as LlmProvider | 'all')}
          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="all">All providers</option>
          <option value="anthropic">Anthropic</option>
          <option value="openai">OpenAI</option>
          <option value="gemini">Gemini</option>
          <option value="ollama">Ollama</option>
        </select>

        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="all">All channels</option>
          {uniqueChannels.map((ch) => (
            <option key={ch} value={ch}>
              #{ch}
            </option>
          ))}
        </select>

        {hasFilters && (
          <Button
            onClick={() => {
              setSearch('');
              setProviderFilter('all');
              setChannelFilter('all');
            }}
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </Button>
        )}
      </div>

      {/* Provider Breakdown Chips */}
      {providerTotals.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {providerTotals.map(([prov, info]) => (
            <button
              key={prov}
              type="button"
              onClick={() => setProviderFilter((p) => (p === prov ? 'all' : prov))}
              className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                providerFilter === prov
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <span className="font-mono font-semibold uppercase">{prov}</span>
              <span className="text-slate-400">·</span>
              <span>{info.count} req</span>
              <span className="font-mono font-semibold">{formatUsd(info.cost)}</span>
            </button>
          ))}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Burn Rate (1h)</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
            {formatUsd(summary.hourlyBurnRateUsd)}/hr
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {Math.round(summary.tokensPerMinute).toLocaleString()} tok/min
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Spend</span>
            <Zap className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
            {formatUsd(summary.totalSpendUsd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {summary.totalRequests} requests · {summary.totalTokens.toLocaleString()} tok
          </div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Cache Hit Ratio</span>
            <Layers className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
            {summary.cacheHitPct}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Prompt cache savings</div>
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Avg Context Fill</span>
            <Gauge className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
            {summary.avgContextFillPct}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {alerts.length} guardrail alert{alerts.length === 1 ? '' : 's'}
          </div>
        </Card>
      </div>

      {/* Cost per Request Chart */}
      {chartData.length > 0 && (
        <Card className="p-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Recent Request Cost (cents ¢)
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="idx" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="cost" name="Cost (¢)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Live Request Log */}
      <Card className="overflow-hidden">
        {filteredEntries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {entries.length === 0 ? (
              <>
                No proxied LLM requests yet. Point an agent to{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                  http://localhost:3050
                </code>{' '}
                or click <strong>Simulate Request</strong>.
              </>
            ) : (
              'No requests match the current filters.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Channel / Agent</th>
                  <th className="px-4 py-2.5 font-medium">Provider · Model</th>
                  <th className="px-4 py-2.5 font-medium">Tokens (In / Out / Cache)</th>
                  <th className="px-4 py-2.5 font-medium">Context Fill</th>
                  <th className="px-4 py-2.5 font-medium">Latency</th>
                  <th className="px-4 py-2.5 text-right font-medium">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredEntries.slice(0, 50).map((e) => {
                  const ctxClass =
                    e.contextFillPct >= 90
                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      : e.contextFillPct >= 75
                        ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';

                  return (
                    <tr key={e.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => setChannelFilter(e.channel)}
                          className="font-mono font-semibold text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
                        >
                          #{e.channel}
                        </button>
                        <div className="text-[11px] text-slate-500">{e.agent}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] uppercase dark:bg-slate-800">
                          {e.provider}
                        </span>{' '}
                        <span className="font-mono text-slate-700 dark:text-slate-200">{e.model}</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300">
                        {e.inputTokens.toLocaleString()} / {e.outputTokens.toLocaleString()} /{' '}
                        <span className="text-indigo-600 dark:text-indigo-400">
                          {e.cacheReadTokens.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge className={ctxClass}>{e.contextFillPct}%</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">
                        {(e.durationMs / 1000).toFixed(2)}s
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {formatUsd(e.costUsd)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
