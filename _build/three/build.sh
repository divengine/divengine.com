#!/bin/sh
# Rebuilds assets/vendor/three/three-campus.min.js: Three.js (MIT), only the classes in entry.js, minified.
# Needs node and npm; works in a cache folder, nothing is installed in the repository.
#   sh _build/three/build.sh            (THREE_VERSION and ESBUILD_VERSION can be overridden)
set -eu
THREE_VERSION=${THREE_VERSION:-0.187.0}
ESBUILD_VERSION=${ESBUILD_VERSION:-0.28.2}
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
work=${XDG_CACHE_HOME:-$HOME/.cache}/divengine-build/three-bundle
mkdir -p "$work"
cd "$work"
[ -f package.json ] || echo '{"private":true}' > package.json
npm install --no-audit --no-fund --silent "three@$THREE_VERSION" "esbuild@$ESBUILD_VERSION"
cp "$here/entry.js" entry.js
out="$repo/assets/vendor/three/three-campus.min.js"
./node_modules/.bin/esbuild entry.js --bundle --format=esm --minify --target=es2020 --legal-comments=none \
  --banner:js="/* three.js $THREE_VERSION (MIT License, see LICENSE next to this file): the classes in _build/three/entry.js */" \
  --outfile="$out"
cp node_modules/three/LICENSE "$repo/assets/vendor/three/LICENSE"
echo "$THREE_VERSION" > "$repo/assets/vendor/three/VERSION"
ls -l "$out"
