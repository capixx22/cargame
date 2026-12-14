#!/bin/bash
# One entrypoint for every target. Installs the web dependencies if they are
# missing, fetches the pinned tools into a cache outside the project, and keeps
# build staging in $ELSEWHERE_BUILD so the project folder stays small.
#
#   bash scripts/build-all.sh              # every target
#   bash scripts/build-all.sh linux-classic # one desktop target
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

say() { printf '\033[1m%s\033[0m\n' "$*"; }

if ! command -v bun >/dev/null 2>&1; then
  cat >&2 <<'EOF'
Bun is needed to install dependencies and build the web bundle.

  curl -fsSL https://bun.sh/install | bash
  exec $SHELL
EOF
  exit 1
fi

# A fresh unzip has no node_modules, so tsc would be missing.
if [ ! -x node_modules/.bin/tsc ]; then
  say "Installing web dependencies"
  bun install --frozen-lockfile || bun install
fi

say "Fetching build tools"
bash scripts/fetch-tools.sh

say "Building the web bundle"
bun run build

say "Building the APKs"
bash scripts/build-apk.sh

say "Building the desktop artifacts"
bash scripts/build-desktop.sh "${1:-all}"

if [ -f scripts/build-j2me.sh ]; then
  say "Building the Nokia N73 build"
  bash scripts/build-j2me.sh >/dev/null
fi

OUT="${ELSEWHERE_OUT:-$ROOT/release}"
( cd "$OUT" && sha256sum *.apk *.zip *.AppImage *.tar.gz *.jar > SHA256SUMS.txt )

echo
say "Artifacts in $OUT:"
ls -lh "$OUT" | grep -E '\.(apk|zip|AppImage|tar\.gz|jar|jad|txt)$' | sed 's/^/  /'
