#!/bin/sh

EIPS="/usr/sbin/eips"
DRAW="/mnt/us/extensions/kws-native-preview/bin/draw-test.sh"
LOG="/mnt/us/kws-native-preview.log"
FORMAT="${1:-600x800}"

fail() {
    printf 'KWS Native Preview: %s\n' "$*" >> "$LOG" 2>/dev/null
    printf 'KWS Native Preview: %s\n' "$*" >&2
    exit 1
}

case "$FORMAT" in
    600x800|800x600) ;;
    *) fail "unsupported calibration format: $FORMAT" ;;
esac

printf '\nKWS Native Preview started; format=%s; time=%s\n' \
    "$FORMAT" "$(date '+%Y-%m-%d %H:%M:%S')" >> "$LOG" ||
    fail "cannot write diagnostic log"
[ -x "$EIPS" ] || fail "eips not found"
[ -s "/mnt/us/extensions/kws-native-preview/assets/calibration-$FORMAT.png" ] ||
    fail "calibration image $FORMAT not found"
[ -r "$DRAW" ] || fail "delayed draw script not found"

nohup /bin/sh "$DRAW" "$FORMAT" >/dev/null 2>&1 </dev/null &
draw_pid=$!
sleep 1
kill -0 "$draw_pid" 2>/dev/null ||
    fail "delayed draw process did not start; see /mnt/us/kws-native-preview.log"

printf 'Delayed %s calibration queued; KUAL will close before eips draws the image.\n' \
    "$FORMAT" >> "$LOG"
printf 'KWS Native Preview: %s calibration queued; wait for KUAL to close and the image to appear.\n' \
    "$FORMAT"
