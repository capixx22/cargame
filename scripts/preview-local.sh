#!/bin/bash
# Preview entrypoint.
#
# The dev server is started on an internal port and relayed to $PORT over IPv4,
# because this sandbox keeps dead IPv6 listeners on 3000-3002 that Vite cannot
# bind. Everything the browser sees is still the real Vite dev server with HMR.
set -u

PORT="${PORT:-3000}"
UPSTREAM="${ELSEWHERE_UPSTREAM_PORT:-3011}"
LOG="${TMPDIR:-/tmp}/elsewhere-preview.log"

cleanup() {
  [ -n "${VITE_PID:-}" ] && kill "$VITE_PID" 2>/dev/null
  [ -n "${PROXY_PID:-}" ] && kill "$PROXY_PID" 2>/dev/null
}
trap cleanup EXIT INT TERM

vp dev --port "$UPSTREAM" --strictPort --host 127.0.0.1 >"$LOG" 2>&1 &
VITE_PID=$!

for _ in $(seq 1 60); do
  if curl -sf -m 2 -o /dev/null "http://127.0.0.1:$UPSTREAM/"; then
    break
  fi
  if ! kill -0 "$VITE_PID" 2>/dev/null; then
    echo "dev server exited early; see $LOG" >&2
    tail -20 "$LOG" >&2
    exit 1
  fi
  sleep 0.5
done

python3 scripts/preview-proxy.py "$PORT" "$UPSTREAM" >/dev/null 2>&1 &
PROXY_PID=$!
wait "$PROXY_PID"
