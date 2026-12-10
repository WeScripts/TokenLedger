import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  GuardrailAlert,
  GuardrailConfig,
  LedgerEntry,
  LlmProvider,
  PricingCatalog,
  RelayBridgeConfig,
} from '../types';

export function useLedgerStream() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [alerts, setAlerts] = useState<GuardrailAlert[]>([]);
  const [pricing, setPricing] = useState<PricingCatalog>({});
  const [guardrails, setGuardrails] = useState<GuardrailConfig>({
    hourlyBudgetUsd: 10,
    channelBudgetUsd: 5,
    loopWindowSeconds: 60,
    loopMaxRequests: 15,
    enforceHardBlock: false,
  });
  const [relay, setRelay] = useState<RelayBridgeConfig>({
    enabled: false,
    url: 'http://localhost:3045',
    postEveryNRequests: 5,
  });

  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [paused, setPaused] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const queuedEntriesRef = useRef<LedgerEntry[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ledgerRes, pricingRes, configRes] = await Promise.all([
        fetch('/api/ledger'),
        fetch('/api/pricing'),
        fetch('/api/config'),
      ]);
      if (ledgerRes.ok) {
        const data = (await ledgerRes.json()) as {
          entries: LedgerEntry[];
          alerts: GuardrailAlert[];
        };
        setEntries(data.entries || []);
        setAlerts(data.alerts || []);
      }
      if (pricingRes.ok) {
        const pData = (await pricingRes.json()) as { pricing: PricingCatalog };
        setPricing(pData.pricing || {});
      }
      if (configRes.ok) {
        const cData = (await configRes.json()) as {
          guardrails: GuardrailConfig;
          relay: RelayBridgeConfig;
        };
        if (cData.guardrails) setGuardrails(cData.guardrails);
        if (cData.relay) setRelay(cData.relay);
      }
    } catch {
      // ignore offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource('/api/stream');

    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener('entry:created', (evt) => {
      try {
        const entry = JSON.parse((evt as MessageEvent).data) as LedgerEntry;
        if (pausedRef.current) {
          queuedEntriesRef.current = [entry, ...queuedEntriesRef.current];
          setQueuedCount(queuedEntriesRef.current.length);
          return;
        }
        setEntries((prev) => [entry, ...prev.filter((e) => e.id !== entry.id)]);
      } catch {
        // ignore
      }
    });

    es.addEventListener('alert:created', (evt) => {
      try {
        const alert = JSON.parse((evt as MessageEvent).data) as GuardrailAlert;
        setAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)]);
      } catch {
        // ignore
      }
    });

    es.addEventListener('ledger:cleared', () => {
      setEntries([]);
      setAlerts([]);
      queuedEntriesRef.current = [];
      setQueuedCount(0);
    });

    return () => {
      es.close();
      setConnected(false);
    };
  }, []);

  const togglePaused = useCallback(() => {
    setPaused((prev) => {
      const next = !prev;
      if (!next && queuedEntriesRef.current.length > 0) {
        const pending = queuedEntriesRef.current;
        queuedEntriesRef.current = [];
        setQueuedCount(0);
        setEntries((curr) => [...pending, ...curr]);
      }
      return next;
    });
  }, []);

  const simulateRequest = useCallback(
    async (payload?: {
      provider?: LlmProvider;
      model?: string;
      channel?: string;
      agent?: string;
    }) => {
      const res = await fetch('/api/ledger/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {}),
      });
      return res;
    },
    []
  );

  const clearLedger = useCallback(async () => {
    await fetch('/api/ledger', { method: 'DELETE' });
    setEntries([]);
    setAlerts([]);
  }, []);

  const saveConfig = useCallback(
    async (next: { guardrails?: Partial<GuardrailConfig>; relay?: Partial<RelayBridgeConfig> }) => {
      const res = await fetch('/api/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          guardrails: GuardrailConfig;
          relay: RelayBridgeConfig;
        };
        setGuardrails(data.guardrails);
        setRelay(data.relay);
      }
    },
    []
  );

  const savePricing = useCallback(async (nextPricing: PricingCatalog) => {
    const res = await fetch('/api/pricing', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pricing: nextPricing }),
    });
    if (res.ok) {
      const data = (await res.json()) as { pricing: PricingCatalog };
      setPricing(data.pricing);
    }
  }, []);

  return {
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
  };
}
