#!/bin/bash
# Builds the four desktop artifacts:
#   Elsewhere-Windows-x64.zip        (Electron 22, full 3D, Windows 7+)
#   Elsewhere-Classic-Windows-XP.zip (NW.js 0.12 / Chromium 41, Classic, Windows XP+)
#   Elsewhere-Linux-x64.AppImage     (Electron 22, full 3D, Debian 10+)
#   Elsewhere-Classic-Linux.AppImage (Electron 22, Classic, low-RAM Debian 10+)
#   Elsewhere-Linux-x64.tar.gz       same two games, no FUSE needed
#   Elsewhere-Classic-Linux.tar.gz
#
# Usage: scripts/build-desktop.sh [all|win-full|win-xp|linux-full|linux-classic]
#
# Tools come from scripts/fetch-tools.sh into a cache outside the project, and
# staging lives in $ELSEWHERE_BUILD (default /tmp/elsewhere-build) so the saved
# workspace stays small.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="${ELSEWHERE_TOOLS:-$HOME/.cache/elsewhere-tools}"
bash "$ROOT/scripts/fetch-tools.sh" >/dev/null
DL="$TOOLS/zips"
OUT="${ELSEWHERE_OUT:-$ROOT/release}"
B="${ELSEWHERE_BUILD:-/tmp/elsewhere-build}/desktop"
TARGET="${1:-all}"
should() { [ "$TARGET" = "all" ] || [ "$TARGET" = "$1" ]; }
mkdir -p "$OUT" "$B"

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

"$JS" "$ROOT/scripts/build-apk-assets.mjs"

copy_app() { # destdir appdir kind(full|classic)
  mkdir -p "$1/resources/app"
  cp -r "$2"/. "$1/resources/app/"
  rm -f "$1/resources/default_app.asar"
  # Always ship the freshly built game pages, never a stale copy.
  if [ "$3" = full ]; then
    cp "$ROOT/native/android/full/assets/index.html" "$1/resources/app/index.html"
    cp "$ROOT/native/android/full/assets/classic.html" "$1/resources/app/classic.html"
    cp "$ROOT/native/android/full/assets/classic-game.js" "$1/resources/app/classic-game.js"
  else
    cp "$ROOT/native/android/light/assets/index.html" "$1/resources/app/index.html"
    cp "$ROOT/native/android/light/assets/game.js" "$1/resources/app/game.js"
  fi
}

zip_dir() { # dir -> zip
  python3 - "$1" "$2" <<'PY'
import sys, os, zipfile
src, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for base, _, files in os.walk(src):
        for f in files:
            full = os.path.join(base, f)
            z.write(full, os.path.relpath(full, src))
PY
}

portable_tar() { # stagingdir name
  # AppImages need FUSE 2 to mount, which Ubuntu 22.04+ and Debian 12 no longer
  # install by default; those users get "nothing happens" when they double-click.
  # This tarball is the same program without the mount step.
  local stage="$1" name="$2"
  cat > "$stage/README.txt" <<'TXT'
Elsewhere for Linux
===================

No installation and no FUSE needed.

  1. Unpack this folder anywhere, e.g. into your home folder.
  2. Double-click "elsewhere" (full 3D) or "elsewhere-classic" (Classic).
     If your file manager asks what to do, choose Run / Run in Terminal.

If it does nothing when double-clicked, open a terminal in this folder and run:

  ./elsewhere

The same folder works from a USB stick. Keep the whole folder together: the
"resources" and "locales" folders are part of the program.

The .AppImage download is the same game packaged differently. It needs the
"libfuse2" package, which many distributions no longer install by default. If
the AppImage does nothing, that is almost always why.
TXT
  rm -f "$OUT/$name.tar.gz"
  tar -czf "$OUT/$name.tar.gz" -C "$stage" .
  echo "  built $name.tar.gz"
}

build_appimage() { # stagingdir name label iconname
  local stage="$1" name="$2" label="$3" icon="$4"
  # appimagetool shells out to `file`; say so plainly instead of erroring later.
  if ! command -v file >/dev/null 2>&1; then
    cat >&2 <<'MSG'
The AppImage tool needs the `file` utility, which is not installed.

  sudo apt install file        # Debian/Ubuntu
  sudo dnf install file        # Fedora

Or build only the Windows and Android targets.
MSG
    exit 1
  fi
  local appdir="$B/appdir-$name"
  rm -rf "$appdir"
  mkdir -p "$appdir"
  cp -r "$stage"/. "$appdir/"
  cp "$ROOT/public/icon-512.png" "$appdir/$icon.png"
  cat > "$appdir/$icon.desktop" <<DE
[Desktop Entry]
Type=Application
Name=$label
Comment=An endless generative driving world
Exec=$icon
Icon=$icon
Categories=Game;ArcadeGame;
Terminal=false
DE
  # --no-sandbox for everyone: Electron 22 cannot set up its SUID sandbox on
  # distributions that disable unprivileged user namespaces (Ubuntu 23.10+,
  # Fedora 38+), and that is the usual reason an AppImage opens nothing at all.
  cat > "$appdir/AppRun" <<RUN
#!/bin/sh
HERE="\$(dirname "\$(readlink -f "\$0")")"
export XDG_CONFIG_HOME="\${XDG_CONFIG_HOME:-\$HOME/.config}"
export ELECTRON_DISABLE_SECURITY_WARNINGS=1
if [ "\$(id -u)" = "0" ]; then
  exec "\$HERE/$icon" --no-sandbox --disable-gpu-sandbox "\$@"
fi
exec "\$HERE/$icon" --no-sandbox --disable-gpu-sandbox "\$@"
RUN
  chmod +x "$appdir/AppRun"
  ARCH=x86_64 APPIMAGE_EXTRACT_AND_RUN=1 "$DL/appimagetool" "$appdir" "$OUT/$name.AppImage" >/dev/null
  chmod +x "$OUT/$name.AppImage"
  rm -rf "$appdir"
  echo "  built $name.AppImage"
}

# ---------------- Windows x64 (full 3D) ----------------
if should win-full; then
  echo "--- Windows x64 (full 3D)"
  rm -rf "$B/win-full"
  mkdir -p "$B/win-full"
  unzip -q -o "$DL/electron-win64.zip" -d "$B/win-full"
  mv "$B/win-full/electron.exe" "$B/win-full/Elsewhere.exe"
  copy_app "$B/win-full" "$ROOT/native/electron/full" full
  cat > "$B/win-full/README.txt" <<'TXT'
Elsewhere — full 3D edition
Requires Windows 7 or newer, 64-bit, with a WebGL2-capable GPU.

Unzip this folder anywhere and run Elsewhere.exe.
F11 toggles fullscreen. Press Esc or the pause button to pause.

If the 3D world will not start, use the Classic edition
(Elsewhere-Classic-Windows-XP.zip), which runs on much older hardware.
TXT
  zip_dir "$B/win-full" "$OUT/Elsewhere-Windows-x64.zip"
  rm -rf "$B/win-full"
fi

# ---------------- Windows XP (Classic, NW.js) ----------------
if should win-xp; then
  echo "--- Windows XP (Classic)"
  rm -rf "$B/win-xp" "$B/nwjs-win"
  mkdir -p "$B/nwjs-win"
  unzip -q -o "$DL/nwjs-win.zip" -d "$B/nwjs-win"
  cp -r "$B/nwjs-win/nwjs-v0.12.3-win-ia32" "$B/win-xp"
  rm -rf "$B/win-xp/resources" 2>/dev/null || true
  mkdir -p "$B/nw-app"
  rm -rf "$B/nw-app"/*
  cp "$ROOT/native/nw/classic/package.json" "$B/nw-app/package.json"
  cp "$ROOT/native/android/light/assets/index.html" "$B/nw-app/index.html"
  cp "$ROOT/native/android/light/assets/game.js" "$B/nw-app/game.js"
  cp "$ROOT/public/icon-512.png" "$B/nw-app/icon.png"
  zip_dir "$B/nw-app" "$B/app.nw"
  # NW.js runs a single executable when the app archive is appended to it
  python3 - "$B/app.nw" "$B/win-xp/nw.exe" "$B/win-xp/ElsewhereClassic.exe" <<'PY'
import sys
app, exe, out = sys.argv[1], sys.argv[2], sys.argv[3]
with open(out, "wb") as o:
    with open(exe, "rb") as e:
        o.write(e.read())
    with open(app, "rb") as a:
        o.write(a.read())
PY
  rm -f "$B/win-xp/nw.exe" "$B/win-xp/nwjc.exe" "$B/win-xp/credits.html"
  cat > "$B/win-xp/README.txt" <<'TXT'
Elsewhere Classic — for Windows XP and very old PCs

Run ElsewhereClassic.exe. No installation needed; keep the folder together.

This is the light 2.5D edition: it needs no WebGL and very little memory,
so it runs on Windows XP with 1 GB of RAM or more.

Controls: hold the left or right half of the window to steer,
the BRAKE button in the middle slows you down, Esc pauses.
TXT
  zip_dir "$B/win-xp" "$OUT/Elsewhere-Classic-Windows-XP.zip"
  rm -rf "$B/win-xp" "$B/nwjs-win" "$B/nw-app"
fi

# ---------------- Linux x64 (full 3D) ----------------
if should linux-full; then
  echo "--- Linux x64 (full 3D)"
  rm -rf "$B/linux-full"
  mkdir -p "$B/linux-full"
  unzip -q -o "$DL/electron-linux64.zip" -d "$B/linux-full"
  mv "$B/linux-full/electron" "$B/linux-full/elsewhere"
  copy_app "$B/linux-full" "$ROOT/native/electron/full" full
  portable_tar "$B/linux-full" "Elsewhere-Linux-x64"
  build_appimage "$B/linux-full" "Elsewhere-Linux-x64" "Elsewhere" "elsewhere"
  rm -rf "$B/linux-full"
fi

# ---------------- Linux (Classic, low RAM) ----------------
if should linux-classic; then
  echo "--- Linux (Classic)"
  rm -rf "$B/linux-classic"
  mkdir -p "$B/linux-classic"
  unzip -q -o "$DL/electron-linux64.zip" -d "$B/linux-classic"
  mv "$B/linux-classic/electron" "$B/linux-classic/elsewhere-classic"
  copy_app "$B/linux-classic" "$ROOT/native/electron/classic" classic
  portable_tar "$B/linux-classic" "Elsewhere-Classic-Linux"
  build_appimage "$B/linux-classic" "Elsewhere-Classic-Linux" "Elsewhere Classic" "elsewhere-classic"
  rm -rf "$B/linux-classic"
fi

ls -lh "$OUT" | sed 's/^/  /'
