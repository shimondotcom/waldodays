#!/usr/bin/env bash
# Exports every Waldo entity from the Base44 API as JSON (one file per entity).
# Usage: BASE44_TOKEN=<personal access token> scripts/migrate/export_base44.sh <out_dir>
# (In a Claude Code cloud session the token is injected by the proxy; leave BASE44_TOKEN unset.)
set -euo pipefail
OUT=${1:?usage: export_base44.sh <out_dir>}
BASE=${BASE44_APP_URL:-https://waldo-5c3b4f87.base44.app}
mkdir -p "$OUT"
AUTH=()
[ -n "${BASE44_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $BASE44_TOKEN")
for E in User EmailTemplate Connection LocationEvent Comment FriendLocation Activity TwitterConnection Waitlist; do
  curl -sf "${AUTH[@]}" -H 'Content-Type: application/json' "$BASE/api/entities/$E?limit=10000" -o "$OUT/$E.json"
  printf '%-18s %s\n' "$E" "$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))))' "$OUT/$E.json")"
done
