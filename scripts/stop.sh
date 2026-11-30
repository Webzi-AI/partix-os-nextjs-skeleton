#!/usr/bin/env bash
# Stops the app `scripts/start.sh` started, and removes its logs. Keeps dependencies and the
# build. Safe to run when nothing runs. (For Partix OS's seal script before a snapshot.)
set -euo pipefail
cd "$(dirname "$0")/.."
PID_FILE=".run/app.pid"
if [ -f "$PID_FILE" ]; then
  pid="$(cat "$PID_FILE")"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
    for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.2; done
    kill -KILL -- "-$pid" 2>/dev/null || true
  fi
  rm -f "$PID_FILE"
fi
rm -f .run/*.log
echo "✓ app stopped"
