#!/bin/bash
# Fetches the pinned, checksummed build tools into a cache OUTSIDE the project
# so the saved workspace stays small. A restored workspace can rebuild every
# artifact with this script.
#
#   scripts/fetch-tools.sh            # download whatever is missing
#   scripts/fetch-tools.sh --check    # report cache + remote URLs, change nothing
#
# Cache location: $ELSEWHERE_TOOLS (default ~/.cache/elsewhere-tools)
set -euo pipefail

TOOLS="${ELSEWHERE_TOOLS:-$HOME/.cache/elsewhere-tools}"
ZIPS="$TOOLS/zips"
SDK="$TOOLS/android-sdk"
MODE="${1:-install}"
mkdir -p "$ZIPS"

pin() { # name sha256 url
  echo "$1|$2|$3"
}

PINS=(
  "$(pin electron-win64.zip ad723ed7dad32f9459f7a9de1fd6d718cf713c4809c2431503bea62ce8f786e6 https://github.com/electron/electron/releases/download/v22.3.27/electron-v22.3.27-win32-x64.zip)"
  "$(pin electron-linux64.zip 631d8eb08098c48ce2b29421e74c69ac0312b1e42f445d8a805414ba1242bf3a https://github.com/electron/electron/releases/download/v22.3.27/electron-v22.3.27-linux-x64.zip)"
  "$(pin nwjs-win.zip 8519db921342789fe2a0d258653e5348f9b1c7afdf340a451872ae67585a4eb4 https://dl.nwjs.io/v0.12.3/nwjs-v0.12.3-win-ia32.zip)"
  "$(pin nwjs-linux.tar.gz cfeb2e969ff4fd2e3cbe87855fba637b27f45790b2ae7549e90ca1d08bbdb1c4 https://dl.nwjs.io/v0.12.3/nwjs-v0.12.3-linux-x64.tar.gz)"
  "$(pin appimagetool e8c1169c4af66c3184d7ee110713d4be04befe671fa358e2c1591ee840553b03 https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-x86_64.AppImage)"
  "$(pin platform34.zip 16fdb74c55e59ae3ef52def135aec713508467bd56d7dabcd8c9be31fa8b20f3 https://dl.google.com/android/repository/platform-34-ext7_r03.zip)"
  "$(pin buildtools.zip e858c4b60069d0431051b225d384413b1643e1289b00a4825aed347f25bd510f https://dl.google.com/android/repository/build-tools_r34-linux.zip)"
)

fail=0
for entry in "${PINS[@]}"; do
  IFS='|' read -r name sha url <<<"$entry"
  file="$ZIPS/$name"
  if [ -f "$file" ] && echo "$sha  $file" | sha256sum -c - >/dev/null 2>&1; then
    echo "cached    $name"
    continue
  fi
  if [ "$MODE" = "--check" ]; then
    code=$(curl -sIL -o /dev/null -w '%{http_code}' --max-time 30 "$url" || true)
    echo "missing   $name (remote HTTP $code)"
    [ "$code" = "200" ] || fail=1
    continue
  fi
  echo "downloading $name"
  curl -sSL --retry 3 -o "$file.part" "$url"
  if ! echo "$sha  $file.part" | sha256sum -c - >/dev/null 2>&1; then
    echo "checksum mismatch for $name" >&2
    rm -f "$file.part"
    exit 1
  fi
  mv "$file.part" "$file"
done

if [ "$MODE" = "--check" ]; then
  if [ -f "$SDK/platforms/android-34/android.jar" ] && [ -x "$SDK/build-tools/android-14/aapt2" ]; then
    echo "cached    android-sdk"
  else
    echo "missing   android-sdk (fetch-tools.sh unpacks it)"
  fi
  exit "$fail"
fi

chmod +x "$ZIPS/appimagetool"

# Unpack the Android SDK pieces the APK build needs.
if [ ! -f "$SDK/platforms/android-34/android.jar" ] || [ ! -x "$SDK/build-tools/android-14/aapt2" ]; then
  echo "unpacking android-sdk"
  mkdir -p "$SDK/platforms" "$SDK/build-tools"
  [ -f "$SDK/platforms/android-34/android.jar" ] || unzip -q -o "$ZIPS/platform34.zip" -d "$SDK/platforms"
  [ -x "$SDK/build-tools/android-14/aapt2" ] || unzip -q -o "$ZIPS/buildtools.zip" -d "$SDK/build-tools"
fi

echo "tools ready in $TOOLS"
