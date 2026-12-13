#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
case "${1:-}" in
  start)
    shift
    exec python3 "$here/core/ewu.py" start "$@"
    ;;
  finish)
    shift
    exec python3 "$here/core/ewu.py" report "$@"
    ;;
  dashboard)
    shift
    exec python3 "$here/dashboard/report.py" "$@"
    ;;
  *)
    echo "usage: ./round.sh {start|finish|dashboard} [arguments]" >&2
    exit 2
    ;;
esac
