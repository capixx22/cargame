# Getting this onto GitHub, with download buttons

Target repo: **https://github.com/capixx22/cargame**

Two things have to happen: the code goes up, and the six installers need to be
attached somewhere people can click. The installers total ~290 MB, which is over
GitHub's 100 MB per-file limit for normal Git files, so they belong on a
**Release** — and this repo now has a workflow that builds and attaches them for
you, on GitHub's machines.

## 1. Push the code

The repository here already has one commit with everything except the
installers. From this project folder:

```sh
git branch -M main
git remote add origin https://github.com/capixx22/cargame.git
git push -u origin main
```

If you already added a remote, use `git remote set-url origin https://github.com/capixx22/cargame.git`
instead. If the GitHub repo was created with a README, pull first:
`git pull --rebase origin main` and resolve any conflict in `README.md`.

Authenticate with Git Credential Manager, an SSH key, or the GitHub CLI
(`gh auth login`). Never paste a personal access token into a chat window — if
you already did, revoke it in **Settings → Developer settings → Personal access
tokens** and make a new one privately.

## 2. Let GitHub build the installers

`.github/workflows/build-and-release.yml` must be on the default branch. Then
either of these produces the downloads:

**One command.** From a clone of the repo:

```sh
bash scripts/ship.sh
```

It commits, pushes `main`, and tags the next release (`v1`, `v2`, `v3`, ...).
Each run makes the next number; the newest downloads are always at
`/releases/latest`.

**No git needed — from the browser.** Repo → **Actions** → *Build and publish
installers* → **Run workflow**, type a tag such as `v2` in the tag box, and run
it. About ten minutes later the **Releases** page has all six files.

**By hand.**

```sh
git tag v2
git push origin v2
```

The workflow installs Bun and JDK 17, fetches the pinned tools
(`scripts/fetch-tools.sh`), builds both APKs and all four desktop artifacts,
verifies the zips, writes `SHA256SUMS.txt` and attaches everything to the
release. It also runs without a tag, leaving the files as a downloadable
artifact on the run page.

Then **Releases** on the repo page has:

| File | Runs on |
| --- | --- |
| `Elsewhere-Full-3D.apk` | Android 7.0+ with WebGL2 |
| `Elsewhere-Classic-Android4.apk` | Android 4.0.3+ |
| `Elsewhere-Windows-x64.zip` | Windows 7+, 64-bit |
| `Elsewhere-Classic-Windows-XP.zip` | Windows XP+, 1 GB RAM |
| `Elsewhere-Linux-x64.AppImage` | Debian 10+ x86-64 |
| `Elsewhere-Classic-Linux.AppImage` | older / 2 GB RAM Debian |
| `SHA256SUMS.txt` | checksums for all of the above |

The release body comes from `release/NOTES.md`, so edit that file to change the
download page text.

You can also run the workflow without tagging: **Actions → Build and publish
installers → Run workflow**. The files then appear as a downloadable artifact
on the run page instead of a release.

## 3. Optional: APKs straight from the repo

Both APKs are small (29 KB and 249 KB) and already committed, so they can be
downloaded directly from the file view, e.g.
`https://github.com/capixx22/cargame/raw/main/release/Elsewhere-Full-3D.apk`.
A phone can open that link and install from it.

## Uploading by hand instead

If you would rather not use Actions:

```sh
scripts/fetch-tools.sh && bun install && bun run build
scripts/build-apk.sh && scripts/build-desktop.sh
```

Then **Releases → Draft a new release**, tag `v2`, and drag in the six files
from `release/` (or your `ELSEWHERE_OUT` directory). Paste the contents of
`release/NOTES.md` as the description.

Note: if a release already exists for a tag, the workflow replaces its assets
rather than failing, so re-running is safe.

## About the signing key

`native/android/elsewhere.keystore` is committed on purpose: the same key must
sign every future APK or Android refuses to update over the installed app. If
this repo is public, anyone holding the repo can also sign an app as
`org.elsewhere.full`. Keep the repo private if that matters, or remove the key
(`git rm --cached native/android/elsewhere.keystore`) and accept that future
builds need a fresh install.
