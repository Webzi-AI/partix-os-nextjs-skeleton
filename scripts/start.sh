#!/usr/bin/env bash
# Installs, builds and starts (or restarts) the app in production mode, in the background,
# on 127.0.0.1:${PORT:-3000}. Safe to run again: it stops the app it started before, skips
# the build when nothing changed, and waits until the app answers.
#
# Partix OS runs it as the project's start script (`bash scripts/start.sh` in the
# repository's folder), after loading the project's secrets (`~/.partix-secrets/env`).
# It prints one ✓ / ✗ line per step and exits non-zero on a failure.
#
#   PORT=3000          where the app listens (loopback only: Partix OS's gate is in front)
#   FORCE_BUILD=1      build even when nothing changed
set -euo pipefail
cd "$(dirname "$0")/.."

# The project's secrets (Partix OS loads them before its own run; a run by hand needs them too).
if [ -f "$HOME/.partix-secrets/env" ]; then
  # shellcheck disable=SC1091
  . "$HOME/.partix-secrets/env"
fi

PORT="${PORT:-3000}"
RUN_DIR=".run"
PID_FILE="$RUN_DIR/app.pid"
LOG_FILE="$RUN_DIR/app.log"
STAMP_FILE="$RUN_DIR/build.stamp"
BUN_VERSION="1.4.4"
mkdir -p "$RUN_DIR"

ok() { echo "✓ $*"; }
fail() { echo "✗ $*"; exit 1; }
health() { curl -s -o /dev/null -m 3 -w '%{http_code}' "http://127.0.0.1:${PORT}/api/health" 2>/dev/null || true; }

# ── Tools ────────────────────────────────────────────────────────────────────────────────
command -v node >/dev/null 2>&1 || fail "node: not installed (Next.js needs Node 20.9 or newer)"
export PATH="$HOME/.bun/bin:$PATH"
if ! command -v bun >/dev/null 2>&1; then
  curl -fsSL https://bun.sh/install | bash -s "bun-v${BUN_VERSION}" >/dev/null 2>&1 \
    || fail "bun: could not install"
fi
ok "tools (node $(node --version), bun $(bun --version))"

# ── Dependencies ─────────────────────────────────────────────────────────────────────────
bun install --frozen-lockfile >"$RUN_DIR/install.log" 2>&1 \
  || { tail -20 "$RUN_DIR/install.log"; fail "dependencies: bun install failed"; }
ok "dependencies"

# ── Build (skipped when the code is the same as at the last build) ───────────────────────
stamp() {
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    { git rev-parse HEAD; git status --porcelain --untracked-files=all; git diff; } | sha256sum | cut -d' ' -f1
  else
    date +%s%N # not a git checkout: always build
  fi
}
current="$(stamp)"
if [ -n "${FORCE_BUILD:-}" ] || [ ! -f .next/BUILD_ID ] || [ "$(cat "$STAMP_FILE" 2>/dev/null)" != "$current" ]; then
  NEXT_TELEMETRY_DISABLED=1 bun run build >"$RUN_DIR/build.log" 2>&1 \
    || { tail -30 "$RUN_DIR/build.log"; fail "build: next build failed"; }
  echo "$current" >"$STAMP_FILE"
  ok "build"
else
  ok "build (unchanged, kept)"
fi

# ── Stop what an earlier run started ─────────────────────────────────────────────────────
if [ -f "$PID_FILE" ]; then
  old="$(cat "$PID_FILE")"
  if [ -n "$old" ] && kill -0 "$old" 2>/dev/null; then
    kill -TERM -- "-$old" 2>/dev/null || kill -TERM "$old" 2>/dev/null || true
    for _ in $(seq 1 50); do kill -0 "$old" 2>/dev/null || break; sleep 0.2; done
    kill -KILL -- "-$old" 2>/dev/null || true
  fi
  rm -f "$PID_FILE"
fi
for _ in $(seq 1 25); do [ "$(health)" = "000" ] && break; sleep 0.2; done
[ "$(health)" = "000" ] || fail "port ${PORT}: something else answers there (stop it first)"

# ── Start, detached from this script ─────────────────────────────────────────────────────
NEXT_TELEMETRY_DISABLED=1 PORT="$PORT" setsid nohup node_modules/.bin/next start -H 127.0.0.1 -p "$PORT" \
  >"$LOG_FILE" 2>&1 </dev/null &
echo $! >"$PID_FILE"

for _ in $(seq 1 120); do
  [ "$(health)" = "200" ] && { ok "app answers on 127.0.0.1:${PORT}"; exit 0; }
  kill -0 "$(cat "$PID_FILE")" 2>/dev/null || { tail -30 "$LOG_FILE"; fail "app: stopped right after starting"; }
  sleep 1
done
tail -30 "$LOG_FILE"
fail "app: no answer on 127.0.0.1:${PORT} after 2 minutes"
