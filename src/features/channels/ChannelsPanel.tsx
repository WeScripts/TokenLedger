import type { LedgerEntry } from '../../types';
import { computeChannelRollups, formatUsd } from '../../lib/cost';
import { Badge, Card } from '../../components/ui';

export function ChannelsPanel({ entries }: { entries: LedgerEntry[] }) {
  const rollups = computeChannelRollups(entries);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Cost by Channel ({rollups.length})
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Compare total spend, cache efficiency, and context growth across concurrent tasks.
        </p>
      </div>

      <Card className="overflow-hidden">
        {rollups.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No channel data yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Channel</th>
                  <th className="px-4 py-2.5 font-medium">Agents & Models</th>
                  <th className="px-4 py-2.5 font-medium">Requests</th>
                  <th className="px-4 py-2.5 font-medium">Total Tokens</th>
                  <th className="px-4 py-2.5 font-medium">Cache Hit</th>
                  <th className="px-4 py-2.5 font-medium">Max Context</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rollups.map((ch) => (
                  <tr key={ch.channel} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      #{ch.channel}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800 dark:text-slate-200">{ch.agents.join(', ')}</div>
                      <div className="font-mono text-[11px] text-slate-400">{ch.models.join(', ')}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">{ch.requests}</td>
                    <td className="px-4 py-3 font-mono">{ch.totalTokens.toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-indigo-600 dark:text-indigo-400">
                      {ch.cacheHitPct}%
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {ch.maxContextFillPct}%
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatUsd(ch.totalCostUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
