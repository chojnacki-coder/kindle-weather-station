#!/bin/sh

STATE_FILE="/mnt/us/kws-screen-guard/preventScreenSaver.original"
GET_PROP="/usr/bin/lipc-get-prop"
SET_PROP="/usr/bin/lipc-set-prop"

fail() {
    printf 'KWS Screen Guard: %s\n' "$*" >&2
    exit 1
}

[ -f "$STATE_FILE" ] || fail "no saved screen setting; nothing was changed"
[ -x "$GET_PROP" ] || fail "lipc-get-prop not found"
[ -x "$SET_PROP" ] || fail "lipc-set-prop not found"

previous="$(cat "$STATE_FILE" 2>/dev/null)" || fail "cannot read saved state"
case "$previous" in
    0|1) ;;
    *) fail "invalid saved value: $previous" ;;
esac

"$SET_PROP" com.lab126.powerd preventScreenSaver "$previous" >/dev/null 2>&1 ||
    fail "could not restore the previous screen setting"
current="$("$GET_PROP" com.lab126.powerd preventScreenSaver 2>&1)" ||
    fail "could not verify the restored setting"
[ "$current" = "$previous" ] || fail "restore did not take effect (value: $current)"
rm -f "$STATE_FILE" || fail "setting restored, but saved state could not be removed"

printf 'KWS Screen Guard: restored preventScreenSaver=%s.\n' "$previous"
