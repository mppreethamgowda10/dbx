#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd studio/c-only
flags="-std=c17 -g -O1 -Wall -Wextra -fno-omit-frame-pointer -no-pie -fsanitize=address,undefined -fno-sanitize-recover=all"
cc $flags ../../audit/check.c core.c storage.c sql.c inspect.c demo.c -lm -o "$tmp/check"
"$tmp/check"
cc $flags tests.c mutable.c core.c storage.c sql.c inspect.c demo.c -lm -o "$tmp/sql"
"$tmp/sql"
# Run independent reference tests against a temporary instrumented solver.
mkdir "$tmp/engine"
cc $flags ../../engine/main.c -o "$tmp/engine/dbx"
tests="$(cd ../../tests && pwd)"
cd "$tmp"
python3 "$tests/planners.py"
python3 "$tests/verify.py"
