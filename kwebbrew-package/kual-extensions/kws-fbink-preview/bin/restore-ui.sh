# Sourced by live-loop.sh and stop-live.sh. Undoes the temporary fullscreen state.

SAVED_SLEEP="${KWS_TMP:-/tmp}/kws-fbink-live.preventScreenSaver"

restore_ui() {
    killall -CONT awesome 2>/dev/null
    lipc-set-prop com.lab126.pillow disableEnablePillow enable 2>/dev/null
    if [ -f "$SAVED_SLEEP" ]; then
        lipc-set-prop com.lab126.powerd preventScreenSaver "$(cat "$SAVED_SLEEP")" 2>/dev/null &&
            rm -f "$SAVED_SLEEP"
    fi
    # Makes the framework repaint Home over the dashboard.
    lipc-set-prop com.lab126.appmgrd start app://com.lab126.booklet.home 2>/dev/null
}
