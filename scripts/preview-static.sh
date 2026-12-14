#!/bin/bash
# Serve the built game for previewing when the Vite dev server cannot take the
# port (a stale listener makes `vp dev` fall through to 3001, 3002, ...).
#
#   bash scripts/preview-static.sh
#
# Builds the bundle, copies the Classic build next to it so /light/ resolves,
# and serves the result on $PORT (default 3000).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
PORT="${PORT:-3000}"

bun run build
rm -rf dist/light
cp -r light dist/light

echo "Serving $ROOT/dist on http://0.0.0.0:$PORT"
exec python3 -m http.server "$PORT" --bind 0.0.0.0 --directory dist
