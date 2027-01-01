#!/bin/sh

BASE="/mnt/us/extensions/kws-native-weather-probe"
CONFIG="$BASE/weather.conf"
PID_FILE="/mnt/us/kws-native-weather-probe.pid"
LOG="/mnt/us/kws-native-weather-probe.log"
SCREEN_GUARD_STOP="/mnt/us/extensions/kws-screen-guard/bin/stop.sh"
SLEEP_PID=""
STOP_REQUESTED="no"

log() {
    printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >> "$LOG"
}

cleanup() {
    if [ -n "$SLEEP_PID" ]; then
        kill "$SLEEP_PID" >/dev/null 2>&1
    fi
    rm -f "$PID_FILE"
    if [ -x "$SCREEN_GUARD_STOP" ]; then
        /bin/sh "$SCREEN_GUARD_STOP" >> "$LOG" 2>&1 ||
            log "ERROR: could not restore the previous screen setting; use KWS Screen Guard"
    else
        log "ERROR: KWS Screen Guard stop script is missing"
    fi
}

request_stop() {
    STOP_REQUESTED="yes"
    if [ -n "$SLEEP_PID" ]; then
        kill "$SLEEP_PID" >/dev/null 2>&1
    fi
}

trap cleanup 0
trap request_stop HUP INT TERM

. "$CONFIG" || {
    log "ERROR: could not read weather configuration"
    exit 1
}
case "$REFRESH_SECONDS" in
    ''|*[!0-9]*) log "ERROR: invalid REFRESH_SECONDS"; exit 1 ;;
esac
[ "$REFRESH_SECONDS" -ge 10 ] || {
    log "ERROR: REFRESH_SECONDS must be at least 10"
    exit 1
}

printf '%s\n' "$$" > "$PID_FILE" || {
    log "ERROR: could not write refresh PID"
    exit 1
}
log "refresh loop started; interval=$REFRESH_SECONDS seconds"

while [ "$STOP_REQUESTED" = "no" ]; do
    if /bin/sh "$BASE/bin/show-weather.sh" >> "$LOG" 2>&1; then
        log "weather refresh succeeded"
    else
        log "ERROR: weather refresh failed"
    fi
    [ "$STOP_REQUESTED" = "no" ] || break

    sleep "$REFRESH_SECONDS" &
    SLEEP_PID=$!
    wait "$SLEEP_PID"
    sleep_status=$?
    SLEEP_PID=""
    [ "$STOP_REQUESTED" = "no" ] || break
    if [ "$sleep_status" -ne 0 ]; then
        log "ERROR: refresh interval sleep failed"
        exit 1
    fi
done

log "refresh loop stopped"
