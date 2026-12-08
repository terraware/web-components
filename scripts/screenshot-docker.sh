#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(yarn node -p "require('@playwright/test/package.json').version")
# Plug'n'Play points at the Yarn cache by relative path, so mount the project and the cache at the
# same paths they have on the host.
cache=$(yarn config get cacheFolder)
docker run --rm --ipc=host --init --user "$(id -u):$(id -g)" \
  -v "$PWD:$PWD" -v "$cache:$cache:ro" -w "$PWD" -e CI=true \
  "mcr.microsoft.com/playwright:v${version}-jammy" \
  node --require ./.pnp.cjs --experimental-loader ./.pnp.loader.mjs \
  "$(yarn node -p "require.resolve('@playwright/test/cli')")" test "$@"
