#!/bin/sh
set -eu

PARSER="kwebbrew-package/kual-extensions/kws-native-weather-probe/bin/parse-open-meteo-csv.awk"

actual="$(awk -v location="Warszawa / Praga Poludnie" -f "$PARSER" <<'CSV'
latitude,longitude,elevation,utc_offset_seconds,timezone,timezone_abbreviation
52.23,21.08,82,3600,Europe/Warsaw,GMT+1

time,temperature_2m (C),apparent_temperature (C),relative_humidity_2m (%),weather_code (wmo code)
2027-01-01T12:00,5.6,1.9,70,1

time,temperature_2m (C),precipitation_probability (%),weather_code (wmo code)
2027-01-01T11:00,5.2,0,2
2027-01-01T12:00,5.6,0,1
2027-01-01T13:00,5.8,0,0
2027-01-01T14:00,5.8,5,0
2027-01-01T15:00,5.4,10,3
CSV
)"
expected="$(cat <<'EXPECTED'
Pogoda 12:00 Pogodnie
5.6C odcz1.9C wilg70
13h 5.8C op0 14h 5.8C op5
EXPECTED
)"
[ "$actual" = "$expected" ] || {
    printf 'Unexpected parser output:\n%s\n' "$actual" >&2
    exit 1
}

if printf '%s\n' "$actual" | awk 'length($0) > 30 { exit 1 }'; then
    :
else
    printf 'Parser output contains a line longer than 30 characters.\n' >&2
    exit 1
fi

if printf 'not a CSV response\n' | awk -f "$PARSER" >/dev/null 2>&1; then
    printf 'Parser accepted an invalid response.\n' >&2
    exit 1
fi

printf 'Native weather probe parser tests passed.\n'
