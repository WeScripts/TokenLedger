import { Suspense, lazy, useEffect, useState } from 'react';
import {
  Activity,
  Coins,
  Cpu,
  Download,
  FileText,
  Layers,
  Moon,
  Pause,
  Play,
  ShieldAlert,
  Sun,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { TokenLedgerTab } from './types';
import { useLedgerStream } from './hooks/useLedgerStream';
import { buildLedgerMarkdown, buildLedgerZip, triggerDownload } from './lib/export';
import { Button } from './components/ui';
import { OverviewPanel } from './features/overview/OverviewPanel';

const ChannelsPanel = lazy(() =>
  import('./features/channels/ChannelsPanel').then((m) => ({ default: m.ChannelsPanel }))
);
const ModelsPanel = lazy(() =>
  import('./features/models/ModelsPanel').then((m) => ({ default: m.ModelsPanel }))
);
const GuardrailsPanel = lazy(() =>
  import('./features/guardrails/GuardrailsPanel').then((m) => ({ default: m.GuardrailsPanel }))
);
const SetupPanel = lazy(() =>
  import('./features/setup/SetupPanel').then((m) => ({ default: m.SetupPanel }))
);

function parseTab(): TokenLedgerTab {
  if (typeof window === 'undefined') return 'overview';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (raw === 'channels' || raw === 'models' || raw === 'guardrails' || raw === 'setup') {
    return raw;
  }
  return 'overview';
}

export default function App() {
  const {
    entries,
    alerts,
    pricing,
    guardrails,
    relay,
    loading,
    connected,
    paused,
    queuedCount,
    togglePaused,
    simulateRequest,
    clearLedger,
    saveConfig,
    savePricing,
  } = useLedgerStream();

  const [tab, setTab] = useState<TokenLedgerTab>(parseTab);
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const onHash = () => setTab(parseTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (next: TokenLedgerTab) => {
    setTab(next);
    window.location.hash = `#/${next}`;
  };

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('tokenledger_theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex h-13 w-full items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
              <Coins className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight">TokenLedger</span>

            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${
                connected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              {connected ? 'Proxy SSE Live' : 'Connecting'}
            </span>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                ['overview', 'Overview', Activity],
                ['channels', 'Channels', Layers],
                ['models', 'Models', Cpu],
                ['guardrails', 'Guardrails', ShieldAlert],
                ['setup', 'Setup', Terminal],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigate(key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  tab === key
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <Button onClick={togglePaused} className="max-sm:hidden">
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? `Paused (${queuedCount})` : 'Live'}
            </Button>
            <Button
              onClick={() =>
                triggerDownload(
                  'tokenledger-report.md',
                  buildLedgerMarkdown(entries),
                  'text/markdown;charset=utf-8'
                )
              }
              className="max-md:hidden"
            >
              <FileText className="h-3.5 w-3.5" />
              MD
            </Button>
            <Button
              onClick={() =>
                triggerDownload(
                  'tokenledger-bundle.zip',
                  buildLedgerZip(entries),
                  'application/zip'
                )
              }
              className="max-md:hidden"
            >
              <Download className="h-3.5 w-3.5" />
              ZIP
            </Button>
            {entries.length > 0 && (
              <Button
                onClick={() => {
                  if (window.confirm('Clear all TokenLedger entries?')) {
                    void clearLedger();
                  }
                }}
                title="Clear ledger"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
              </Button>
            )}
            <Button onClick={toggleTheme} title="Toggle theme">
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl p-4 sm:p-5">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading TokenLedger...</div>
        ) : (
          <>
            {tab === 'overview' && (
              <OverviewPanel
                entries={entries}
                alerts={alerts}
                onSimulate={() => void simulateRequest()}
              />
            )}
            <Suspense
              fallback={
                <div className="py-12 text-center text-xs text-slate-500">Loading view...</div>
              }
            >
              {tab === 'channels' && <ChannelsPanel entries={entries} />}
              {tab === 'models' && (
                <ModelsPanel entries={entries} pricing={pricing} onSavePricing={savePricing} />
              )}
              {tab === 'guardrails' && (
                <GuardrailsPanel
                  guardrails={guardrails}
                  relay={relay}
                  alerts={alerts}
                  onSaveConfig={saveConfig}
                />
              )}
              {tab === 'setup' && <SetupPanel />}
            </Suspense>
          </>
        )}
      </main>
    </div>
  );
}
