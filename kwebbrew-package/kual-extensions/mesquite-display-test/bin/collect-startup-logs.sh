#!/bin/sh

REPORT="/mnt/us/kws-mesquite-error-diagnostics.txt"

: > "$REPORT" 2>/dev/null || exit 1

log() {
    printf '%s\n' "$*" >> "$REPORT"
}

scan_log() {
    path="$1"
    if [ ! -r "$path" ]; then
        log "log $path: absent-or-unreadable"
        return
    fi

    log "log $path: matching lines from full file"
    grep -i -n -E -C 2 \
        'com\.kws\.MesquiteDisplayTest|mesquite|application error|exception|:error:|fatal' \
        "$path" >> "$REPORT" 2>&1
    grep_status=$?
    if [ "$grep_status" -eq 1 ]; then
        log "  no matching entries"
    elif [ "$grep_status" -gt 1 ]; then
        log "  grep failed with status $grep_status"
    fi
}

log "Mesquite startup error diagnostics (read-only)"
log "collected: $(date 2>&1)"
log "effective user: $(id -u 2>&1)"
log "appmgrd start report:"
if [ -r /mnt/us/kws-mesquite-display-test-start.txt ]; then
    sed 's/^/  /' /mnt/us/kws-mesquite-display-test-start.txt >> "$REPORT" 2>&1
else
    log "  missing"
fi

log "registration state:"
if [ -r /var/local/mesquite-display-test-state/registration.state ]; then
    sed 's/^/  /' /var/local/mesquite-display-test-state/registration.state >> "$REPORT" 2>&1
else
    log "  missing"
fi

log "Mesquite app config:"
if [ -r /mnt/us/extensions/mesquite-display-test/app/bin/config.xml ]; then
    sed 's/^/  /' /mnt/us/extensions/mesquite-display-test/app/bin/config.xml >> "$REPORT" 2>&1
else
    log "  missing"
fi

log "available /var/log entries:"
if [ -d /var/log ]; then
    ls -la /var/log >> "$REPORT" 2>&1
else
    log "  /var/log is absent"
fi

scan_log /var/log/messages
scan_log /var/log/messages.1
scan_log /var/log/syslog
scan_log /var/log/system.log
scan_log /var/log/kual.log
scan_log /tmp/kual.log
scan_log /var/log/Xorg.0.log
scan_log /var/local/mesquite/mesquite.log
scan_log /var/local/mesquite/logs/mesquite.log

log "diagnostic completed; no appmgrd, Mesquite, or appreg actions performed"
printf 'Mesquite error diagnostics written to %s\n' "$REPORT"
