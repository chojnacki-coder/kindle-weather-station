#!/bin/sh

EIPS="/usr/sbin/eips"
LOG="/mnt/us/kws-native-preview.log"
FORMAT="${1:-}"
IMAGE="/mnt/us/extensions/kws-native-preview/assets/calibration-$FORMAT.png"

fail() {
    printf 'KWS Native Preview: %s\n' "$*" >> "$LOG" 2>/dev/null
    "$EIPS" 0 0 "KWS preview failed; see log" >/dev/null 2>&1
    exit 1
}

[ "$FORMAT" = "600x800" ] || [ "$FORMAT" = "800x600" ] ||
    fail "unsupported calibration format: $FORMAT"

sleep 5

[ -x "$EIPS" ] || fail "eips not found after KUAL exit"
[ -s "$IMAGE" ] || fail "calibration image $FORMAT not found after KUAL exit"

"$EIPS" -c >> "$LOG" 2>&1 ||
    fail "eips could not clear the display; see /mnt/us/kws-native-preview.log"
"$EIPS" -g "$IMAGE" >> "$LOG" 2>&1 ||
    fail "eips could not display the test image; see /mnt/us/kws-native-preview.log"

printf 'Calibration image %s drawn after KUAL exit; no rotation or power settings changed.\n' \
    "$FORMAT" >> "$LOG"
