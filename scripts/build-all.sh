#!/bin/bash
# One entrypoint for every target. Tools are fetched into a cache outside the
# project and staging happens in $ELSEWHERE_BUILD so the workspace stays small.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

scripts/fetch-tools.sh
bun run build
scripts/build-apk.sh
scripts/build-desktop.sh "${1:-all}"
