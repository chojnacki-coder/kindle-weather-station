#!/bin/sh

BASE="/mnt/us/extensions/kws-native-weather-probe"
CONFIG="$BASE/weather.conf"
PARSER="$BASE/bin/parse-open-meteo-csv.awk"
EIPS="/usr/sbin/eips"
REPORT="/mnt/us/kws-native-weather-probe.txt"
CSV="/tmp/kws-native-weather-probe-$$.csv"
REPORT_TMP="$REPORT.tmp.$$"
EIPS_OUTPUT="$REPORT_TMP.eips"

draw_message() {
    message="$1"
    [ -x "$EIPS" ] && "$EIPS" 0 18 "$message" >/dev/null 2>&1
}

fail() {
    message="$1"
    printf 'Weather probe failed: %s\n' "$message" > "$REPORT"
    draw_message "Weather probe failed; see report"
    printf 'KWS Native Weather Probe: %s\n' "$message" >&2
    exit 1
}

cleanup() {
    rm -f "$CSV" "$REPORT_TMP" "$EIPS_OUTPUT"
}
trap cleanup 0

if ! printf 'Weather probe started.\n' > "$REPORT"; then
    printf 'KWS Native Weather Probe: cannot write report to USB storage\n' >&2
    exit 1
fi

[ -r "$CONFIG" ] || fail "configuration file not found"
# This is a local, user-editable configuration shipped with the extension.
. "$CONFIG"

case "$LATITUDE" in
    ''|*[!0-9.-]*) fail "invalid latitude in weather.conf" ;;
esac
case "$LONGITUDE" in
    ''|*[!0-9.-]*) fail "invalid longitude in weather.conf" ;;
esac
case "$TIMEZONE" in
    ''|*[!A-Za-z0-9_/-]*) fail "invalid timezone in weather.conf" ;;
esac
[ -n "$LOCATION_LABEL" ] || fail "location label is empty"
[ -r "$PARSER" ] || fail "CSV parser not found"
[ -x "$EIPS" ] || fail "eips not found"

TIMEZONE_URL="$(printf '%s' "$TIMEZONE" | sed 's|/|%2F|g')"
URL="https://api.open-meteo.com/v1/forecast?latitude=$LATITUDE&longitude=$LONGITUDE"
URL="$URL&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code"
URL="$URL&hourly=temperature_2m,precipitation_probability,weather_code"
URL="$URL&forecast_days=2&timezone=$TIMEZONE_URL&format=csv"

fetched="no"
if command -v curl >/dev/null 2>&1; then
    if curl -fLsS --max-time 20 -o "$CSV" "$URL" 2>/dev/null; then
        fetched="yes"
    fi
fi
if [ "$fetched" != "yes" ] && command -v wget >/dev/null 2>&1; then
    if wget -q -T 20 -O "$CSV" "$URL" 2>/dev/null; then
        fetched="yes"
    fi
fi
[ "$fetched" = "yes" ] || fail "weather download failed; check Wi-Fi and HTTPS access"
[ -s "$CSV" ] || fail "weather API returned an empty response"

if ! awk -v location="$LOCATION_LABEL" -f "$PARSER" "$CSV" > "$REPORT_TMP"; then
    fail "weather response could not be parsed; see API connectivity and CSV format"
fi
mv "$REPORT_TMP" "$REPORT" || fail "cannot save report to USB storage"

row=18
while IFS= read -r line; do
    if ! "$EIPS" 0 "$row" "$line" >"$EIPS_OUTPUT" 2>&1; then
        eips_details="$(cat "$EIPS_OUTPUT")"
        fail "eips could not draw text at row $row${eips_details:+: $eips_details}"
    fi
    row=$((row + 1))
done < "$REPORT"

printf 'KWS Native Weather Probe: sample drawn; no power, rotation, or Framework settings changed.\n'
