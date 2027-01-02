#!/bin/sh

EXT="/mnt/us/extensions/kws-fbink-preview"
WEATHER_REPORT="/mnt/us/kws-native-weather-probe.txt"
LOG="/mnt/us/kws-fbink-weather.log"

fail() {
    printf 'KWS FBInk Weather: %s\n' "$*" >> "$LOG" 2>/dev/null
    printf 'KWS FBInk Weather: %s\n' "$*" >&2
    exit 1
}

[ -f "$EXT/bin/fbink" ] || fail "FBInk binary missing"
[ -x "$EXT/bin/fbink" ] || chmod 755 "$EXT/bin/fbink" 2>> "$LOG"
[ -x "$EXT/bin/fbink" ] || fail "FBInk binary is not executable"
[ -s "$WEATHER_REPORT" ] ||
    fail "weather sample missing; run KWS Native Weather Probe first"
[ -r "$EXT/bin/draw-weather-sample.sh" ] || fail "weather draw script not found"

printf '\nKWS FBInk Weather started; time=%s\n' \
    "$(date '+%Y-%m-%d %H:%M:%S')" >> "$LOG" ||
    fail "cannot write diagnostic log"

nohup /bin/sh "$EXT/bin/draw-weather-sample.sh" \
    >/dev/null 2>&1 </dev/null &
draw_pid=$!
sleep 1
kill -0 "$draw_pid" 2>/dev/null ||
    fail "delayed weather renderer did not start; see $LOG"

printf 'Delayed weather snapshot queued; wait for KUAL to close and the screen to update.\n' \
    >> "$LOG"
printf 'KWS FBInk Weather: weather snapshot queued; wait for KUAL to close and the screen to update.\n'
