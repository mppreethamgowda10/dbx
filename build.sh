#!/bin/sh
set -eu
cc -std=c17 -O2 -Wall -Wextra -Werror -static engine/main.c -o engine/dbx
