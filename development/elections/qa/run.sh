#!/bin/bash
set -euo pipefail
export NODE_PATH=/tmp/xile-capsule35/node_modules:${NODE_PATH:-/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules}
export CHROMIUM_BIN=${CHROMIUM_BIN:-/tmp/xile-graphics/chromium}
export LD_LIBRARY_PATH=/tmp/xile-graphics:${LD_LIBRARY_PATH:-}
node "$(dirname "$0")/audit.cjs" "$@"
