#!/bin/sh

set -u
. /mnt/us/extensions/mesquite-display-test/bin/common.sh

REPORT="/mnt/us/kws-mesquite-display-test-start.txt"

start_fail() {
    message="$1"
    output="${2:-}"
    {
        printf 'Mesquite Display Test start failed: %s\n' "$message"
        [ -z "$output" ] || printf 'lipc output: %s\n' "$output"
    } > "$REPORT" 2>&1
    fail "$message"
}

require_root
require_sqlite
require_runtime

[ -r "$STATE_FILE" ] || fail "test application is not registered; use Register test application first"
status="$(state_value status)" || fail "registration state is malformed"
[ "$status" = "installed" ] || fail "registration state is not installed"
saved_id="$(state_value app_id)" || fail "registration state is malformed"
saved_command="$(state_value command)" || fail "registration state is malformed"
saved_policy="$(state_value unload_policy)" || fail "registration state is malformed"
saved_rows="$(state_value registered_rows)" || fail "registration state is malformed"
[ "$saved_id" = "$APP_ID" ] &&
    [ "$saved_command" = "$APP_COMMAND" ] &&
    [ "$saved_policy" = "$UNLOAD_POLICY" ] &&
    [ "$saved_rows" = "$REGISTERED_ROWS" ] ||
    start_fail "registration state does not match this package"
registry_is_exact || start_fail "appreg rows differ from the recorded test app; refusing to launch"

output="$("$LIPC_SET_PROP" com.lab126.appmgrd start "app://$APP_ID" 2>&1)"
lipc_status=$?
if [ "$lipc_status" -ne 0 ]; then
    start_fail "appmgrd could not start the registered Mesquite application" "$output"
fi

{
    printf 'Mesquite Display Test start requested.\n'
    printf 'app ID: %s\n' "$APP_ID"
    printf 'app command: %s\n' "$APP_COMMAND"
    printf 'lipc status: %s\n' "$lipc_status"
    [ -z "$output" ] || printf 'lipc output: %s\n' "$output"
} > "$REPORT"
printf 'Mesquite start request sent. Check /mnt/us/kws-mesquite-display-test-start.txt\n'
