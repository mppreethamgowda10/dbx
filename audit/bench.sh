#!/bin/sh
set -eu
cd "$(dirname "$0")/../studio/c-only"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cc -std=c17 -O2 ../../audit/bench.c core.c sql.c storage.c demo.c inspect.c -lm -o "$tmp/bench"
"$tmp/bench"
