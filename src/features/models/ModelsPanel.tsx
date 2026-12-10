import { useState } from 'react';
import { Save } from 'lucide-react';
import type { LedgerEntry, PricingCatalog } from '../../types';
import { computeModelRollups, formatUsd } from '../../lib/cost';
import { Button, Card } from '../../components/ui';

export function ModelsPanel({
  entries,
  pricing,
  onSavePricing,
}: {
  entries: LedgerEntry[];
  pricing: PricingCatalog;
  onSavePricing: (next: PricingCatalog) => Promise<void>;
}) {
  const rollups = computeModelRollups(entries);
  const [draft, setDraft] = useState<string>(() => JSON.stringify(pricing, null, 2));
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave() {
    setErrorMsg('');
    setSavedMsg('');
    try {
      const parsed = JSON.parse(draft) as PricingCatalog;
      await onSavePricing(parsed);
      setSavedMsg('Saved pricing.json');
      setTimeout(() => setSavedMsg(''), 2000);
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Model Efficiency & Pricing Catalog
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          See which model finishes tasks cheapest and customize per-1M token rates in{' '}
          <code className="font-mono">pricing.json</code>.
        </p>
      </div>

      <Card className="overflow-hidden">
        {rollups.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">No model usage recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Model</th>
                  <th className="px-4 py-2.5 font-medium">Provider</th>
                  <th className="px-4 py-2.5 font-medium">Requests</th>
                  <th className="px-4 py-2.5 font-medium">Avg / Req</th>
                  <th className="px-4 py-2.5 font-medium">Cache Hit</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rollups.map((m) => (
                  <tr key={m.model} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {m.model}
                    </td>
                    <td className="px-4 py-2.5 font-mono uppercase text-slate-500">{m.provider}</td>
                    <td className="px-4 py-2.5 font-mono">{m.requests}</td>
                    <td className="px-4 py-2.5 font-mono">{formatUsd(m.avgCostPerRequestUsd)}</td>
                    <td className="px-4 py-2.5 font-mono text-indigo-600 dark:text-indigo-400">
                      {m.cacheHitPct}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold">
                      {formatUsd(m.totalCostUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Editable pricing.json
          </span>
          <div className="flex items-center gap-2">
            {savedMsg && <span className="text-xs text-emerald-600">{savedMsg}</span>}
            {errorMsg && <span className="text-xs text-rose-600">{errorMsg}</span>}
            <Button variant="primary" onClick={handleSave}>
              <Save className="h-3.5 w-3.5" />
              Save Pricing
            </Button>
          </div>
        </div>
        <textarea
          rows={12}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
        />
      </Card>
    </div>
  );
}
