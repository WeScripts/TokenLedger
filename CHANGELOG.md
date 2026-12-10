# Changelog

All notable changes to **TokenLedger** are documented in this file.

## [1.1.0] - 2026-12-10

### Added
- Stream filtering and search bar in the Overview tab (`agent`, `#channel`, `provider`, and free-text query).
- Multi-agent demo simulator (`scripts/simulate-ledger.ts`, `npm run simulate`) seeding Anthropic, OpenAI, Gemini, and Ollama requests.
- Cross-platform `start.bat` and `start.sh` launchers supporting custom ports and `dev` mode.
- GitHub Actions CI workflow (`.github/workflows/ci.yml`), `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, and `.editorconfig`.
- Export unit tests (`src/lib/export.test.ts`).

## [1.0.0] - 2026-12-10

### Added
- Transparent streaming HTTP proxy (`server.ts`) for Anthropic, OpenAI, Gemini, and Ollama.
- Channel/agent attribution via `/c/<channel>/<provider>/*` or `x-relay-channel` / `x-relay-agent` headers.
- Burn-rate (`$/hr`, `tokens/min`), cache hit %, and context-window fill % analytics.
- Configurable spend caps and rapid-fire loop guardrails with optional Relay auto-bridge.
- Zero-dependency Markdown, CSV, JSON, and PKZIP exports.
