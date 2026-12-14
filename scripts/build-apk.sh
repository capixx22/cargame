#!/bin/bash
# Builds both Android APKs with the plain SDK toolchain (aapt2 -> javac -> d8 -> zipalign -> apksigner).
set -euo pipefail

# The Android tools are Java programs: they decode file paths with the locale.
# Under a non-UTF-8 locale they fail on project paths containing accented
# characters (e.g. ~/Stažené/cargame), so force a UTF-8 locale when available.
for loc in C.UTF-8 C.utf8 en_US.UTF-8; do
  if locale -a 2>/dev/null | grep -qx "$loc"; then
    export LC_ALL="$loc" LANG="$loc"
    break
  fi
done

# ---- JDK: d8 and apksigner are Java programs -------------------------------
# Use JAVA_HOME when it holds a javac, else whatever is on PATH, else the first
# JDK under /usr/lib/jvm. Without this, a machine that has Java installed but
# not on PATH fails with a bare "javac: command not found".
find_jdk() {
  if [ -n "${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/javac" ]; then
    echo "$JAVA_HOME"
    return 0
  fi
  if command -v javac >/dev/null 2>&1; then
    readlink -f "$(command -v javac)" | sed 's|/bin/javac$||'
    return 0
  fi
  for candidate in /usr/lib/jvm/*/bin/javac; do
    [ -x "$candidate" ] || continue
    echo "${candidate%/bin/javac}"
    return 0
  done
  return 1
}

if ! JDK="$(find_jdk)"; then
  cat >&2 <<'MSG'
No Java development kit found. The Android tools need Java 17 (with javac).

  sudo apt install openjdk-17-jdk        # Debian/Ubuntu
  sudo dnf install java-17-openjdk-devel # Fedora

Then run this script again.
MSG
  exit 1
fi
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$PATH"
echo "  using Java $(javac -version 2>&1 | awk '{print $2}') at $JDK"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="${ELSEWHERE_TOOLS:-$HOME/.cache/elsewhere-tools}"
bash "$ROOT/scripts/fetch-tools.sh" >/dev/null
SDK="${ELSEWHERE_SDK:-$TOOLS/android-sdk}"
BT="$SDK/build-tools/android-14"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"
OUT="${ELSEWHERE_OUT:-$ROOT/release}"
# Build staging lives outside the saved tree; these are throwaway intermediates.
BUILD="${ELSEWHERE_BUILD:-/tmp/elsewhere-build}"
KS="$ROOT/native/android/elsewhere.keystore"
mkdir -p "$OUT" "$BUILD/apk"

# A JavaScript runtime for the asset bundler. Bun alone is enough, which is
# what a fresh `bun install` leaves people with; Node works too.
if [ -n "${ELSEWHERE_JS:-}" ]; then
  JS="$ELSEWHERE_JS"
elif command -v node >/dev/null 2>&1; then
  JS=node
elif command -v bun >/dev/null 2>&1; then
  JS=bun
else
  echo "Need node or bun on PATH to run scripts/build-apk-assets.mjs" >&2
  exit 1
fi

if [ ! -f "$KS" ]; then
  keytool -genkeypair -v -keystore "$KS" -alias elsewhere -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass elsewhere -keypass elsewhere \
    -dname "CN=Elsewhere, OU=Games, O=Elsewhere, L=Nowhere, C=XX" >/dev/null 2>&1
  echo "Created signing key native/android/elsewhere.keystore"
fi

build_apk() {
  local name="$1" srcdir="$2" minapi="$3" targetapi="$4" label="$5"
  local work="$BUILD/apk/$name"
  rm -rf "$work"
  mkdir -p "$work/res" "$work/classes" "$work/dex"

  echo "--- $label (minSdk $minapi)"

  # resources
  "$BT/aapt2" compile --dir "$srcdir/res" -o "$work/res.zip" >/dev/null

  # link manifest + assets into a base APK
  "$BT/aapt2" link \
    -o "$work/base.apk" \
    -I "$ANDROID_JAR" \
    --manifest "$srcdir/AndroidManifest.xml" \
    -R "$work/res.zip" \
    -A "$srcdir/assets" \
    --min-sdk-version "$minapi" \
    --target-sdk-version "$targetapi" \
    --auto-add-overlay

  # java -> dex
  # Copy the sources into staging before compiling: javac reads its @argfile
  # with the platform charset, and a project path like "Stažené/cargame" makes
  # it fail on non-ASCII bytes. Staging lives in $ELSEWHERE_BUILD (ASCII).
  rm -rf "$work/src"
  cp -r "$ROOT/native/android/src" "$work/src"
  find "$work/src" -name '*.java' > "$work/sources.txt"
  javac -nowarn -source 8 -target 8 -bootclasspath "$ANDROID_JAR" \
    -d "$work/classes" @"$work/sources.txt" 2>&1 | grep -v 'bootstrap class path' || true
  "$BT/d8" --release --lib "$ANDROID_JAR" --min-api "$minapi" \
    --output "$work/dex" $(find "$work/classes" -name '*.class') >/dev/null

  # put classes.dex in the apk
  python3 - "$work/base.apk" "$work/dex/classes.dex" <<'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(dex, "classes.dex")
PY

  # align + sign, entirely inside staging: Java tools cannot open paths with
  # non-ASCII characters (e.g. a project under "Stažené"), so the finished APK
  # is moved into $OUT at the very end.
  cp "$KS" "$work/signing.keystore"
  "$BT/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
  "$BT/apksigner" sign \
    --ks "$work/signing.keystore" --ks-pass pass:elsewhere --key-pass pass:elsewhere \
    --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
    --v4-signing-enabled false \
    --min-sdk-version "$minapi" \
    --out "$work/signed.apk" "$work/aligned.apk"

  "$BT/apksigner" verify --min-sdk-version "$minapi" "$work/signed.apk" >/dev/null \
    && echo "  signed + verified: $name"
  "$BT/aapt2" dump badging "$work/signed.apk" \
    | grep -E "^package|sdkVersion|targetSdkVersion|application-label" | sed 's/^/  /'

  rm -f "$OUT/$name" "$OUT/$name.idsig"
  cp "$work/signed.apk" "$OUT/$name"
}

"$JS" "$ROOT/scripts/build-apk-assets.mjs"

build_apk "Elsewhere-Full-3D.apk" "$ROOT/native/android/full" 24 34 "full 3D build"
build_apk "Elsewhere-Classic-Android4.apk" "$ROOT/native/android/light" 15 28 "light build for Android 4"

ls -lh "$OUT"/*.apk
