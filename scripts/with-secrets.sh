#!/bin/sh
# Runs a command with Partix OS's project secrets loaded (~/.partix-secrets/env, written by
# Partix OS to every machine of the project: PARTIX_VIEWER_KEY, the CRM's keys, …).
# An agent's own shell does not load them, so every command that starts the app goes through
# here: without PARTIX_VIEWER_KEY the app refuses the gate's signed header with 401.
#
#   sh scripts/with-secrets.sh next dev -H 127.0.0.1 -p 3000
if [ -f "$HOME/.partix-secrets/env" ]; then
  # shellcheck disable=SC1091
  . "$HOME/.partix-secrets/env"
fi
exec "$@"
