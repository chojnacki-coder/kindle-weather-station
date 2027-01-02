#!/bin/sh

set -eu

BASE="$(CDPATH= cd "$(dirname "$0")/.." && pwd)"
TEST_DIR="$(mktemp -d "${TMPDIR:-/tmp}/kws-fbink-test.XXXXXX")"
cleanup() {
    rm -f "$TEST_DIR/fbink" "$TEST_DIR/loader" "$TEST_DIR/report" \
        "$TEST_DIR/log" "$TEST_DIR/draw" "$TEST_DIR/render.sh"
    rmdir "$TEST_DIR"
}
trap cleanup 0

cat > "$TEST_DIR/fbink" <<'EOF'
#!/bin/sh
if [ "$1" = "--eval" ]; then
    printf '%s\n' "Basic 3 Jaeger Rex lineLength=608"
    exit 0
fi
[ "$#" -eq 6 ] || exit 1
[ "$1" = "-c" ] && [ "$2" = "-m" ] && [ "$3" = "-M" ] &&
    [ "$4" = "-S" ] && [ "$5" = "2" ] || exit 1
printf '%s' "$6" > "$KWS_TEST_DRAW"
EOF
chmod +x "$TEST_DIR/fbink"
: > "$TEST_DIR/loader"
export KWS_TEST_DRAW="$TEST_DIR/draw"

sed \
    -e "s@^EXT=.*@EXT=\"$TEST_DIR\"@" \
    -e "s@^FBINK=.*@FBINK=\"$TEST_DIR/fbink\"@" \
    -e "s@^WEATHER_REPORT=.*@WEATHER_REPORT=\"$TEST_DIR/report\"@" \
    -e "s@^LOG=.*@LOG=\"$TEST_DIR/log\"@" \
    -e "s@/lib/ld-linux.so.3@$TEST_DIR/loader@g" \
    -e 's/^sleep 5$/:/' \
    "$BASE/bin/draw-weather-sample.sh" > "$TEST_DIR/render.sh"

cat > "$TEST_DIR/report" <<'EOF'
Pogoda 10:00 Pogodnie
5.2C odcz3C wilg70
11h 5.2C op16 12h 5.6C op30
EOF
if ! /bin/sh "$TEST_DIR/render.sh"; then
    cat "$TEST_DIR/log" >&2
    exit 1
fi
actual="$(cat "$TEST_DIR/draw")"
expected="$(printf '%s\n%s\n%s\n%s' \
    "KWS POGODA" "Pogoda 10:00 Pogodnie" "5.2C odcz3C wilg70" \
    "11h 5.2C op16 12h 5.6C op30")"
[ "$actual" = "$expected" ] || {
    printf '%s\n' "Weather text was not passed as one four-line argument." >&2
    exit 1
}

rm -f "$TEST_DIR/draw"
printf 'Weather probe failed: download failed\n' > "$TEST_DIR/report"
if /bin/sh "$TEST_DIR/render.sh"; then
    printf '%s\n' "Invalid report was accepted." >&2
    exit 1
fi
[ ! -e "$TEST_DIR/draw" ] || {
    printf '%s\n' "Invalid report was rendered." >&2
    exit 1
}
printf '%s\n' "Weather renderer tests passed."
