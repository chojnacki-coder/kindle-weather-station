#!/bin/sh
# Stops the live test, or restores the UI if the worker died without doing so.

EXT="${KWS_EXT:-/mnt/us/extensions/kws-fbink-preview}"
PID_FILE="${KWS_TMP:-/tmp}/kws-fbink-live.pid"

. "$EXT/bin/restore-ui.sh"

pid="$(cat "$PID_FILE" 2>/dev/null)"
if [ -n "$pid" ] && tr '\000' ' ' < "/proc/$pid/cmdline" 2>/dev/null | grep -q 'live-loop\.sh'; then
    kill "$pid"
    printf 'KWS FBInk Preview: live test stopping.\n'
else
    rm -f "$PID_FILE"
    restore_ui
    printf 'KWS FBInk Preview: no live test running; Kindle UI restored.\n'
fi
