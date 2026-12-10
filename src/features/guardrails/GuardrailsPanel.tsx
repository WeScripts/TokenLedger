import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Save, ShieldCheck } from 'lucide-react';
import type { GuardrailAlert, GuardrailConfig, RelayBridgeConfig } from '../../types';
import { Badge, Button, Card } from '../../components/ui';

export function GuardrailsPanel({
  guardrails,
  relay,
  alerts,
  onSaveConfig,
}: {
  guardrails: GuardrailConfig;
  relay: RelayBridgeConfig;
  alerts: GuardrailAlert[];
  onSaveConfig: (next: {
    guardrails?: Partial<GuardrailConfig>;
    relay?: Partial<RelayBridgeConfig>;
  }) => Promise<void>;
}) {
  const [gDraft, setGDraft] = useState(guardrails);
  const [rDraft, setRDraft] = useState(relay);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setGDraft(guardrails);
  }, [guardrails]);

  useEffect(() => {
    setRDraft(relay);
  }, [relay]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onSaveConfig({ guardrails: gDraft, relay: rDraft });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Budget Guardrails & Relay Bridge
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Prevent runaway agent loops with spend caps and optionally stream cost summaries to Relay.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Spend & Loop Limits
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="block">
              <span className="mb-1 block text-slate-500">Hourly Budget (USD)</span>
              <input
                type="number"
                step="0.5"
                value={gDraft.hourlyBudgetUsd}
                onChange={(e) =>
                  setGDraft({ ...gDraft, hourlyBudgetUsd: Number(e.target.value) })
                }
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-slate-500">Per-Channel Budget (USD)</span>
              <input
                type="number"
                step="0.5"
                value={gDraft.channelBudgetUsd}
                onChange={(e) =>
                  setGDraft({ ...gDraft, channelBudgetUsd: Number(e.target.value) })
                }
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-slate-500">Loop Window (seconds)</span>
              <input
                type="number"
                value={gDraft.loopWindowSeconds}
                onChange={(e) =>
                  setGDraft({ ...gDraft, loopWindowSeconds: Number(e.target.value) })
                }
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-slate-500">Max Requests / Window</span>
              <input
                type="number"
                value={gDraft.loopMaxRequests}
                onChange={(e) =>
                  setGDraft({ ...gDraft, loopMaxRequests: Number(e.target.value) })
                }
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={gDraft.enforceHardBlock}
              onChange={(e) => setGDraft({ ...gDraft, enforceHardBlock: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600"
            />
            Enforce hard HTTP 429 block when limit is exceeded (otherwise soft alert only)
          </label>
        </Card>

        <Card className="space-y-3 p-4">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Relay Auto-Bridge (Optional)
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rDraft.enabled}
              onChange={(e) => setRDraft({ ...rDraft, enabled: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600"
            />
            Auto-post cost & token summaries to Relay
          </label>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <label className="col-span-2 block">
              <span className="mb-1 block text-slate-500">Relay URL</span>
              <input
                value={rDraft.url}
                onChange={(e) => setRDraft({ ...rDraft, url: e.target.value })}
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-slate-500">Every N Reqs</span>
              <input
                type="number"
                min={1}
                value={rDraft.postEveryNRequests}
                onChange={(e) =>
                  setRDraft({ ...rDraft, postEveryNRequests: Number(e.target.value) })
                }
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            {saved && <span className="text-xs text-emerald-600">Settings saved!</span>}
            <Button type="submit" variant="primary">
              <Save className="h-3.5 w-3.5" />
              Save Settings
            </Button>
          </div>
        </Card>
      </form>

      <Card className="p-4">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          Recent Guardrail Alerts ({alerts.length})
        </div>
        {alerts.length === 0 ? (
          <div className="text-xs text-slate-500">No guardrail alerts triggered.</div>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {alerts.slice(0, 20).map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
              >
                <div>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    #{a.channel}
                  </span>{' '}
                  — {a.reason}
                </div>
                <Badge
                  className={
                    a.blocked
                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }
                >
                  {a.blocked ? 'Blocked (429)' : 'Soft Alert'}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
