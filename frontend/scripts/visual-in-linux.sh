#!/bin/sh
# Runs the visual-regression tests (e2e/visual.spec.ts) on Linux, the platform CI
# compares them on, in Playwright's own image at the version this project uses. It
# works on a copy of the app, so the Mac's node_modules are left alone.
#   sh scripts/visual-in-linux.sh check    compare with the baselines
#   sh scripts/visual-in-linux.sh update   take the baselines again and copy them back
set -eu
MODE=${1:-check}
case "$MODE" in check | update) ;; *) echo "usage: $0 check|update" >&2; exit 2 ;; esac
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('@playwright/test/package.json').version")
docker run --rm \
  -e MODE="$MODE" \
  -v "$PWD":/src:ro \
  -v "$PWD/e2e":/out \
  "mcr.microsoft.com/playwright:v$VERSION-noble" \
  sh -c '
    set -eu
    mkdir /tmp/app
    tar -C /src --exclude=node_modules --exclude=dist --exclude=test-results -cf - . | tar -C /tmp/app -xf -
    cd /tmp/app
    npm i -g pnpm@10 >/dev/null
    pnpm install --frozen-lockfile >/dev/null
    if [ "$MODE" = update ]; then
      pnpm exec playwright test e2e/visual.spec.ts --project=chromium --update-snapshots
      rm -rf /out/visual.spec.ts-snapshots
      cp -r e2e/visual.spec.ts-snapshots /out/
    else
      pnpm exec playwright test e2e/visual.spec.ts --project=chromium
    fi
  '
