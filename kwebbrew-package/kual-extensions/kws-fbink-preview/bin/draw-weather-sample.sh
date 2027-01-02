#!/bin/sh

EXT="/mnt/us/extensions/kws-fbink-preview"
FBINK="$EXT/bin/fbink"
WEATHER_REPORT="/mnt/us/kws-native-weather-probe.txt"
LOG="/mnt/us/kws-fbink-weather.log"
DEVICE_PROBE="/tmp/kws-fbink-device-$$.txt"
WEATHER_LINES="/tmp/kws-fbink-weather-$$.txt"

fail() {
    printf 'KWS FBInk Weather: %s\n' "$*" >> "$LOG" 2>/dev/null
    exit 1
}

cleanup() {
    rm -f "$DEVICE_PROBE" "$WEATHER_LINES"
}
trap cleanup 0

sleep 5

[ -f "$FBINK" ] || fail "FBInk binary missing after KUAL exit"
[ -x "$FBINK" ] || chmod 755 "$FBINK" 2>> "$LOG"
[ -x "$FBINK" ] || fail "FBInk binary is not executable after KUAL exit"
[ -e /lib/ld-linux.so.3 ] || fail "required ARM glibc loader /lib/ld-linux.so.3 not found"
[ -r "$WEATHER_REPORT" ] || fail "weather report missing; fetch a sample before rendering"

if "$FBINK" --eval > "$DEVICE_PROBE" 2>&1; then
    cat "$DEVICE_PROBE" >> "$LOG"
else
    cat "$DEVICE_PROBE" >> "$LOG" 2>/dev/null
    fail "FBInk device probe failed; see $LOG"
fi

grep -q 'Basic 3' "$DEVICE_PROBE" ||
    fail "FBInk did not identify this device as Kindle Basic 3; screen unchanged"
grep -q 'Jaeger' "$DEVICE_PROBE" ||
    fail "FBInk did not identify the KT4 codename; screen unchanged"
grep -q 'Rex' "$DEVICE_PROBE" ||
    fail "FBInk did not identify the Rex platform; screen unchanged"
grep -q 'lineLength=608' "$DEVICE_PROBE" ||
    fail "FBInk framebuffer line length did not match KT4; screen unchanged"

if ! awk 'END { if (NR != 3) exit 1 }' "$WEATHER_REPORT"; then
    fail "weather report must contain three rows; fetch a fresh sample first"
fi

if ! cat "$WEATHER_REPORT" > "$WEATHER_LINES"; then
    fail "could not read weather report"
fi
{
    IFS= read -r current_line || fail "weather report has no current conditions"
    IFS= read -r details_line || fail "weather report has no current details"
    IFS= read -r forecast_line || fail "weather report has no hourly forecast"
} < "$WEATHER_LINES"

case "$current_line" in
    "Pogoda "*) ;;
    *) fail "weather report does not contain a valid current-conditions row" ;;
esac
[ -n "$details_line" ] || fail "weather report has an empty current-details row"
[ -n "$forecast_line" ] || fail "weather report has an empty hourly-forecast row"

weather_text="$(printf '%s\n%s\n%s\n%s' \
    "KWS POGODA" "$current_line" "$details_line" "$forecast_line")" ||
    fail "could not prepare weather text"

if "$FBINK" -c -m -M -S 2 "$weather_text" \
    >> "$LOG" 2>&1; then
    printf 'Rendered the latest three-row weather sample with FBInk; no auto-refresh or system settings changed.\n' \
        >> "$LOG"
else
    fail "FBInk could not render the weather sample; see $LOG"
fi
