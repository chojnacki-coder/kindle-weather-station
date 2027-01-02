#!/bin/sh

EXT="/mnt/us/extensions/kws-fbink-preview"
LOG="/mnt/us/kws-fbink-preview.log"
FORMAT="${1:-}"

fail() {
    printf 'KWS FBInk Preview: %s\n' "$*" >> "$LOG" 2>/dev/null
    printf 'KWS FBInk Preview: %s\n' "$*" >&2
    exit 1
}

case "$FORMAT" in
    600x800|800x600) ;;
    *) fail "unsupported calibration format: $FORMAT" ;;
esac

[ -f "$EXT/bin/fbink" ] || fail "FBInk binary missing; see README.md"
[ -x "$EXT/bin/fbink" ] || chmod 755 "$EXT/bin/fbink" 2>> "$LOG"
[ -x "$EXT/bin/fbink" ] || fail "FBInk binary is not executable"
[ -s "$EXT/assets/calibration-$FORMAT.png" ] ||
    fail "calibration image $FORMAT not found"
[ -r "$EXT/bin/draw-calibration.sh" ] || fail "draw script not found"

printf '\nKWS FBInk Preview started; format=%s; time=%s\n' \
    "$FORMAT" "$(date '+%Y-%m-%d %H:%M:%S')" >> "$LOG" ||
    fail "cannot write diagnostic log"

nohup /bin/sh "$EXT/bin/draw-calibration.sh" "$FORMAT" \
    >/dev/null 2>&1 </dev/null &
draw_pid=$!
sleep 1
kill -0 "$draw_pid" 2>/dev/null ||
    fail "delayed FBInk process did not start; see $LOG"

printf 'Delayed %s calibration queued; wait for KUAL to close and the image to appear.\n' \
    "$FORMAT" >> "$LOG"
printf 'KWS FBInk Preview: %s calibration queued; wait for KUAL to close and the image to appear.\n' \
    "$FORMAT"
