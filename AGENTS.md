# Project notes

freecode reads this file before every change. Add anything it should always remember about this project.

## Elsewhere — generative driving game

- Stack: Vite+ (vanilla TS) + Three.js, Bun. No external assets except self-hosted fonts in `public/fonts`.
- `src/world.ts` holds the seeded world: Perlin heightfield, 100 m chunk streaming, 5 biome palettes, instanced trees/rocks. `World.seed` defines everything; regenerate by creating a new `World`.
- `src/car.ts` is the arcade physics model (`vf` forward speed, `vl` lateral slip, soft prop collisions, terrain-following orientation).
- `src/environment.ts` handles sky shader, sun, fog, animated water; `src/beacons.ts` is the collectible signal loop; `src/ui.ts` is the DOM HUD/minimap.
- Keep mobile tap targets >= 62 px and respect safe-area insets; `src/style.css` does both.
- The world name/palette/seed shown on the start screen come from the world itself, so change generators rather than hardcoding labels.
- No backend and no network calls at runtime; progress lives in localStorage (`elsewhere:best`, `elsewhere:muted`).

## Packaging + Classic build (in progress)

- `light/` is a dependency-free ES5 2.5D racer (`light/index.html`, `light/game.js`) for Android 4 WebView, Windows XP and 2 GB RAM machines. It uses only Canvas 2D, so no WebGL. Reachable at `/light/index.html`; it has `window.ElsewhereClassic` for checks (start/newLand/pause/resume/stats).
- The full 3D game stays at `/`. Both must keep working.
- Native wrappers live outside `src/`: `native/android` (Java + WebView on a loopback asset server) and `native/electron` / `native/nw`.
- Electron 22 is the last Windows 7-compatible line; Windows XP uses NW.js 0.12 (Chromium 41) with the Classic build.
- Build entrypoints: `scripts/fetch-tools.sh` (pinned, checksummed tools into `~/.cache/elsewhere-tools`), `scripts/build-apk.sh`, `scripts/build-desktop.sh [target]`, `scripts/build-all.sh`. Staging defaults to `/tmp/elsewhere-build`.
- Keep installers OUT of the project: large zips/AppImages live in `~/elsewhere-artifacts/` (see `release/README.md`). Only the two small APKs stay in `release/`. The backup failed when a 97 MB installer sat in `release/`.
