#!/bin/sh
# Rebuild media/world: sh tools/world/make.sh <work dir with node_modules> [models]
# Work dir: npm i three@0.170.0 esbuild@0.24.0 @gltf-transform/core@4.1.1 @gltf-transform/extensions@4.1.1 @gltf-transform/functions@4.1.1 meshoptimizer@0.22.0
set -e
here=$(cd "$(dirname "$0")" && pwd); out="$here/../../media/world"; work=$(cd "$1" && pwd); forge=${FORGE:-$HOME/Documents/GitHub/Unity/vfx-forge}
mkdir -p "$out" "$work/raw" "$work/src"; cp "$here"/*.mjs "$work/src/"
if [ "$2" = models ]; then
  blender -b --python-exit-code 1 -P "$here/export.py" -- "$forge" "$work/raw/world.glb" >"$work/world.log"
  for c in sun star moon; do blender -b "$forge/characters/$c/hero/$c.blend" --python-exit-code 1 -P "$here/export.py" -- "$forge" "$work/raw/$c.glb" $c >"$work/$c.log"; done
  for c in world sun star moon; do node "$work/src/pack.mjs" "$work/raw/$c.glb" "$out/$c.glb" 2>/dev/null >&2; done
fi
"$work/node_modules/.bin/esbuild" "$work/src/world.mjs" --bundle --minify --format=esm --target=es2022,safari16 --legal-comments=eof --outfile="$out/world.js" --log-level=warning
/bin/ls -l "$out" | awk '{print int($5/1024)"K",$9}'
