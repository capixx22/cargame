# Elsewhere

An endless driving game where the world is generated the moment you arrive.
New terrain, new colours, new name, every time.

**[Download the latest build](https://github.com/capixx22/cargame/releases/latest)** —
APKs for Android, zips for Windows, AppImages for Linux.

Two engines, so it runs on an old Android tablet as well as a desktop:

- **Elsewhere** — full 3D, seeded heightfields, chunked terrain, procedural
  trees and boulders, animated water, drifting, dust, minimap. Needs WebGL2.
- **Elsewhere Classic** — light 2.5D racer in plain ES5 on canvas 2D. No WebGL,
  no WebAssembly, no network, no dependencies. Runs on Android 4 and Windows XP.

| Full 3D | Classic |
| --- | --- |
| ![The 3D world on a phone](docs/title-3d.jpg) | ![The Classic world on a phone](docs/title-classic.jpg) |
| ![Driving through generated terrain](docs/driving-3d.jpg) | ![Driving in Classic](docs/driving-classic.jpg) |

The world is **procedurally generated, not painted by a model at runtime**. A
seed picks the terrain shape, biome palette, sky, fog, props and world name, so
the same seed always rebuilds the same place and a new seed is always somewhere
new.

## Play

```sh
bun install
bun run dev     # http://localhost:3000       full 3D
                # http://localhost:3000/light/index.html   Classic
```

Controls: hold **Gas**, steer with the arrows or the left/right half of the
screen, **Brake** to reverse, **Drift** for a handbrake slide. Keyboard: WASD or
arrows, space to drift, `M` mutes, `Esc` pauses. Follow the glowing signals.

The car pulls hard: 0-100 km/h in about three seconds and roughly 200 km/h flat
out on the 3D build, so the road arrives quickly.

## Ship a new build

One command, from a clone of this repo:

```sh
bash scripts/ship.sh                 # or: bun run ship
bash scripts/ship.sh -m "fixed X"    # with a commit message
```

It commits everything, pushes `main`, and tags the next release: `v1`, `v2`,
`v3`, one number per ship. The tag starts the GitHub Actions workflow, which
builds both APKs, both Windows zips and both AppImages and attaches them to that
Release — so the Downloads page updates itself in about ten minutes.

The newest downloads are always at `https://github.com/capixx22/cargame/releases/latest`,
so there is nothing to hunt through. `bash scripts/ship.sh --tag v9` picks a
specific number instead of the next one.

## Downloads

| Build | Needs | Files |
| --- | --- | --- |
| `Elsewhere-Full-3D.apk` | Android 7.0+ with WebGL2 | in `release/` |
| `Elsewhere-Classic-Android4.apk` | Android 4.0.3+ | in `release/` |
| `Elsewhere-Windows-x64.zip` | Windows 7+, 64-bit | build to get it |
| `Elsewhere-Classic-Windows-XP.zip` | Windows XP+, 1 GB RAM | build to get it |
| `Elsewhere-Linux-x64.AppImage` | Debian 10+ x86-64 | build to get it |
| `Elsewhere-Classic-Linux.AppImage` | older / 2 GB RAM Debian | build to get it |
| `Elsewhere-Classic-Nokia-N73.jar` | Nokia N73, S60 3rd ed. (J2ME) | build to get it |

The Android builds bundle the same web game and serve it from a tiny loopback
server inside the app. The full APK detects a missing WebGL2 context and offers
the bundled Classic edition instead of showing a black screen.

Large installers are deliberately **not committed** (GitHub payload limits and
repo size). Attach them to a GitHub Release; see `PUSH-TO-GITHUB.md`.

## Build

On Ubuntu/Debian, once:

```sh
sudo apt install -y git unzip curl file openjdk-17-jdk
curl -fsSL https://bun.sh/install | bash && exec $SHELL
```

`file` is only needed for the AppImages and Java only for the APKs. The build
installs the web dependencies itself if they are missing, and finds a JDK even
when it is not on `PATH`.

Then everything, in one command:

```sh
bash scripts/build-all.sh
```

That writes both APKs, both Windows zips and both AppImages plus
`SHA256SUMS.txt` into `release/`. The steps separately:

```sh
bash scripts/fetch-tools.sh     # pinned + checksummed tools -> ~/.cache/elsewhere-tools
bun run build                   # web bundle
bash scripts/build-apk.sh       # both APKs -> release/
bash scripts/build-desktop.sh   # 4 desktop artifacts -> release/
bash scripts/build-desktop.sh win-xp   # or just one target
```

Bun is the only JavaScript runtime needed — the build scripts use it for the
asset bundler when `node` is absent (`ELSEWHERE_JS` overrides the choice).

Only `git` is needed to ship with `scripts/ship.sh`; GitHub builds the
installers there, so a machine without Java can still publish.

Desktop builds use Electron 22 (last Windows 7-compatible line). The XP build
uses NW.js 0.12 / Chromium 41. Staging happens in `/tmp/elsewhere-build` so the
project stays small.

## Layout

```
src/                3D game: world generation, car physics, sky, HUD
light/              Classic game: one HTML file and one ES5 script
native/android/     Java WebView wrapper (full and light manifests)
native/electron/    desktop wrappers
native/nw/          XP wrapper
scripts/            tool bootstrap and build scripts
docs/               screenshots
```

## Signing

The Android builds are signed with `native/android/elsewhere.keystore`
(password `elsewhere`) so a new APK installs over the previous one. It is
committed on purpose — losing it means you cannot update your own install. If
you make this repo public, anyone with it can also sign apps as this package;
keep the repo private or remove the key if that matters to you:

```sh
git rm --cached native/android/elsewhere.keystore
```

## Licence

No licence is set, so all rights are reserved. Say the word if you want MIT.
