#!/usr/bin/env bash
# Reproduce the offline R595 cross-PR check. Run from root with #819–823
# commits fetched. No credentials, formal Worker or production data required.
set -euo pipefail
export CITY_NATIONAL=1
d=$(mktemp -d)
trap 'rm -rf -- "$d"' EXIT
deps=$(realpath "${NODE_MODULES:-../node_modules}")
test -d "$deps/esbuild-service"
git archive 3692b56affb02e9087e0bc2b4c26cf8f479d3163 development/society development/freedom tools site database | tar xf - -C "$d"
for id in 2214677d052441a1f27bf4c3aae325afdb314cd0 68ae527a9569966c2ba053ac8fdd6db6e0ce2bae 3b48c04440e8703e54e3d45309590d76219d80e6 af63b9003e0b87426ab3a14698af442d830cd868; do
 mapfile -t files < <(git diff --name-only c5cce415c9de62689c16936091f619cc011148c4..."$id")
 (( ${#files[@]} > 0 ))
 git archive "$id" "${files[@]}" | tar xf - -C "$d"
done
cd "$d"
ln -s "$deps" node_modules
git apply tools/xl32-g08-clinic-intent.patch
git apply tools/xl32-g11-capacity-guard.patch
# Only the temporary host pin changes. Combined R595 society import and
# #820 floor guide alter city2d.js. Keep the pocket, page and count checks.
sed -i 's/6a68b96e3fcf43b67f6c99a84bfcb9ed613cd211c02ab464c6182f5e535f66a8/76a031382c50e6b33fcad91dd147624475cf15370404205d6a8a8477a656d013/' development/society/world63-public-safety-return-phone-build.mjs
node development/society/world63-public-safety-return-build.mjs --r594-source owner.mjs --phone
node tools/xl32-g09-firm.mjs owner.mjs 4c7424ca76ef4590953b9d31ad3b7b04cf4cccb449525f9876d39c100ae8b055 02126b187e60a23fab28f3f52d8c2f06ae6f6baf5343c014b1b7b25e36ed1db7 7b2e3be6516bd0dd03f45592ac258e06682aeb79827f210e6cdfee7b8d5335ec joint.mjs
sha=47f83e6ea69a9b12e98ea4107186101ce775eadce655d0f1fec103f87188a48d
echo "$sha  joint.mjs" | sha256sum --check
G07_RETURN_WORKER="$d/joint.mjs" node development/society/world63-public-safety-return.test.mjs
# These independent suites run on the staged source, not via the bundled worker.
node tools/xl32-g08-clinic-intent.qa.mjs
node development/society/world63-household-demand-anonymous.test.mjs
if [[ ${1:-} == --touch ]]; then
 node tools/xl32-g09-browser.mjs joint.mjs "$sha" "$d/screens" front-0-2:390:branch
fi
