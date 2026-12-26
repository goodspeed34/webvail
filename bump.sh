#!/bin/sh
set -eu
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git clone --depth 1 "${VAIL_URL:-https://github.com/TheRealKamisama/vail-decoder.git}" "$tmp/core"
mkdir "$tmp/vendor"
cp -R "$tmp/core/src" "$tmp/core/LICENSE" "$tmp/vendor/"
git -C "$tmp/core" rev-parse HEAD > "$tmp/vendor/REVISION"
test -f "$tmp/vendor/src/vail.h"
git diff --quiet HEAD -- vendor || { echo "Commit vendor edits first"; exit 1; }
mv vendor "$tmp/old"
mv "$tmp/vendor" vendor
if ! make -B test; then
  mv vendor "$tmp/failed"
  mv "$tmp/old" vendor
  make -B all
  exit 1
fi
cat vendor/REVISION
