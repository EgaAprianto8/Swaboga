#!/usr/bin/env bash
# Prints the CHANGELOG.md section of one version. Fails if it is missing or empty.
set -euo pipefail

notes=$(awk -v heading="## $1" '
  { sub(/\r$/, "") }
  /^## / { found = ($0 == heading); next }
  found
' CHANGELOG.md)

if [ -z "${notes//[[:space:]]/}" ]; then
  echo "::error::CHANGELOG.md has no notes under \"## $1\"" >&2
  exit 1
fi

echo "$notes"
echo
echo "Untuk ponsel Android 64-bit (arm64). Pasang langsung di atas versi lama, jangan hapus aplikasinya supaya data tidak hilang."
