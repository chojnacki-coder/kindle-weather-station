#!/bin/sh
# Host test of the weather station loop with fake Kindle tools. With
# KWS_PREVIEW_OUT set, the first rendered PGM is copied there for inspection.

set -eu

BASE="$(CDPATH= cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/kws-fbink-live.XXXXXX")"
trap 'rm -rf "$T"' 0

fail() {
    printf 'FAIL: %s\n' "$*" >&2
    cat "$T/log" "$T/calls" >&2 2>/dev/null
    exit 1
}

mkdir -p "$T/ext/bin" "$T/tools" "$T/tmp"
cp "$BASE/bin/live-loop.sh" "$BASE/bin/restore-ui.sh" \
    "$BASE/bin/render-dashboard.awk" "$BASE/bin/font.dat" "$T/ext/bin/"

# The fixtures start at the current hour, as the real API does.
now="$(date +%s)"
stamp() { date -u -d "@$((now + 3600 + $1))" "+$2"; }
{
    printf 'latitude,longitude,elevation,utc_offset_seconds,timezone,timezone_abbreviation\r\n'
    printf '52.2,21.0,82.0,3600,Europe/Warsaw,GMT+1\r\n\r\n'
    printf 'time,temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_gusts_10m,is_day\r\n'
    printf '%s,5.4,0.6,79,3,20.9,44.3,1\r\n\r\n' "$(stamp 0 %Y-%m-%dT%H:%M)"
    printf 'time,temperature_2m,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,uv_index,is_day\r\n'
    i=0
    for h in 5.2:16:3 5.6:30:3 5.7:39:53 5.6:38:51 5.6:32:71 5.0:25:2 \
        4.6:17:0 4.0:7:45 -3.6:0:95; do
        rest="${h#*:}"
        printf '%s,%s,%s,%s,22.0,43.0,0.4,1\r\n' "$(stamp $((i * 3600)) %Y-%m-%dT%H:00)" \
            "${h%%:*}" "${rest%:*}" "${rest#*:}"
        i=$((i + 1))
    done
    printf '\r\ntime,weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max\r\n'
    i=0
    for d in 61:5.7:2.0:39 3:2.7:1.7:5 75:1.8:0.2:74 2:0.9:-3.1:40 0:-1.8:-12.1:0; do
        IFS=: read -r c hi lo p <<EOF
$d
EOF
        day="$(stamp $((i * 86400)) %Y-%m-%d)"
        printf '%s,%s,%s,%s,%sT07:44,%sT15:34,%s,0.5\r\n' "$day" "$c" "$hi" "$lo" "$day" "$day" "$p"
        i=$((i + 1))
    done
} > "$T/forecast.csv"
{
    printf 'latitude,longitude,elevation,utc_offset_seconds,timezone,timezone_abbreviation\r\n'
    printf '52.2,21.1,82.0,3600,Europe/Warsaw,GMT+1\r\n\r\n'
    printf 'time,european_aqi,pm2_5,pm10\r\n'
    printf '%s,38,14.2,21.0\r\n' "$(stamp 0 %Y-%m-%dT%H:00)"
} > "$T/air.csv"

# Each endpoint succeeds once, then fails, to exercise the offline path.
cat > "$T/tools/curl" <<EOF
#!/bin/sh
while [ "\$1" != "-o" ]; do shift; done
out="\$2"
case "\$3" in *air-quality*) name=air ;; *) name=forecast ;; esac
[ ! -e "$T/fetched-\$name" ] || exit 22
: > "$T/fetched-\$name"
cp "$T/\$name.csv" "\$out"
EOF
cat > "$T/tools/lipc-get-prop" <<EOF
#!/bin/sh
case "\$2" in
    preventScreenSaver) echo 0 ;;
    battLevel) echo 72 ;;
    state) cat "$T/state" ;;
esac
EOF
for tool in lipc-set-prop killall; do
    printf '#!/bin/sh\necho "%s $*" >> "%s"\n' "$tool" "$T/calls" > "$T/tools/$tool"
done
# Presses "Power" after the draw number given in $T/limit.
cat > "$T/ext/bin/fbink" <<EOF
#!/bin/sh
echo "fbink \$*" >> "$T/calls"
for a in "\$@"; do
    case "\$a" in file=*) cp "\${a#file=}" "$T/last.pgm"
        [ -e "$T/first.pgm" ] || cp "\${a#file=}" "$T/first.pgm" ;; esac
done
[ "\$(grep -c '^fbink .*file=' "$T/calls")" -lt "\$(cat "$T/limit")" ] ||
    echo screenSaver > "$T/state"
EOF
chmod +x "$T"/tools/* "$T/ext/bin/fbink"

configure() {
    sed -e 's/^REFRESH_SECONDS=.*/REFRESH_SECONDS=0/' \
        -e "s/^MAX_CYCLES=.*/MAX_CYCLES=$1/" "$BASE/live.conf" > "$T/ext/live.conf"
}

run_loop() {
    rm -f "$T/calls" "$T/log" "$T"/fetched-*
    PATH="$T/tools:$PATH" KWS_EXT="$T/ext" KWS_TMP="$T/tmp" KWS_LOG="$T/log" \
        KWS_INPUT_DIR="$T/input" \
        KWS_KUAL_DELAY=0 KWS_SETTLE_DELAY=0 /bin/sh "$T/ext/bin/live-loop.sh"
}

draws() { grep -c '^fbink .*file=' "$T/calls" || true; }

assert_restored() {
    grep -q 'killall -CONT awesome' "$T/calls" || fail "awesome not resumed"
    grep -q 'disableEnablePillow enable' "$T/calls" || fail "pillow not enabled"
    grep -q 'preventScreenSaver 0' "$T/calls" || fail "screen saver setting not restored"
    [ -z "$(ls "$T/tmp")" ] || fail "temporary files left behind"
}

configure 2
echo 99 > "$T/limit"
echo active > "$T/state"
run_loop
[ "$(draws)" -eq 2 ] || fail "expected two draws"
grep -q 'cycle 2: API fetch FAILED' "$T/log" || fail "offline cycle not recorded"
! grep -q 'awk:' "$T/log" || fail "renderer reported errors"
assert_restored
[ "$(head -n 3 "$T/last.pgm" | tr '\n' ' ')" = "P5 600 800 255 " ] || fail "bad PGM header"
[ "$(wc -c < "$T/last.pgm")" -eq 480015 ] || fail "bad PGM size"
[ -z "${KWS_PREVIEW_OUT:-}" ] || cp "$T/first.pgm" "$KWS_PREVIEW_OUT"

# MAX_CYCLES=0 keeps refreshing until the user leaves.
configure 0
echo 3 > "$T/limit"
echo active > "$T/state"
run_loop
[ "$(draws)" -eq 3 ] || fail "continuous mode did not run until Power"
assert_restored

echo screenSaver > "$T/state"
run_loop
[ "$(draws)" -eq 0 ] || fail "drew after the power button"
assert_restored

# A key press or touch ends the station even while powerd still reports "active".
echo active > "$T/state"
mkdir "$T/input"
echo event > "$T/input/event0"
run_loop
grep -q 'input on device' "$T/log" || fail "input did not end the station"
[ "$(draws)" -eq 0 ] || fail "drew after input"
assert_restored

printf '%s\n' "Live dashboard tests passed."
