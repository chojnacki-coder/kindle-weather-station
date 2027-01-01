#!/bin/sh

BASE="/mnt/us/extensions/kws-native-weather-probe"
LOOP="$BASE/bin/refresh-loop.sh"
PID_FILE="/mnt/us/kws-native-weather-probe.pid"
LOG="/mnt/us/kws-native-weather-probe.log"
SCREEN_GUARD_START="/mnt/us/extensions/kws-screen-guard/bin/start.sh"
SCREEN_GUARD_STOP="/mnt/us/extensions/kws-screen-guard/bin/stop.sh"
SCREEN_GUARD_STATE="/mnt/us/kws-screen-guard/preventScreenSaver.original"
CONFIG="$BASE/weather.conf"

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

[ -r "$LOOP" ] || fail "refresh loop script not found"
[ -r "$CONFIG" ] || fail "weather configuration not found"
. "$CONFIG" || fail "could not read weather configuration"
case "$REFRESH_SECONDS" in
    ''|*[!0-9]*) fail "invalid REFRESH_SECONDS in weather.conf" ;;
esac
[ "$REFRESH_SECONDS" -ge 10 ] || fail "REFRESH_SECONDS must be at least 10"
[ -x "$SCREEN_GUARD_START" ] || fail "install KWS Screen Guard before starting auto-refresh"
[ -x "$SCREEN_GUARD_STOP" ] || fail "KWS Screen Guard stop script not found"

if [ -s "$PID_FILE" ]; then
    current_pid="$(cat "$PID_FILE" 2>/dev/null)" ||
        fail "cannot read refresh PID file"
    if loop_matches_pid "$current_pid"; then
        printf 'KWS Native Weather Probe: auto-refresh is already running.\n'
        exit 0
    fi
    rm -f "$PID_FILE" || fail "cannot remove stale refresh PID file"
    if [ -f "$SCREEN_GUARD_STATE" ]; then
        /bin/sh "$SCREEN_GUARD_STOP" >> "$LOG" 2>&1 ||
            fail "stale refresh state found; restore the screen with KWS Screen Guard"
    fi
fi

[ ! -f "$SCREEN_GUARD_STATE" ] ||
    fail "restore KWS Screen Guard first; auto-refresh manages that setting itself"

/bin/sh "$SCREEN_GUARD_START" >> "$LOG" 2>&1 ||
    fail "could not enable screen-saver protection; see the KWS Screen Guard log"

nohup /bin/sh "$LOOP" >> "$LOG" 2>&1 </dev/null &
pid=$!

attempt=0
while [ "$attempt" -lt 5 ]; do
    if loop_matches_pid "$pid" && [ "$(cat "$PID_FILE" 2>/dev/null)" = "$pid" ]; then
        printf 'KWS Native Weather Probe: refresh started; interval=%s seconds.\n' "$REFRESH_SECONDS"
        exit 0
    fi
    sleep 1
    attempt=$((attempt + 1))
done

if loop_matches_pid "$pid"; then
    kill -TERM "$pid" >/dev/null 2>&1
    attempt=0
    while [ "$attempt" -lt 5 ] && loop_matches_pid "$pid"; do
        sleep 1
        attempt=$((attempt + 1))
    done
    loop_matches_pid "$pid" &&
        fail "refresh did not start cleanly; screen protection remains enabled"
fi
if [ -f "$SCREEN_GUARD_STATE" ]; then
    /bin/sh "$SCREEN_GUARD_STOP" >> "$LOG" 2>&1 ||
        fail "refresh did not start and screen setting could not be restored"
fi
fail "refresh process did not start; see /mnt/us/kws-native-weather-probe.log"
