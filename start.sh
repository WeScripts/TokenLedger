#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install --no-audit --no-fund
fi

MODE="${1:-}"
PORT_ARG="${2:-}"

if [ "$MODE" = "dev" ]; then
  if [ -n "$PORT_ARG" ]; then
    export PORT="$PORT_ARG"
  fi
  echo "Starting TokenLedger in dev mode..."
  exec npm run dev
fi

if [ -n "$MODE" ]; then
  export PORT="$MODE"
fi

if [ ! -f "dist/index.html" ]; then
  echo "Building production bundle..."
  npm run build
fi

export NODE_ENV=production
echo "Starting TokenLedger in production mode..."
exec npx tsx server.ts
