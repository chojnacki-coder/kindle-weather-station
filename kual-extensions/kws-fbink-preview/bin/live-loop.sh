#!/bin/sh
# Foreground worker of the weather station; started detached by start-live.sh.

EXT="${KWS_EXT:-/mnt/us/extensions/kws-fbink-preview}"
TMP="${KWS_TMP:-/tmp}"
LOG="${KWS_LOG:-/mnt/us/kws-fbink-live.log}"
FBINK="$EXT/bin/fbink"
CSV="$TMP/kws-fbink-live.csv"
AIR="$TMP/kws-fbink-live.air"
PGM="$TMP/kws-fbink-live.pgm"
PID_FILE="$TMP/kws-fbink-live.pid"
INPUT_FLAG="$TMP/kws-fbink-live.input"
INPUT_PIDS=""

log() { printf '%s %s\n' "$(date '+%H:%M:%S')" "$*" >> "$LOG" 2>/dev/null; }

. "$EXT/live.conf"
. "$EXT/bin/restore-ui.sh"

cleanup() {
    trap - 0 INT TERM
    [ -z "$INPUT_PIDS" ] || kill $INPUT_PIDS 2>/dev/null
    restore_ui
    rm -f "$CSV" "$CSV.new" "$AIR" "$AIR.new" "$PGM" "$PID_FILE" "$INPUT_FLAG".*
    log "stopped; Kindle UI restored"
}
trap cleanup 0
trap 'exit 0' INT TERM

echo $$ > "$PID_FILE"

TIMEZONE_URL="$(printf '%s' "$TIMEZONE" | sed 's|/|%2F|g')"
URL="https://api.open-meteo.com/v1/forecast?latitude=$LATITUDE&longitude=$LONGITUDE"
URL="$URL&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_gusts_10m,is_day"
URL="$URL&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,uv_index,is_day"
URL="$URL&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max"
URL="$URL&forecast_days=5&forecast_hours=24&timezone=$TIMEZONE_URL&format=csv"
AIR_URL="https://air-quality-api.open-meteo.com/v1/air-quality?latitude=$LATITUDE&longitude=$LONGITUDE"
AIR_URL="$AIR_URL&current=european_aqi,pm2_5,pm10&timezone=$TIMEZONE_URL&format=csv"

# Downloads $1 to $2, keeping the previous file if the request fails.
fetch() {
    if command -v curl >/dev/null 2>&1; then
        curl -fLsS --max-time 20 -o "$2.new" "$1" 2>> "$LOG"
    else
        wget -q -T 20 -O "$2.new" "$1" 2>> "$LOG"
    fi && [ -s "$2.new" ] && mv -f "$2.new" "$2"
}

battery() {
    level="$(lipc-get-prop com.lab126.powerd battLevel 2>/dev/null)"
    [ -n "$level" ] || level="$(gasgauge-info -c 2>/dev/null)"
    printf '%s' "$level" | tr -dc '0-9'
}

PALETTE="$(printf '\001\021\042\063\104\125\146\167\210\231\252\273\314\335\356\377')"

# Let KUAL close before touching the UI.
sleep "${KWS_KUAL_DELAY:-5}"

current="$(lipc-get-prop com.lab126.powerd preventScreenSaver 2>/dev/null)"
case "$current" in
    0|1) [ -f "$SAVED_SLEEP" ] || echo "$current" > "$SAVED_SLEEP"
         lipc-set-prop com.lab126.powerd preventScreenSaver 1 2>> "$LOG" ;;
esac
lipc-set-prop com.lab126.pillow disableEnablePillow disable 2>> "$LOG" ||
    log "warning: could not disable pillow"
sleep "${KWS_SETTLE_DELAY:-3}"
killall -STOP awesome 2>> "$LOG" || log "warning: could not pause awesome"

# Passive readers: the first touch or key press on any input device ends the
# test, even if the power state does not change.
n=0
for dev in "${KWS_INPUT_DIR:-/dev/input}"/event*; do
    [ -e "$dev" ] || continue
    n=$((n + 1))
    dd if="$dev" of="$INPUT_FLAG.$n" bs=16 count=1 2>/dev/null &
    INPUT_PIDS="$INPUT_PIDS $!"
done
log "watching $n input devices"

leave_on_input() {
    for flag in "$INPUT_FLAG".*; do
        if [ -s "$flag" ]; then
            log "input on device ${flag##*.}; leaving the dashboard"
            exit 0
        fi
    done
}

leave_if_not_active() {
    leave_on_input
    state="$(lipc-get-prop com.lab126.powerd state 2>/dev/null)"
    case "$state" in
        ''|active) ;;
        *) log "power state is '$state'; leaving the dashboard"; exit 0 ;;
    esac
}

cycle=0
fetched=0
while [ "$MAX_CYCLES" -eq 0 ] || [ "$cycle" -lt "$MAX_CYCLES" ]; do
    cycle=$((cycle + 1))
    started="$(date +%s)"

    offline=0
    interval="$REFRESH_SECONDS"
    if fetch "$URL" "$CSV"; then
        fetched="$started"
        log "cycle $cycle: API fetch OK"
    else
        offline=1
        # Retry sooner, for example while Wi-Fi is still reconnecting.
        [ "$interval" -le 60 ] || interval=60
        log "cycle $cycle: API fetch FAILED"
    fi
    fetch "$AIR_URL" "$AIR" || log "cycle $cycle: air quality fetch FAILED"
    leave_if_not_active

    # Rare updates can afford a full flash, which clears E-Ink ghosting.
    flash=""
    if [ "$REFRESH_SECONDS" -ge 60 ] || [ $((cycle % 10)) -eq 1 ]; then
        flash="-f"
    fi

    air_file=""
    [ -s "$AIR" ] && air_file="$AIR"

    if [ -s "$CSV" ] && LC_ALL=C awk \
        -v PALETTE="$PALETTE" -v FONT="$EXT/bin/font.dat" \
        -v LOCATION="$LOCATION_LABEL" -v EPOCH="$(date +%s)" \
        -v FETCHED="$fetched" -v OFFLINE="$offline" -v BATTERY="$(battery)" \
        -f "$EXT/bin/render-dashboard.awk" "$CSV" $air_file > "$PGM" 2>> "$LOG"; then
        "$FBINK" -q $flash -g "file=$PGM" >> "$LOG" 2>&1 ||
            log "cycle $cycle: FBInk draw FAILED"
        log "cycle $cycle: drawn in $(($(date +%s) - started)) s"
    else
        log "cycle $cycle: no usable weather data"
        "$FBINK" -q -m -M "BRAK DANYCH - SPRAWDZ WI-FI" >> "$LOG" 2>&1
    fi

    # The last image also stays for one interval before the UI is restored.
    tick=0
    while [ "$(($(date +%s) - started))" -lt "$interval" ]; do
        tick=$((tick + 1))
        if [ $((tick % 5)) -eq 1 ]; then leave_if_not_active; else leave_on_input; fi
        sleep 1
    done
done
