#!/bin/bash
# Builds Elsewhere for the Nokia N73 (Symbian S60 3rd Edition).
#
#   bash scripts/build-j2me.sh          # JAR + JAD in release/
#   bash scripts/build-j2me.sh --test   # ... plus the offscreen pixel smoke test
#
# The game is plain Java ME (MIDP 2.0 / CLDC 1.1). ProGuard is used only to
# retarget javac's output to class file 45 with CLDC stack maps.
set -euo pipefail

for loc in C.UTF-8 C.utf8 en_US.UTF-8; do
  if locale -a 2>/dev/null | grep -qx "$loc"; then
    export LC_ALL="$loc" LANG="$loc"
    break
  fi
done

# ---- JDK: javac, jar and the ProGuard launcher are Java programs -----------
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
No Java development kit found. The J2ME build needs a JDK with javac.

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
OUT="${ELSEWHERE_OUT:-$ROOT/release}"
BUILD="${ELSEWHERE_BUILD:-/tmp/elsewhere-build}/j2me"
JAR_NAME="Elsewhere-Classic-Nokia-N73.jar"
JAD_NAME="Elsewhere-Classic-Nokia-N73.jad"
MAX_BYTES=409600                       # 400 KB

TEST=0
for arg in "$@"; do
  case "$arg" in
    --test) TEST=1 ;;
    -h|--help)
      sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 2
      ;;
  esac
done

# ---- ProGuard 7.6.1, pinned and cached outside the project ------------------
PG_NAME="proguard-7.6.1"
PG_SHA="ce491ec6ed3a8c03b663db65ea31702acd710d7b0af16e12b81a016da57600d6"
PG_URL="https://github.com/Guardsquare/proguard/releases/download/v7.6.1/proguard-7.6.1.zip"
PG_ZIP="$TOOLS/zips/$PG_NAME.zip"
PG_ROOT="$TOOLS/proguard/$PG_NAME"
PROGUARD_JAR="$PG_ROOT/lib/proguard.jar"

sha_ok() {
  echo "$PG_SHA  $1" | sha256sum -c - >/dev/null 2>&1
}

if [ ! -f "$PROGUARD_JAR" ]; then
  mkdir -p "$TOOLS/zips" "$TOOLS/proguard"
  if [ -f "$PG_ZIP" ] && sha_ok "$PG_ZIP"; then
    echo "  cached $PG_NAME.zip"
  else
    echo "  downloading $PG_NAME.zip"
    rm -f "$PG_ZIP.part"
    curl -sSL --retry 3 -o "$PG_ZIP.part" "$PG_URL"
    if ! sha_ok "$PG_ZIP.part"; then
      echo "checksum mismatch for $PG_NAME.zip" >&2
      rm -f "$PG_ZIP.part"
      exit 1
    fi
    mv "$PG_ZIP.part" "$PG_ZIP"
  fi
  PG_TMP="$TOOLS/proguard/.unpack.$$"
  rm -rf "$PG_TMP"
  mkdir -p "$PG_TMP"
  unzip -q -o "$PG_ZIP" -d "$PG_TMP"
  if [ ! -f "$PG_TMP/$PG_NAME/lib/proguard.jar" ]; then
    echo "ProGuard archive did not contain $PG_NAME/lib/proguard.jar" >&2
    rm -rf "$PG_TMP"
    exit 1
  fi
  rm -rf "$PG_ROOT"
  mv "$PG_TMP/$PG_NAME" "$PG_ROOT"
  rm -rf "$PG_TMP"
  echo "  unpacked $PG_NAME"
else
  echo "  cached $PG_NAME"
fi

# ---- compile game against the MIDP stubs -----------------------------------
rm -rf "$BUILD"
mkdir -p "$BUILD/src" "$BUILD/stubsrc" "$BUILD/classes" "$BUILD/stub-classes"

# Stage inside an ASCII path: javac's @argfile is read with the platform
# charset, and a checkout under e.g. "Stažené" would otherwise fail.
cp -R "$ROOT/native/j2me/src/." "$BUILD/src/"
cp -R "$ROOT/native/j2me/stub/." "$BUILD/stubsrc/"
find "$BUILD/src" -name '*.java' | sort > "$BUILD/sources.txt"
find "$BUILD/stubsrc" -name '*.java' | sort > "$BUILD/stubsources.txt"

echo "--- compiling MIDP stubs (desktop smoke test only)"
javac --release 8 -nowarn -d "$BUILD/stub-classes" @"$BUILD/stubsources.txt"

echo "--- compiling game sources"
javac --release 8 -nowarn -classpath "$BUILD/stub-classes" \
  -d "$BUILD/classes" @"$BUILD/sources.txt"

# ---- retarget to CLDC 1.1 class file 45 ------------------------------------
cat > "$BUILD/proguard.pro" <<EOF
-injars $BUILD/classes
-outjars $BUILD/preverified.jar
-libraryjars $BUILD/stub-classes
-microedition
-target 1.1
-dontobfuscate
-dontshrink
-dontoptimize
-keep class elsewhere.** { *; }
-dontwarn java.**
-dontwarn javax.**
-dontnote
EOF

echo "--- retargeting with ProGuard (class 45, preverified)"
"$JDK/bin/java" -jar "$PROGUARD_JAR" @"$BUILD/proguard.pro"

mkdir -p "$BUILD/preverified"
( cd "$BUILD/preverified" && "$JDK/bin/jar" xf "$BUILD/preverified.jar" )
rm -rf "$BUILD/preverified/META-INF"

# ---- manifest + jar (ASCII, CRLF, short lines) -----------------------------
printf 'Manifest-Version: 1.0\r\nMIDlet-Name: Elsewhere\r\nMIDlet-Vendor: Elsewhere\r\nMIDlet-Version: 1.0\r\nMIDlet-1: Elsewhere, , elsewhere.ElsewhereMidlet\r\nMicroEdition-Configuration: CLDC-1.1\r\nMicroEdition-Profile: MIDP-2.0\r\n\r\n' > "$BUILD/MANIFEST.MF"

( cd "$BUILD/preverified" \
  && "$JDK/bin/jar" cfm "$BUILD/Elsewhere.jar" "$BUILD/MANIFEST.MF" . )

# ---- verify classes, forbidden packages and size ---------------------------
echo "--- verifying jar"
python3 - "$BUILD/Elsewhere.jar" <<'PY'
import struct
import sys
import zipfile

jar = zipfile.ZipFile(sys.argv[1])
classes = 0
stackmaps = 0
bad = []
for info in jar.infolist():
    name = info.filename
    if name.startswith(("javax/", "java/", "microedition/")) \
            or "SmokeTest" in name:
        bad.append("forbidden entry: " + name)
    if not name.endswith(".class"):
        continue
    data = jar.read(name)
    classes += 1
    if len(data) < 8:
        bad.append("short class: " + name)
        continue
    major = struct.unpack(">H", data[6:8])[0]
    if major != 45:
        bad.append("%s is major %d" % (name, major))
    if b"StackMapTable" in data:
        stackmaps += 1
print("  classes: %d, all major 45" % classes)
print("  stack-map preverification metadata in %d/%d classes"
      % (stackmaps, classes))
print("  no javax/microedition/test classes in jar")
if bad:
    for line in bad:
        print("  " + line)
    sys.exit(1)
PY

STACKMAP_METHODS="$("$JDK/bin/javap" -verbose \
  -classpath "$BUILD/Elsewhere.jar" elsewhere.GameCanvas 2>/dev/null \
  | grep -c 'StackMap: number_of_entries' || true)"
if [ "$STACKMAP_METHODS" -lt 1 ]; then
  echo "No CLDC StackMap frames found in GameCanvas" >&2
  exit 1
fi
echo "  CLDC StackMap frames: $STACKMAP_METHODS branch methods in GameCanvas"

SIZE="$(stat -c%s "$BUILD/Elsewhere.jar")"
if [ "$SIZE" -gt "$MAX_BYTES" ]; then
  echo "JAR is $SIZE bytes, over the ${MAX_BYTES}-byte limit" >&2
  exit 1
fi

# ---- matching JAD ----------------------------------------------------------
{
  printf 'MIDlet-Name: Elsewhere\r\n'
  printf 'MIDlet-Vendor: Elsewhere\r\n'
  printf 'MIDlet-Version: 1.0\r\n'
  printf 'MIDlet-1: Elsewhere, , elsewhere.ElsewhereMidlet\r\n'
  printf 'MicroEdition-Configuration: CLDC-1.1\r\n'
  printf 'MicroEdition-Profile: MIDP-2.0\r\n'
  printf 'MIDlet-Jar-URL: %s\r\n' "$JAR_NAME"
  printf 'MIDlet-Jar-Size: %s\r\n' "$SIZE"
} > "$BUILD/$JAD_NAME"

mkdir -p "$OUT"
rm -f "$OUT/$JAR_NAME" "$OUT/$JAD_NAME"
cp "$BUILD/Elsewhere.jar" "$OUT/$JAR_NAME"
cp "$BUILD/$JAD_NAME" "$OUT/$JAD_NAME"

# ---- summary ---------------------------------------------------------------
echo
echo "=== Elsewhere for Nokia N73 ==="
echo "  jar: $OUT/$JAR_NAME"
echo "  jad: $OUT/$JAD_NAME"
echo "  size: $SIZE bytes ($((SIZE / 1024)) KB, limit $((MAX_BYTES / 1024)) KB)"
echo "  manifest:"
unzip -p "$OUT/$JAR_NAME" META-INF/MANIFEST.MF \
  | sed 's/\r$//' | sed 's/^/    /'
echo "  jad:"
sed 's/\r$//' "$OUT/$JAD_NAME" | sed 's/^/    /'
echo "  entries:"
unzip -l "$OUT/$JAR_NAME" | sed 's/^/    /'

# ---- optional offscreen smoke test -----------------------------------------
if [ "$TEST" = "1" ]; then
  echo
  echo "--- smoke test (300 frames at 240x320 and 352x416)"
  mkdir -p "$BUILD/test-classes"
  find "$ROOT/native/j2me/test" -name '*.java' | sort \
    > "$BUILD/testsources.txt"
  javac --release 8 -nowarn \
    -classpath "$BUILD/stub-classes:$BUILD/classes" \
    -d "$BUILD/test-classes" @"$BUILD/testsources.txt"
  "$JDK/bin/java" \
    -classpath "$BUILD/test-classes:$BUILD/classes:$BUILD/stub-classes" \
    elsewhere.SmokeTest "$ROOT/docs/n73-preview.png"
fi

echo
echo "Build complete: $SIZE bytes ($((SIZE / 1024)) KB)"
