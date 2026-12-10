import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, Card } from '../../components/ui';

export function SetupPanel() {
  const [channel, setChannel] = useState('feature-work');
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3050';
  const cleanChannel = channel.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-') || 'general';

  const snippet = `# Route any coding agent or SDK through TokenLedger for #${cleanChannel}

# Anthropic / Claude Code
export ANTHROPIC_BASE_URL="${origin}/c/${cleanChannel}/anthropic"

# OpenAI / Codex / Cursor
export OPENAI_BASE_URL="${origin}/c/${cleanChannel}/openai/v1"

# Gemini API
export GEMINI_API_BASE="${origin}/c/${cleanChannel}/gemini"

# Local Ollama
export OLLAMA_HOST="${origin}/c/${cleanChannel}/ollama"`;

  async function copySnippet() {
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Proxy Setup Snippets
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Point your coding agents at TokenLedger using standard <code className="font-mono">BASE_URL</code> environment variables.
        </p>
      </div>

      <Card className="space-y-3 p-4">
        <label className="block max-w-xs text-xs">
          <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">
            Channel Slug (#channel)
          </span>
          <input
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </label>

        <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
          {snippet}
        </pre>

        <div className="flex justify-end">
          <Button variant="primary" onClick={copySnippet}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy Env Vars'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
