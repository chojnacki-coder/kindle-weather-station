#!/bin/sh

set -u
. /mnt/us/extensions/mesquite-display-test/bin/common.sh

REPORT="/mnt/us/kws-mesquite-display-test-direct.txt"

require_root
require_sqlite
require_runtime

[ -r "$STATE_FILE" ] || fail "test application is not registered; use Register test application first"
status="$(state_value status)" || fail "registration state is malformed"
[ "$status" = "installed" ] || fail "registration state is not installed"
registry_is_exact || fail "appreg rows differ from the recorded test app; refusing to launch"

output="$("$MESQUITE" -l "$APP_ID" -c "$APP_DIR/" 2>&1)"
mesquite_status=$?
{
    printf 'Mesquite direct launch completed or exited.\n'
    printf 'app ID: %s\n' "$APP_ID"
    printf 'app command: %s\n' "$APP_COMMAND"
    printf 'Mesquite status: %s\n' "$mesquite_status"
    [ -z "$output" ] || printf 'Mesquite output: %s\n' "$output"
} > "$REPORT"

if [ "$mesquite_status" -ne 0 ]; then
    exit "$mesquite_status"
fi
printf 'Mesquite direct launch returned. Report: %s\n' "$REPORT"
