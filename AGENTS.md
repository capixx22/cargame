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
- Builds must survive odd paths and locales: `build-apk.sh` forces a UTF-8 locale (`C.UTF-8`) because the Java tools decode paths with it, and compiles/signs inside `$ELSEWHERE_BUILD` before copying into `$OUT`. Verified from a folder named `Stažené test` with `LC_ALL=C` and no `node`.
- `node` is NOT required: `build-apk.sh`/`build-desktop.sh` pick `ELSEWHERE_JS`, else `node`, else `bun` for `build-apk-assets.mjs`. A bun-only machine is a supported case (it was a real bug report).
- `build-all.sh` installs web deps when `node_modules/.bin/tsc` is missing and preflights `file` (AppImage) and Java, printing the apt line. `build-apk.sh` finds a JDK via JAVA_HOME → `command -v javac` → `/usr/lib/jvm/*/bin/javac`.
- Classic (`light/game.js`) is open world: free heading, bilinear value-noise height on an 8 m grid, four distance bands (8/24/72 m cells), per-cell flat shading from a pre-built colour LUT, near-plane polygon clipping. No road, no track segments. `heightAt(i,j)` caches per grid point; keep it that way on low-RAM targets.
- The N73 build is `native/j2me` (MIDP 2.0 / CLDC 1.1), built by `scripts/build-j2me.sh` with ProGuard `-microedition -target 1.1` for class version 45 and CLDC `StackMap`. Its API stubs exist only to compile and smoke-test on the desktop; they are `-libraryjars`, never shipped.
- Build entrypoints: `scripts/fetch-tools.sh` (pinned, checksummed tools into `~/.cache/elsewhere-tools`), `scripts/build-apk.sh`, `scripts/build-desktop.sh [target]`, `scripts/build-all.sh`. Staging defaults to `/tmp/elsewhere-build`.
- `scripts/ship.sh` is the single-command release path: preflight the tree, commit, push `main`, tag a plain integer release (`v1`, `v2`, `v3`; `--tag vN` to choose). Old semver tags (`v1.0.0`) are ignored when picking the next number. `--move-tag` repoints an existing tag (e.g. `v2`) and force-pushes it, so a release is updated in place instead of creating v3. The tag triggers `.github/workflows/build-and-release.yml`, which rebuilds every installer and clobbers that release's assets.
- `ship.sh` refuses to run when the folder is missing expected features, because a stale unzip used to push nothing and still print success. The preflight greps `light/game.js`, `scripts/build-j2me.sh` and `scripts/ship.sh`; extend it when a change must reach the release.
- A fresh unzip has no history, so the merge with `origin/main` hits add/add conflicts that `-X ours` does not settle; `keep_ours()` resolves them by checking out our side and committing the merge. Do not replace this with a force-push, and do not drop the fallback when editing that block.
- 3D steering convention: `input.steer` is positive when turning **left** (the chase camera sits behind the car, so increasing `heading` swings the nose to screen-left). Arrow/pad labels map accordingly in `src/controls.ts`. `window.Elsewhere` exposes read-only `heading`/`speedKmh`/`steer`/`position` for checks.
- `src/car.ts`: `MAX_FORWARD = 56` m/s (~200 km/h), rolling drag `0.12 + ratio * 0.1`, engine power `30`. Raising top speed means re-balancing power against drag or the car never gets there.
- Keep installers OUT of the project: large zips/AppImages live in `~/elsewhere-artifacts/` (see `release/README.md`). Only the two small APKs stay in `release/`. The backup failed when a 97 MB installer sat in `release/`.

## Fixes from the v2 round (do not regress)

- N73: `setFullScreenMode`, the game loop and any display work happen in `showNotify()`, never in the `GameCanvas` constructor — S60 drops straight back to the menu when a canvas touches the display too early. The loop uses `repaint()` only; `serviceRepaints()` on the game thread deadlocks the S60 full-screen canvas.
- N73 failures are shown, not swallowed: `GameCanvas.setFatal` and `ElsewhereMidlet.ErrorCanvas` paint the exception class and message in plain `fillRect`/`drawString` so a tester can report the real reason. Keep those screens free of anything that can throw.
- Classic (`light/game.js`) draws its pads from `layout()` and hit-tests them in `inButton` (circular for `round`). New pads must be added to `layout()` *and* drawn — the gas pad once shipped invisible-undrawn. `window.ElsewhereClassic.ui()` lists the pad rects for checks. Only the pads steer; the screen halves no longer do.
- AppImage `AppRun` passes `--no-sandbox --disable-gpu-sandbox` for every user: Electron 22 cannot create its SUID sandbox where unprivileged user namespaces are disabled.

## Classic performance (slow Android)

- `light/game.js` has a `quality` level 0-3 chosen from the user agent (Android 2-4 starts at 0) and then corrected every 40 frames from the measured frame time: above 34 ms steps down, below 20 ms steps up (max two upgrades). Each level sets the canvas cap (`QUALITY_W`) and scenery reach (`QUALITY_PROP`); level 0 drops the far terrain pass. `window.ElsewhereClassic.setQuality(n)` pins it for measurements.
- Quad draws are batched into runs of the same colour inside `flushQueues`. On Android 4 every `fillStyle` assignment reparses the CSS colour, so keep runs together rather than per-quad assignment.
- Preview note: a stale IPv6 listener on port 3000 makes `vp dev` fall through to 3001+. When that happens, kill the leftover `vp dev`/`vite.js` processes first; serving `dist/` plus `light/` with `python3 -m http.server 3000 --bind 0.0.0.0` also works for checks.

