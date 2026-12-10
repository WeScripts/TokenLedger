# TokenLedger — Local LLM Cost & Burn-Rate Proxy

[![CI](https://github.com/WeScripts/TokenLedger/actions/workflows/ci.yml/badge.svg)](https://github.com/WeScripts/TokenLedger/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)

A local, transparent HTTP proxy and telemetry dashboard for **Anthropic**, **OpenAI**, **Gemini**, and **Ollama** APIs. Tracks live `$/hour` burn rate, context-window fill %, prompt cache hit ratio, and per-`#channel` spend—with runaway loop guardrails and optional **Relay** integration.

## Key Features

- **Zero-Latency Streaming Proxy (`:3050`)**: Tees SSE/JSON responses from Anthropic, OpenAI, Gemini, and Ollama while parsing token usage on the fly.
- **Channel & Agent Attribution**: Isolate concurrent AI coding sessions via path prefix (`/c/<channel>/<provider>/...`) or `x-relay-channel` / `x-relay-agent` headers.
- **Live Filtering & Provider Breakdown**: Filter the stream and KPIs by `provider`, `#channel`, `agent`, or model search.
- **Burn-Rate, Context Fill & Cache Metrics**: Live `$/hr` burn rate, `tokens/min`, prompt cache hit %, and context-window saturation warnings (`>=75%` amber, `>=90%` red).
- **Guardrails & Circuit Breakers**: Configurable hourly/channel USD caps and rapid-fire loop detection (soft alert or HTTP `429` block).
- **Optional Relay Auto-Bridge**: Periodically posts cost and token summaries to a running **[Relay](https://github.com/WeScripts/Relay)** instance (`POST /api/posts`).
- **Zero-Dependency Exports**: Instant client-side Markdown (`.md`), CSV, JSON, and PKZIP (`.zip`) reports.

## Quick Start

```bash
git clone https://github.com/WeScripts/TokenLedger.git
cd TokenLedger
npm install
npm run dev
```

Open **`http://localhost:3050`** in your browser, then point any coding agent at the proxy:

```bash
export ANTHROPIC_BASE_URL="http://localhost:3050/c/my-task/anthropic"
export OPENAI_BASE_URL="http://localhost:3050/c/my-task/openai/v1"
export GEMINI_API_BASE="http://localhost:3050/c/my-task/gemini"
export OLLAMA_HOST="http://localhost:3050/c/my-task/ollama"
```

### Windows & Linux / macOS Launchers

- **Windows**: `start.bat` (or `start.bat dev`, `start.bat 4000`)
- **Linux / macOS**: `chmod +x start.sh && ./start.sh` (or `./start.sh dev`)

### Try the Demo Simulator

Seed 5 realistic multi-provider requests (Anthropic, OpenAI, Gemini, Ollama) into `localhost:3050`:

```bash
npm run simulate
```

## Companion Open-Source Tools

- **[Relay](https://github.com/WeScripts/Relay)** — Protocol-driven AI coding agent monitor, real-time step journal, SSE stream, and velocity dashboard.
- **[Relay-MCP](https://github.com/WeScripts/Relay-MCP)** — Native Model Context Protocol (`stdio`) bridge for Relay.
- **[Checkpoint](https://github.com/WeScripts/Checkpoint)** — Two-way human-in-the-loop approval and gate inbox for AI coding agents.

## Verification

```bash
npm run lint
npm test
npm run build
```

## Contributing & Security

- Read [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and PR guidelines.
- Review [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
