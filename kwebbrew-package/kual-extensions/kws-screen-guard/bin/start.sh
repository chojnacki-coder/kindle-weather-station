#!/bin/sh

STATE_DIR="/mnt/us/kws-screen-guard"
STATE_FILE="$STATE_DIR/preventScreenSaver.original"
GET_PROP="/usr/bin/lipc-get-prop"
SET_PROP="/usr/bin/lipc-set-prop"

fail() {
    printf 'KWS Screen Guard: %s\n' "$*" >&2
    exit 1
}

[ -x "$GET_PROP" ] || fail "lipc-get-prop not found"
[ -x "$SET_PROP" ] || fail "lipc-set-prop not found"

if [ -f "$STATE_FILE" ]; then
    previous="$(cat "$STATE_FILE" 2>/dev/null)" || fail "cannot read saved state"
else
    previous="$("$GET_PROP" com.lab126.powerd preventScreenSaver 2>&1)" ||
        fail "cannot read preventScreenSaver"
    case "$previous" in
        0|1) ;;
        *) fail "unexpected previous value: $previous" ;;
    esac
    mkdir -p "$STATE_DIR" || fail "cannot create state directory"
    printf '%s\n' "$previous" > "$STATE_FILE" || fail "cannot save previous value"
fi

case "$previous" in
    0|1) ;;
    *) fail "invalid saved value: $previous" ;;
esac

"$SET_PROP" com.lab126.powerd preventScreenSaver 1 >/dev/null 2>&1 ||
    fail "could not enable keep-awake"
current="$("$GET_PROP" com.lab126.powerd preventScreenSaver 2>&1)" ||
    fail "could not verify keep-awake"
[ "$current" = "1" ] || fail "keep-awake did not take effect (value: $current)"

printf 'KWS Screen Guard: screen saver prevention is on. Use Restore previous screen setting when finished.\n'
