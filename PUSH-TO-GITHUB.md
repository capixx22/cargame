# Getting this onto GitHub

This folder is already a Git repository with one commit. There is no GitHub
token in this sandbox, so the push itself has to happen with your account.

## Option A — upload from the browser (no tools)

1. On GitHub: **New repository**, name it `elsewhere`, keep it **Private** if
   you want the signing key to stay private.
2. On the empty repo page choose **uploading an existing file**.
3. Unzip this project and drag in everything except `node_modules`, `dist` and
   `native/android/*/assets`. GitHub keeps the folder structure.
4. Commit.

Downsides: no history, and files over 25 MB must go through Releases instead.

## Option B — push with git (keeps history)

On your own machine, with Git and your GitHub login:

```sh
cd path/to/elsewhere
git remote add origin https://github.com/<you>/elsewhere.git
git branch -M main
git push -u origin main
```

Or with the GitHub CLI, which handles the auth prompt:

```sh
gh auth login
gh repo create elsewhere --private --source=. --push
```

If you cloned this from the download ZIP, re-init first so the history is
yours:

```sh
git init && git add . && git commit -m "Elsewhere: generative driving game"
```

## Big installers go in a Release

GitHub rejects single files over 100 MB, and this repo intentionally excludes
the desktop installers. Build them, then attach:

```sh
scripts/build-all.sh
```

Then on GitHub: **Releases → Draft a new release**, tag `v1.0.0`, and attach:

| File | Estimated size |
| --- | --- |
| `Elsewhere-Windows-x64.zip` | ~93 MB |
| `Elsewhere-Classic-Windows-XP.zip` | ~34 MB |
| `Elsewhere-Linux-x64.AppImage` | ~84 MB |
| `Elsewhere-Classic-Linux.AppImage` | ~84 MB |
| `Elsewhere-Full-3D.apk` | 249 KB |
| `Elsewhere-Classic-Android4.apk` | 29 KB |

The two APKs are small enough to live in the repo as well, so a phone can
download them straight from the GitHub file view.
