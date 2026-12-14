#!/bin/bash
# One command to put the current code on GitHub and produce fresh downloads.
#
#   bash scripts/ship.sh                  # commit + push + tag v1, v2, v3 ...
#   bash scripts/ship.sh -m "fixed X"     # same, with your message
#   bash scripts/ship.sh --tag v7         # use an explicit tag number
#   bash scripts/ship.sh --no-release     # only commit + push, no tag
#   bash scripts/ship.sh --tag v2 --move-tag
#                                         # repoint an existing tag and
#                                         # republish its release in place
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
MOVE_TAG=0
while [ $# -gt 0 ]; do
  case "$1" in
    -m|--message) MESSAGE="${2:-$MESSAGE}"; shift 2 ;;
    --tag) WANT_TAG="${2:-}"; shift 2 ;;
    --no-release) RELEASE=0; shift ;;
    --move-tag) MOVE_TAG=1; shift ;;
    -h|--help) sed -n '2,24p' "$0"; exit 0 ;;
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

# --- 1b. what is actually in this folder? ----------------------------------
# A stale unzip is easy to mistake for a successful ship: the push is a no-op
# and the release keeps the old files. Print the features found in the tree so
# it is obvious which version is going out.
say "Checking the files in $ROOT"
missing=0
expect() { # label file pattern
  if grep -q "$3" "$2" 2>/dev/null; then
    printf '  ok      %s\n' "$1"
  else
    printf '  MISSING %s  (%s)\n' "$1" "$2" >&2
    missing=$((missing + 1))
  fi
}
expect "Classic gas pedal"        light/game.js            'id: "gas"'
expect "Classic open world"       light/game.js            'function groundAt'
expect "N73 build"                scripts/build-j2me.sh    'MIDlet'
expect "N73 dotted version"       scripts/build-j2me.sh    'MIDlet-Version: 1\.0'
expect "release-tag move support" scripts/ship.sh          'move-tag'
if [ "$missing" -gt 0 ]; then
  echo
  echo "This folder is missing $missing expected change(s): it is an older copy." >&2
  echo "Unzip the current project over this folder and run this again." >&2
  exit 1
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
# A fresh unzip has no history, so every file exists on both sides and git
# reports add/add conflicts that -X ours alone does not settle. Finish the merge
# by keeping the files from this folder.
keep_ours() {
  if [ -f .git/MERGE_HEAD ]; then
    say "Keeping this folder's versions of the changed files"
    git checkout --ours -- . 2>/dev/null || true
    git add -A
    git -c core.editor=true commit --no-edit >/dev/null
  fi
}

if git fetch -q origin "$BRANCH" 2>/dev/null && git rev-parse --verify -q "origin/$BRANCH" >/dev/null; then
  if ! git merge-base "origin/$BRANCH" HEAD >/dev/null 2>&1; then
    say "Merging the existing GitHub history (keeping these files)"
    git -c core.editor=true merge --allow-unrelated-histories --no-edit -X ours "origin/$BRANCH" >/dev/null || keep_ours
  else
    git -c core.editor=true merge --no-edit "origin/$BRANCH" >/dev/null 2>&1 || keep_ours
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
      # Pushing an unchanged tag triggers nothing, so the release would keep
      # its old files while this script claims success.
      say "Tag $NEXT already points at this commit; asking the workflow to rebuild it."
      if command -v gh >/dev/null 2>&1; then
        gh workflow run build-and-release.yml --ref main -f "publish_tag=$NEXT" \
          || echo "Could not start the workflow; run it from the Actions tab." >&2
      else
        cat >&2 <<MSG
No 'gh' command here, so the workflow cannot be started automatically.
Open https://github.com/$REPO/actions/workflows/build-and-release.yml
and use "Run workflow" with tag $NEXT.
MSG
      fi
      echo
      say "Done. Watch the Actions tab for the rebuild."
      exit 0
    elif [ "$MOVE_TAG" = "1" ]; then
      say "Moving tag $NEXT to this commit and republishing its release"
      git tag -d "$NEXT" >/dev/null
      git tag -a "$NEXT" -m "Elsewhere $NEXT"
    else
      echo "Tag $NEXT already exists on a different commit. Pick another with --tag, or move it with --move-tag $NEXT." >&2
      exit 1
    fi
  else
    say "Tagging $NEXT (this starts the installer build)"
    git tag -a "$NEXT" -m "Elsewhere $NEXT"
  fi

  if [ "$MOVE_TAG" = "1" ]; then
    git push --force origin "refs/tags/$NEXT"
  else
    git push origin "$NEXT"
  fi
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
