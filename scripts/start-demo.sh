#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi
: "${PORT:=3000}"

if [[ -z "${META_APP_ID:-}" || -z "${META_APP_SECRET:-}" || -z "${META_REDIRECT_URI:-}" || -z "${SESSION_SECRET:-}" ]]; then
  echo "Missing META_APP_ID, META_APP_SECRET, META_REDIRECT_URI, or SESSION_SECRET." >&2
  echo "Load them from a local .env file before starting the review demo." >&2
  exit 2
fi

node src/server.js &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null; then break; fi
  sleep 1
done

if ! curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null; then
  echo "Local server did not become healthy." >&2
  exit 1
fi

echo "Local server is healthy on port ${PORT}."
echo "Starting temporary HTTPS tunnel; copy the printed URL into META_REDIRECT_URI and Meta OAuth settings."
npx --yes localtunnel --port "${PORT}"
