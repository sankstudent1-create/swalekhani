#!/usr/bin/env bash
# Render LetterPdfDocument states to PDFs for measurement.
# Why esbuild: `npx tsx` cannot load @react-pdf/renderer in Node —
# @react-pdf/hyphenate exports './en-us' under the "import" condition
# only, and the CJS require in the chain fails on it. esbuild bundles
# as ESM, where the "import" condition resolves, and the bundle runs
# cleanly under node.
# Usage: scripts/render-pdf.sh [--list|--all|scenario ...]
set -euo pipefail
cd "$(dirname "$0")/.."
# The bundle lives inside the repo (not /tmp) so Node resolves the
# external `pdfkit` from this repo's node_modules at runtime.
npx esbuild scripts/pdf-harness.mts --bundle --platform=node --format=esm \
  --external:pdfkit \
  --outfile=scripts/.pdf-harness.bundle.mjs --log-level=warning
node scripts/.pdf-harness.bundle.mjs "$@"
