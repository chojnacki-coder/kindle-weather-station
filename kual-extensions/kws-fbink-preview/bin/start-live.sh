#!/bin/sh

EXT="${KWS_EXT:-/mnt/us/extensions/kws-fbink-preview}"
TMP="${KWS_TMP:-/tmp}"
LOG="${KWS_LOG:-/mnt/us/kws-fbink-live.log}"
PID_FILE="$TMP/kws-fbink-live.pid"

fail() {
    printf 'KWS FBInk Preview: %s\n' "$*" >> "$LOG" 2>/dev/null
    printf 'KWS FBInk Preview: %s\n' "$*" >&2
    exit 1
}

pid="$(cat "$PID_FILE" 2>/dev/null)"
if [ -n "$pid" ] && tr '\000' ' ' < "/proc/$pid/cmdline" 2>/dev/null | grep -q 'live-loop\.sh'; then
    fail "live test is already running"
fi

[ -x "$EXT/bin/fbink" ] || chmod 755 "$EXT/bin/fbink" 2>> "$LOG"
[ -x "$EXT/bin/fbink" ] || fail "FBInk binary missing or not executable"
[ -r "$EXT/bin/render-dashboard.awk" ] || fail "renderer not found"
[ -r "$EXT/bin/font.dat" ] || fail "font data not found"
[ -r "$EXT/live.conf" ] || fail "live.conf not found"
for tool in awk lipc-get-prop lipc-set-prop killall; do
    command -v "$tool" >/dev/null 2>&1 || fail "$tool not found"
done
command -v curl >/dev/null 2>&1 || command -v wget >/dev/null 2>&1 ||
    fail "neither curl nor wget found"

probe="$("$EXT/bin/fbink" --eval 2>&1)" || fail "FBInk device probe failed"
for expected in 'Basic 3' 'Jaeger' 'Rex' 'lineLength=608'; do
    case "$probe" in
        *"$expected"*) ;;
        *) fail "unexpected device (no '$expected'); live test not started" ;;
    esac
done

printf '\nlive test started %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" > "$LOG" ||
    fail "cannot write log"
nohup /bin/sh "$EXT/bin/live-loop.sh" >/dev/null 2>&1 </dev/null &
printf 'KWS FBInk Preview: live test starting; touch the screen to leave it.\n'
