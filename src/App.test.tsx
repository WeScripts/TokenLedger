import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('TokenLedger App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('/api/ledger')) {
          return { ok: true, json: async () => ({ entries: [], alerts: [] }) };
        }
        if (url.includes('/api/pricing')) {
          return { ok: true, json: async () => ({ pricing: {} }) };
        }
        return {
          ok: true,
          json: async () => ({
            guardrails: {
              hourlyBudgetUsd: 10,
              channelBudgetUsd: 5,
              loopWindowSeconds: 60,
              loopMaxRequests: 15,
              enforceHardBlock: false,
            },
            relay: { enabled: false, url: 'http://localhost:3045', postEveryNRequests: 5 },
          }),
        };
      })
    );
  });

  it('renders TokenLedger header and overview tabs', async () => {
    render(<App />);
    expect(screen.getByText('TokenLedger')).toBeInTheDocument();
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(screen.getByText('Channels')).toBeInTheDocument();
    expect(screen.getByText('Guardrails')).toBeInTheDocument();
    expect(await screen.findByText('Live Burn-Rate & Proxy Stream')).toBeInTheDocument();
  });
});
