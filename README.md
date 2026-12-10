# TokenLedger — Local LLM Cost & Burn-Rate Proxy

A local, transparent HTTP proxy and telemetry dashboard for **Anthropic**, **OpenAI**, **Gemini**, and **Ollama** APIs. Tracks live `$/hour` burn rate, context-window fill %, prompt cache hit ratio, and per-`#channel` spend—with runaway loop guardrails and optional **Relay** integration.

## Features

- **Zero-Latency Streaming Proxy (`:3050`)**: Tees SSE/JSON responses from Anthropic, OpenAI, Gemini, and Ollama while parsing token usage on the fly.
- **Channel & Agent Attribution**: Isolate concurrent AI coding sessions via path prefix (`/c/<channel>/<provider>/...`) or `x-relay-channel` / `x-relay-agent` headers.
- **Burn-Rate, Context Fill & Cache Metrics**: Live `$/hr` burn rate, `tokens/min`, prompt cache hit %, and context-window saturation warnings.
- **Guardrails & Circuit Breakers**: Configurable hourly/channel USD caps and rapid-fire loop detection (soft alert or HTTP `429` block).
- **Optional Relay Auto-Bridge**: Periodically posts cost and token summaries to a running [Relay](https://github.com/WeScripts/Relay) instance (`POST /api/posts`).
- **Zero-Dependency Exports**: Instant client-side Markdown (`.md`), CSV, JSON, and PKZIP (`.zip`) reports.

## Quick Start

```bash
npm install
npm run dev
```

Open **`http://localhost:3050`** in your browser, then point any coding agent at the proxy:

```bash
export ANTHROPIC_BASE_URL="http://localhost:3050/c/my-task/anthropic"
export OPENAI_BASE_URL="http://localhost:3050/c/my-task/openai/v1"
```

## Verification

```bash
npm run lint
npm test
npm run build
```
