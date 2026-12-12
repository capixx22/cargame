# Elsewhere — installers

An endless driving game that generates a new seeded world each time: terrain,
biome palette, sky, fog, props and world name. Two engines, so it runs on a
modern phone or desktop and on Android 4 / Windows XP era hardware.

| Download | Runs on | Engine |
| --- | --- | --- |
| `Elsewhere-Full-3D.apk` | Android 7.0+ with WebGL2 | full 3D |
| `Elsewhere-Classic-Android4.apk` | Android 4.0.3+ | Classic 2.5D |
| `Elsewhere-Windows-x64.zip` | Windows 7+, 64-bit | full 3D |
| `Elsewhere-Classic-Windows-XP.zip` | Windows XP+, 1 GB RAM | Classic 2.5D |
| `Elsewhere-Linux-x64.AppImage` | Debian 10+ x86-64 | full 3D |
| `Elsewhere-Classic-Linux.AppImage` | older / 2 GB RAM Debian | Classic 2.5D |

`SHA256SUMS.txt` has the checksums. Verify a download with:

```sh
sha256sum -c SHA256SUMS.txt --ignore-missing
```

## Installing

**Android.** Open the APK on the device and allow installs from this source.
The full build needs a WebGL2-capable GPU; if the device can't provide one it
offers the bundled Classic edition instead of a black screen. The Classic APK
is the one for old tablets and budget phones.

Both APKs are signed with the same key, so a newer build installs over an older
one without uninstalling.

**Windows.** Unzip and run `Elsewhere.exe`, or `ElsewhereClassic.exe` from the XP
package. Nothing to install; keep the folder together.

**Linux.**

```sh
chmod +x Elsewhere-Linux-x64.AppImage
./Elsewhere-Linux-x64.AppImage
```

Add `--no-sandbox` only if you run it as root.

## Controls

Hold **Gas**, steer with the arrow keys, WASD, or the left/right half of the
screen. **Brake** reverses and slows. **Drift** is a handbrake slide. `M` mutes,
`Esc` pauses, `F11` toggles fullscreen on desktop. Follow the glowing signals.

## Notes

- Worlds are generated from a seed: same seed, same place; new seed, somewhere
  new. No model runs at play time.
- The full build needs WebGL2; the Classic build uses only canvas 2D and runs
  with very little memory.
- No network access, no accounts, no telemetry. Progress is stored locally on
  the device.
