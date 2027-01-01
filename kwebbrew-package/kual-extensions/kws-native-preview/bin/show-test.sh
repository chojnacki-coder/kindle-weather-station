#!/bin/sh

EIPS="/usr/sbin/eips"
IMAGE="/mnt/us/extensions/kws-native-preview/assets/landscape-test.png"
LOG="/mnt/us/kws-native-preview.log"

fail() {
    printf 'KWS Native Preview: %s\n' "$*" >> "$LOG" 2>/dev/null
    printf 'KWS Native Preview: %s\n' "$*" >&2
    exit 1
}

printf 'KWS Native Preview started.\n' > "$LOG" ||
    fail "cannot write diagnostic log"
[ -x "$EIPS" ] || fail "eips not found"
[ -s "$IMAGE" ] || fail "landscape test image not found"

"$EIPS" -g "$IMAGE" >> "$LOG" 2>&1 ||
    fail "eips could not display the test image; see /mnt/us/kws-native-preview.log"
printf 'Test image sent to eips; no rotation or power settings changed.\n' >> "$LOG"
printf 'KWS Native Preview: test image sent to eips; no rotation or power settings changed.\n'
