#!/bin/sh

LOOP="/mnt/us/extensions/kws-native-weather-probe/bin/refresh-loop.sh"
PID_FILE="/mnt/us/kws-native-weather-probe.pid"
LOG="/mnt/us/kws-native-weather-probe.log"
SCREEN_GUARD_STATE="/mnt/us/kws-screen-guard/preventScreenSaver.original"

fail() {
    printf 'KWS Native Weather Probe: %s\n' "$*" >> "$LOG"
    printf 'KWS Native Weather Probe: %s\n' "$*" >&2
    exit 1
}

loop_matches_pid() {
    pid="$1"
    case "$pid" in
        ''|*[!0-9]*) return 1 ;;
    esac
    kill -0 "$pid" 2>/dev/null || return 1
    [ -r "/proc/$pid/cmdline" ] || return 1
    tr '\000' ' ' < "/proc/$pid/cmdline" | grep -F "$LOOP" >/dev/null 2>&1
}

[ -s "$PID_FILE" ] || {
    if [ -f "$SCREEN_GUARD_STATE" ]; then
        fail "no auto-refresh process found; use KWS Screen Guard → Restore previous screen setting if needed"
    fi
    fail "no auto-refresh process found; nothing was stopped"
}
pid="$(cat "$PID_FILE" 2>/dev/null)" || fail "cannot read refresh PID file"
loop_matches_pid "$pid" || fail "refresh process is not verified; do not kill an unrelated process"
kill -TERM "$pid" >/dev/null 2>&1 || fail "could not stop refresh process"

attempt=0
while [ "$attempt" -lt 30 ] && loop_matches_pid "$pid"; do
    sleep 1
    attempt=$((attempt + 1))
done
loop_matches_pid "$pid" && fail "refresh did not stop; screen protection remains enabled"

if [ -f "$SCREEN_GUARD_STATE" ]; then
    fail "refresh stopped, but screen setting was not restored; use KWS Screen Guard → Restore previous screen setting"
fi

rm -f "$PID_FILE"
printf 'KWS Native Weather Probe: refresh stopped and previous screen setting restored.\n'
