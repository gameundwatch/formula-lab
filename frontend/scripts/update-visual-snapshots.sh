#!/bin/sh
# Takes the visual-regression baselines (e2e/visual.spec.ts) on Linux, the platform CI
# compares them on. Runs Playwright's own image at the version this project uses, on a
# copy of the app, so the Mac's node_modules are left alone.
set -eu
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('@playwright/test/package.json').version")
docker run --rm \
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
    pnpm exec playwright test e2e/visual.spec.ts --project=chromium --update-snapshots
    rm -rf /out/visual.spec.ts-snapshots
    cp -r e2e/visual.spec.ts-snapshots /out/
  '
