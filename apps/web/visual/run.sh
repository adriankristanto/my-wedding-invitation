#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."

# Keep browser builds, fonts and CPU architecture identical on Macs and CI.
image=mcr.microsoft.com/playwright:v1.61.1-noble@sha256:5b8f294aff9041b7191c34a4bab3ac270157a28774d4b0660e9743297b697e48
docker run --rm --init --platform linux/amd64 --shm-size=1g --network none \
  --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD/node_modules:/repo/node_modules:ro" \
  -v "$PWD/apps/web/node_modules:/repo/apps/web/node_modules:ro" \
  -v "$PWD/apps/web/dist:/repo/apps/web/dist:ro" \
  -v "$PWD/apps/web/visual:/repo/apps/web/visual" \
  -w /repo/apps/web \
  "$image" node node_modules/@playwright/test/cli.js test --config visual/playwright.config.mjs "$@"
