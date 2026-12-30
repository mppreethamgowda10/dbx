#!/bin/sh
set -eu
(cd studio && npm ci --ignore-scripts --no-audit --no-fund && npm run build:browser)
mkdir -p public/studio
cp -R studio/dist/. public/studio/
