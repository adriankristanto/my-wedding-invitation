#!/usr/bin/env bash
# Run from the deployment root. No cloud credentials needed.
set -euo pipefail
if [[ ! -s backup-status ]]; then
  echo "No confirmed off-site backup recorded" >&2
  exit 1
fi
read -r timestamp key < backup-status
[[ "$timestamp" =~ ^[0-9]{10}$ && -n "$key" ]] || exit 1
elapsed=$(( $(date +%s) - timestamp ))
echo "Last verified upload: $key ($((elapsed / 60)) minutes ago)"
if (( elapsed < 0 || elapsed > 7 * 3600 )); then
  echo "Check the backup timer and service logs" >&2
  exit 1
fi
