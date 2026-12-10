# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| 1.x | Yes |

## Built-In Protections

- **No Credential Persistence:** TokenLedger forwards `Authorization` / `x-api-key` headers directly to upstream providers in memory and never writes API keys or request/response bodies to `data/ledger.json`.
- **Local-First Binding:** Defaults to local usage; when exposing on a shared host, place behind a reverse proxy with authentication.

## Reporting a Vulnerability

Please report security issues privately via GitHub Security Advisories rather than opening a public issue.
