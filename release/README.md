# Build artifacts

Large installers are **not** stored in the saved workspace (they blew past the
backup limit). They live outside the project, in `~/elsewhere-artifacts/`:

| File | Size | Target |
| --- | --- | --- |
| `Elsewhere-Windows-x64.zip` | 93 MB | Windows 7+, full 3D (Electron 22) |
| `Elsewhere-Classic-Windows-XP.zip` | 34 MB | Windows XP+, Classic 2.5D (NW.js 0.12 / Chromium 41) |
| `Elsewhere-Linux-x64.AppImage` | 84 MB | Debian 10+ x86-64, full 3D (Electron 22) |

`Elsewhere-Linux-x64.AppImage` needs `--no-sandbox` only when run as root.

The APKs are small enough to keep here:

| File | Target |
| --- | --- |
| `Elsewhere-Full-3D.apk` | Android 7.0+ (API 24), full 3D, WebGL2 required |
| `Elsewhere-Classic-Android4.apk` | Android 4.0.3+ (API 15), Classic 2.5D |

Both APKs are signed with `native/android/elsewhere.keystore`
(store/key password `elsewhere`) so updates install over the previous build.

## Rebuilding everything

```sh
scripts/fetch-tools.sh        # pinned, checksummed tools -> ~/.cache/elsewhere-tools
bun run build                 # web bundle (dist/)
scripts/build-apk.sh          # both APKs -> release/
scripts/build-desktop.sh      # all four desktop artifacts -> release/
scripts/build-desktop.sh win-xp   # one target at a time
```

Overrides: `ELSEWHERE_TOOLS` (tool cache), `ELSEWHERE_SDK` (Android SDK),
`ELSEWHERE_BUILD` (staging, defaults to `/tmp/elsewhere-build`),
`ELSEWHERE_OUT` (output directory, defaults to `release/`).

Staging and tool downloads stay outside the project so the workspace backup
remains small. Rebuild the desktop artifacts into a temporary `ELSEWHERE_OUT`
if you do not want them inside the workspace.

The Classic engine is plain ES5 on canvas 2D: no WebGL, no network, no
dependencies, and it is checked for ES5 syntax during the build.
