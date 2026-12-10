# Contributing to TokenLedger

Thank you for your interest in **TokenLedger**!

## Development Setup

```bash
git clone https://github.com/WeScripts/TokenLedger.git
cd TokenLedger
npm install
npm run dev
```

Open `http://localhost:3050` in your browser.

## Verification Checklist

Before opening a pull request, run:

```bash
npm run lint
npm test
npm run build
```

## Guidelines

- Keep proxy streaming zero-buffering so upstream tokens reach agents immediately.
- Never log or persist upstream `Authorization` or `x-api-key` headers.
- Add Vitest unit or Supertest integration tests for new usage parsers, cost math, or guardrails.
