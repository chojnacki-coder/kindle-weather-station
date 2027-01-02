#!/bin/sh

REPORT="/mnt/us/kws-mesquite-register-debug.txt"
TRACE="/mnt/us/kws-mesquite-register-debug.trace"

: > "$REPORT" 2>/dev/null || exit 1
: > "$TRACE" 2>/dev/null || exit 1

log() {
    printf '%s\n' "$*" >> "$REPORT"
}

log "Kindle Weather Station Mesquite registration debug"
log "phase: script entered"
log "shell: $0"
log "effective user: $(id -u 2>&1)"
log "path: /mnt/us/extensions/mesquite-display-test/bin/register-debug.sh"

check_path() {
    path="$1"
    if [ -e "$path" ]; then
        type="exists"
    else
        type="missing"
    fi
    if [ -L "$path" ]; then
        type="$type;symlink"
    fi
    log "$path: $type"
}
check_path "/bin/sh"
check_path "/usr/bin/mesquite"
check_path "/usr/bin/sqlite3"
check_path "/usr/bin/lipc-set-prop"
check_path "/var/local/appreg.db"
check_path "/mnt/us/extensions/mesquite-display-test/bin/common.sh"
check_path "/mnt/us/extensions/mesquite-display-test/bin/install.sh"
check_path "/mnt/us/extensions/mesquite-display-test/app/bin/config.xml"
check_path "/mnt/us/extensions/mesquite-display-test/app/bin/index.html"

report_directory_metadata() {
    path="$1"
    if [ -d "$path" ]; then
        metadata="$(stat -c '%u:%g %A' "$path" 2>&1)"
        log "directory metadata $path: $metadata"
    else
        log "directory metadata $path: absent"
    fi
}
report_directory_metadata "/var/local"
report_directory_metadata "/var/local/mesquite"
report_directory_metadata "/var/tmp"
report_directory_metadata "/tmp"
report_directory_metadata "/root"
report_directory_metadata "/var/lib"
report_directory_metadata "/"

uid_name="$(awk -F: '$3 == 9000 { print $1 ":" $3 ":" $4 }' /etc/passwd 2>&1)"
gid_name="$(awk -F: '$3 == 150 { print $1 ":" $3 }' /etc/group 2>&1)"
appreg_metadata="$(stat -c '%u:%g %A' /var/local/appreg.db 2>&1)"
log "UID 9000 account: ${uid_name:-not-found}"
log "GID 150 group: ${gid_name:-not-found}"
log "appreg metadata: $appreg_metadata"
mount_metadata="$(awk '$2 == "/" || $2 == "/var/local" { print $2 ":" $3 ":" $4 }' /proc/mounts 2>&1)"
log "root and /var/local mounts: ${mount_metadata:-not-found}"

log "required shared libraries:"
check_library() {
    library="$1"
    path="/var/local/mesquite/shared/javascripts/$library"
    if [ -r "$path" ]; then
        log "$path: readable"
    else
        log "$path: missing-or-unreadable"
    fi
}
check_library "Kindle.js"
check_library "logging.js"
check_library "eventing.js"
check_library "object.js"
check_library "storage.js"
check_library "applicationManager.js"

log "registration state:"
if [ -e /var/local/mesquite-display-test-state/registration.state ]; then
    log "state file: exists"
    sed 's/^/  /' /var/local/mesquite-display-test-state/registration.state >> "$REPORT" 2>&1
else
    log "state file: absent"
fi

log "appreg read-only checks:"
if [ -x /usr/bin/sqlite3 ] && [ -r /var/local/appreg.db ]; then
    integrity="$(/usr/bin/sqlite3 -batch -noheader /var/local/appreg.db 'PRAGMA integrity_check;' 2>&1)"
    log "integrity_check: $integrity"
    handler_count="$(/usr/bin/sqlite3 -batch -noheader /var/local/appreg.db "SELECT count(*) FROM handlerIds WHERE handlerId='com.kws.MesquiteDisplayTest';" 2>&1)"
    log "handlerId count: $handler_count"
    property_count="$(/usr/bin/sqlite3 -batch -noheader /var/local/appreg.db "SELECT count(*) FROM properties WHERE handlerId='com.kws.MesquiteDisplayTest';" 2>&1)"
    log "property count: $property_count"
    properties="$(/usr/bin/sqlite3 -batch -noheader /var/local/appreg.db "SELECT name || '=' || value FROM properties WHERE handlerId='com.kws.MesquiteDisplayTest' ORDER BY name;" 2>&1)"
    log "properties:"
    if [ -n "$properties" ]; then
        printf '%s\n' "$properties" | sed 's/^/  /' >> "$REPORT"
    else
        log "  none"
    fi
else
    log "appreg cannot be queried"
fi

log "source check:"
if [ -r /mnt/us/extensions/mesquite-display-test/bin/common.sh ]; then
    log "common.sh: readable"
    sh -n /mnt/us/extensions/mesquite-display-test/bin/common.sh >> "$TRACE" 2>&1
    log "common.sh syntax status: $?"
else
    log "common.sh: unreadable"
fi

if [ -r /mnt/us/extensions/mesquite-display-test/bin/install.sh ]; then
    log "install.sh: readable"
    sh -n /mnt/us/extensions/mesquite-display-test/bin/install.sh >> "$TRACE" 2>&1
    log "install.sh syntax status: $?"
else
    log "install.sh: unreadable"
fi

log "phase: read-only debug completed"
log "phase: no appreg write performed"
log "trace: /mnt/us/kws-mesquite-register-debug.trace"
printf 'Mesquite registration debug written to /mnt/us/kws-mesquite-register-debug.txt\n'
