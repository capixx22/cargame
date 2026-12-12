#!/bin/bash
# One command to put the current code on GitHub and produce fresh downloads.
#
#   bash scripts/ship.sh                  # commit + push + tag v1, v2, v3 ...
#   bash scripts/ship.sh -m "fixed X"     # same, with your message
#   bash scripts/ship.sh --tag v7         # use an explicit tag number
#   bash scripts/ship.sh --no-release     # only commit + push, no tag
#
# Tags are plain integers: every run makes the next one, so the newest release
# is always /releases/latest and nothing needs searching.
#
# Pushing a v* tag makes the GitHub Actions workflow build both APKs, both
# Windows zips and both AppImages and attach them to a Release, so the
# Downloads page updates itself.
#
# Needs: git, and a GitHub login for this repo (credential manager, SSH key or
# `gh auth login`). Override the repo with ELSEWHERE_REPO=user/name.
set -euo pipefail

REPO="${ELSEWHERE_REPO:-capixx22/cargame}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

MESSAGE="Update $(date '+%Y-%m-%d %H:%M')"
RELEASE=1
WANT_TAG=""
while [ $# -gt 0 ]; do
  case "$1" in
    -m|--message) MESSAGE="${2:-$MESSAGE}"; shift 2 ;;
    --tag) WANT_TAG="${2:-}"; shift 2 ;;
    --no-release) RELEASE=0; shift ;;
    -h|--help) sed -n '2,20p' "$0"; exit 0 ;;
    *) MESSAGE="$1"; shift ;;
  esac
done

say() { printf '\033[1m%s\033[0m\n' "$*"; }

if ! command -v git >/dev/null 2>&1; then
  echo "git is not installed." >&2
  exit 1
fi

# --- 1. make sure this folder is a repository pointed at the right remote ---
if [ ! -d .git ]; then
  say "No repository here yet; creating one."
  git init -q
  git config user.name "${GIT_AUTHOR_NAME:-Elsewhere}"
  git config user.email "${GIT_AUTHOR_EMAIL:-elsewhere@users.noreply.github.com}"
fi

if git remote get-url origin >/dev/null 2>&1; then
  CURRENT="$(git remote get-url origin)"
  if [ "$CURRENT" != "https://github.com/$REPO.git" ] && [ "$CURRENT" != "git@github.com:$REPO.git" ]; then
    say "Pointing origin at $REPO (was $CURRENT)"
    git remote set-url origin "https://github.com/$REPO.git"
  fi
else
  say "Adding origin https://github.com/$REPO.git"
  git remote add origin "https://github.com/$REPO.git"
fi

BRANCH="$(git symbolic-ref --quiet --short HEAD 2>/dev/null || echo main)"
if [ "$BRANCH" = "master" ]; then
  say "Renaming branch master -> main"
  git branch -M main
  BRANCH=main
fi

# --- 2. commit everything that changed ---
git add -A
if git diff --cached --quiet; then
  say "Nothing new to commit."
else
  git commit -q -m "$MESSAGE"
  say "Committed: $MESSAGE"
fi

# --- 3. join up with whatever is already on GitHub ---
# The repo may have been started with a README (or a web upload), which gives it
# an unrelated history. Merge it in, keeping this project's files on conflict,
# rather than force-pushing over somebody's work.
if git fetch -q origin "$BRANCH" 2>/dev/null && git rev-parse --verify -q "origin/$BRANCH" >/dev/null; then
  if ! git merge-base "origin/$BRANCH" HEAD >/dev/null 2>&1; then
    say "Merging the existing GitHub history (keeping these files)"
    git -c core.editor=true merge --allow-unrelated-histories --no-edit -X ours "origin/$BRANCH" >/dev/null
  else
    git -c core.editor=true merge --no-edit "origin/$BRANCH" >/dev/null 2>&1 || true
  fi
fi

say "Pushing $BRANCH to $REPO"
git push -u origin "$BRANCH"

# --- 4. tag a release so the installers get built ---
if [ "$RELEASE" = "1" ]; then
  git fetch -q --tags origin 2>/dev/null || true

  # Only plain numbers count: v1, v2, v3. Older v1.0.0-style tags are ignored
  # so numbering never jumps around.
  latest_number() {
    git tag --list 'v*' | sed -n 's/^v\([0-9][0-9]*\)$/\1/p' | sort -n | tail -n 1
  }

  if [ -n "$WANT_TAG" ]; then
    NEXT="$WANT_TAG"
    case "$NEXT" in
      v*) : ;;
      *) NEXT="v$NEXT" ;;
    esac
  else
    LAST="$(latest_number)"
    NEXT="v$(( ${LAST:-0} + 1 ))"
  fi

  # Re-running without new commits should still publish, but must not try to
  # move a tag that already exists.
  if git rev-parse -q --verify "refs/tags/$NEXT" >/dev/null 2>&1; then
    if [ "$(git rev-parse "refs/tags/$NEXT^{commit}")" = "$(git rev-parse HEAD)" ]; then
      say "Tag $NEXT already points at this commit; publishing it again."
    else
      echo "Tag $NEXT already exists on a different commit. Pick another with --tag." >&2
      exit 1
    fi
  else
    say "Tagging $NEXT (this starts the installer build)"
    git tag -a "$NEXT" -m "Elsewhere $NEXT"
  fi

  git push origin "$NEXT"
  echo
  say "Done."
  echo "  Code:      https://github.com/$REPO"
  echo "  Build log: https://github.com/$REPO/actions"
  echo "  Newest:    https://github.com/$REPO/releases/latest"
  echo "  This one:  https://github.com/$REPO/releases/tag/$NEXT  (fills in after ~10 min)"
else
  echo
  say "Done. Code is on GitHub (no release tagged)."
fi
