#!/bin/bash
# Builds both Android APKs with the plain SDK toolchain (aapt2 -> javac -> d8 -> zipalign -> apksigner).
set -euo pipefail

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
  find "$ROOT/native/android/src" -name '*.java' > "$work/sources.txt"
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

  # align + sign
  "$BT/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
  "$BT/apksigner" sign \
    --ks "$KS" --ks-pass pass:elsewhere --key-pass pass:elsewhere \
    --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
    --min-sdk-version "$minapi" \
    --out "$OUT/$name" "$work/aligned.apk"

  "$BT/apksigner" verify --min-sdk-version "$minapi" "$OUT/$name" >/dev/null && echo "  signed + verified: $name"
  "$BT/aapt2" dump badging "$OUT/$name" | grep -E "^package|sdkVersion|targetSdkVersion|application-label" | sed 's/^/  /'
}

node "$ROOT/scripts/build-apk-assets.mjs"

build_apk "Elsewhere-Full-3D.apk" "$ROOT/native/android/full" 24 34 "full 3D build"
build_apk "Elsewhere-Classic-Android4.apk" "$ROOT/native/android/light" 15 28 "light build for Android 4"

ls -lh "$OUT"/*.apk
