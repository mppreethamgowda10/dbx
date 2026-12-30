#!/bin/sh
set -eu
# Prefer the current C source. Some build images lack static libc.
if ! sh build.sh; then
  test "$(uname -m)" = x86_64
  sha256sum -c release/sources.sha256
  cp release/dbx-linux-x64 engine/dbx
fi
chmod +x engine/dbx
echo ar | engine/dbx search | grep '"mask":76'
sh studio-build.sh
