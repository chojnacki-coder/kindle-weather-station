#!/bin/sh

EXT="/mnt/us/extensions/kws-fbink-preview"
FBINK="$EXT/bin/fbink"
LOG="/mnt/us/kws-fbink-preview.log"
PROBE="/mnt/us/kws-fbink-preview-probe.log"
FORMAT="${1:-}"
IMAGE="$EXT/assets/calibration-$FORMAT.png"

fail() {
    printf 'KWS FBInk Preview: %s\n' "$*" >> "$LOG" 2>/dev/null
    exit 1
}

case "$FORMAT" in
    600x800|800x600) ;;
    *) fail "unsupported calibration format: $FORMAT" ;;
esac

sleep 5

[ -f "$FBINK" ] || fail "FBInk binary missing after KUAL exit"
[ -x "$FBINK" ] || chmod 755 "$FBINK" 2>> "$LOG"
[ -x "$FBINK" ] || fail "FBInk binary is not executable after KUAL exit"
[ -s "$IMAGE" ] || fail "calibration image $FORMAT not found after KUAL exit"
[ -e /lib/ld-linux.so.3 ] || fail "required ARM glibc loader /lib/ld-linux.so.3 not found"

if "$FBINK" --eval > "$PROBE" 2>&1; then
    cat "$PROBE" >> "$LOG"
else
    cat "$PROBE" >> "$LOG" 2>/dev/null
    fail "FBInk device probe failed; see $LOG"
fi

grep -q 'Basic 3' "$PROBE" ||
    fail "FBInk did not identify this device as Kindle Basic 3; image not drawn"
grep -q 'Jaeger' "$PROBE" ||
    fail "FBInk did not identify the KT4 codename; image not drawn"
grep -q 'Rex' "$PROBE" ||
    fail "FBInk did not identify the Rex platform; image not drawn"
grep -q 'lineLength=608' "$PROBE" ||
    fail "FBInk framebuffer line length did not match KT4; image not drawn"

if "$FBINK" -c -g "file=$IMAGE,w=-2,h=-2" >> "$LOG" 2>&1; then
    printf 'FBInk drew %s using auto-fit scaling; no rotation or system settings changed.\n' \
        "$FORMAT" >> "$LOG"
else
    fail "FBInk could not draw calibration image $FORMAT; see $LOG"
fi
