#!/bin/sh

EXT_DIR="/mnt/us/extensions/mesquite-display-test"
APP_DIR="$EXT_DIR/app/bin"
APPREG="/var/local/appreg.db"
SQLITE="/usr/bin/sqlite3"
MESQUITE="/usr/bin/mesquite"
LIPC_SET_PROP="/usr/bin/lipc-set-prop"
APP_ID="com.kws.MesquiteDisplayTest"
APP_COMMAND="$MESQUITE -l $APP_ID -c $APP_DIR/"
UNLOAD_POLICY="unloadOnPause"
REGISTERED_ROWS="handlerIds:$APP_ID;properties:command,unloadPolicy"
STATE_PARENT="/var/local"
STATE_DIR="/var/local/mesquite-display-test-state"
STATE_FILE="$STATE_DIR/registration.state"
LOCK_DIR="$STATE_DIR/.registration-lock"

fail() {
    printf 'Mesquite Display Test: %s\n' "$*" >&2
    exit 1
}

cleanup_lock() {
    rmdir "$LOCK_DIR" 2>/dev/null || true
}

state_parent_is_trusted() {
    [ -d "$STATE_PARENT" ] && [ ! -L "$STATE_PARENT" ] || return 1
    parent_metadata="$(stat -c '%u:%g %A' "$STATE_PARENT" 2>/dev/null)" || return 1

    if [ "$parent_metadata" = "0:0 drwxr-xr-x" ]; then
        return 0
    fi

    # KT4's app registry already grants javausers write access to this parent.
    [ "$parent_metadata" = "9000:150 drwxrwsr-x" ] || return 1
    appreg_metadata="$(stat -c '%u:%g %A' "$APPREG" 2>/dev/null)" || return 1
    [ "$appreg_metadata" = "9000:150 -rw-rw-r--" ] && [ -w "$APPREG" ]
}

state_directory_is_secure() {
    state_parent_is_trusted || return 1

    [ -d "$STATE_DIR" ] && [ ! -L "$STATE_DIR" ] || return 1
    state_metadata="$(stat -c '%u %A' "$STATE_DIR" 2>/dev/null)" || return 1
    [ "$state_metadata" = "0 drwx------" ]
}

ensure_state_directory() {
    state_parent_is_trusted ||
        fail "trusted state parent is unavailable: $STATE_PARENT"

    if [ ! -e "$STATE_DIR" ] && [ ! -L "$STATE_DIR" ]; then
        (umask 077; mkdir -m 700 "$STATE_DIR") ||
            fail "cannot create private state directory"
    fi
    state_directory_is_secure ||
        fail "state directory is not a private, root-owned directory"
}

acquire_lock() {
    umask 077
    ensure_state_directory
    mkdir "$LOCK_DIR" 2>/dev/null || fail "another registration action is active"
    trap cleanup_lock 0
    trap 'exit 1' HUP INT TERM
}

require_root() {
    user_id="$(id -u 2>/dev/null)" || fail "cannot determine effective user"
    [ "$user_id" = "0" ] || fail "run this action from KUAL with root privileges"
}

require_sqlite() {
    [ -x "$SQLITE" ] || fail "sqlite3 is not available at $SQLITE"
    [ -r "$APPREG" ] || fail "$APPREG is not readable"
    [ -w "$APPREG" ] || fail "$APPREG is not writable; no system remount will be attempted"

    check="$("$SQLITE" -batch -noheader "$APPREG" "PRAGMA integrity_check;" 2>&1)" ||
        fail "appreg integrity check failed: $check"
    [ "$check" = "ok" ] || fail "appreg integrity check returned: $check"

    "$SQLITE" -batch "$APPREG" "SELECT handlerId FROM handlerIds LIMIT 0;" >/dev/null 2>&1 ||
        fail "appreg handlerIds schema is not supported"
    "$SQLITE" -batch "$APPREG" "SELECT handlerId,name,value FROM properties LIMIT 0;" >/dev/null 2>&1 ||
        fail "appreg properties schema is not supported"
}

require_runtime() {
    [ -x "$MESQUITE" ] || fail "$MESQUITE is not executable"
    [ -x "$LIPC_SET_PROP" ] || fail "$LIPC_SET_PROP is not executable"
    [ -r "$APP_DIR/config.xml" ] || fail "Mesquite application config.xml is missing"
    [ -r "$APP_DIR/index.html" ] || fail "Mesquite application index.html is missing"

    [ -r "/var/local/mesquite/shared/javascripts/Kindle.js" ] ||
        fail "required Mesquite library is missing: Kindle.js"
    [ -r "/var/local/mesquite/shared/javascripts/logging.js" ] ||
        fail "required Mesquite library is missing: logging.js"
    [ -r "/var/local/mesquite/shared/javascripts/eventing.js" ] ||
        fail "required Mesquite library is missing: eventing.js"
    [ -r "/var/local/mesquite/shared/javascripts/object.js" ] ||
        fail "required Mesquite library is missing: object.js"
    [ -r "/var/local/mesquite/shared/javascripts/storage.js" ] ||
        fail "required Mesquite library is missing: storage.js"
    [ -r "/var/local/mesquite/shared/javascripts/applicationManager.js" ] ||
        fail "required Mesquite library is missing: applicationManager.js"
}

db_query() {
    "$SQLITE" -batch -noheader "$APPREG" "$1" 2>/dev/null
}

private_regular_file() {
    file_path="$1"
    [ -f "$file_path" ] && [ ! -L "$file_path" ] || return 1
    file_metadata="$(stat -c '%u %A' "$file_path" 2>/dev/null)" || return 1
    [ "$file_metadata" = "0 -rw-------" ]
}

registry_is_empty() {
    handler_count="$(db_query "SELECT count(*) FROM handlerIds WHERE handlerId='$APP_ID';")" ||
        return 1
    property_count="$(db_query "SELECT count(*) FROM properties WHERE handlerId='$APP_ID';")" ||
        return 1
    [ "$handler_count" = "0" ] && [ "$property_count" = "0" ]
}

registry_is_exact() {
    handler_count="$(db_query "SELECT count(*) FROM handlerIds WHERE handlerId='$APP_ID';")" ||
        return 1
    property_count="$(db_query "SELECT count(*) FROM properties WHERE handlerId='$APP_ID';")" ||
        return 1
    command_count="$(db_query "SELECT count(*) FROM properties WHERE handlerId='$APP_ID' AND name='command' AND value='$APP_COMMAND';")" ||
        return 1
    unload_count="$(db_query "SELECT count(*) FROM properties WHERE handlerId='$APP_ID' AND name='unloadPolicy' AND value='$UNLOAD_POLICY';")" ||
        return 1

    [ "$handler_count" = "1" ] &&
        [ "$property_count" = "2" ] &&
        [ "$command_count" = "1" ] &&
        [ "$unload_count" = "1" ]
}

raw_state_value() {
    awk -F= -v key="$1" '
        $1 == key {
            print $2
            found++
        }
        END { if (found != 1) exit 1 }
    ' "$STATE_FILE"
}

backup_path_is_expected() {
    backup_path="$1"
    backup_kind="$2"
    [ "$backup_kind" = "install" ] || [ "$backup_kind" = "uninstall" ] || return 1
    [ "${backup_path%/*}" = "$STATE_DIR" ] || return 1

    backup_name="${backup_path##*/}"
    prefix="appreg-$backup_kind-"
    [ "${backup_name#$prefix}" != "$backup_name" ] || return 1
    [ "${backup_name%.db}" != "$backup_name" ] || return 1
    stamp_pid="${backup_name#$prefix}"
    stamp_pid="${stamp_pid%.db}"
    printf '%s\n' "$stamp_pid" | awk '
        BEGIN { FS = "-" }
        NF >= 3 &&
        length($1) == 8 &&
        length($2) == 6 &&
        length($3) >= 1 {
            for (i = 1; i <= NF; i++) {
                if ($i ~ /[^0-9]/) exit 1
            }
            ok = 1
        }
        END { if (!ok) exit 1 }
    ' || return 1

    date_part="${stamp_pid%%-*}"
    stamp_pid="${stamp_pid#*-}"
    time_part="${stamp_pid%%-*}"
    pid_part="${stamp_pid#*-}"
    pid_part="${pid_part%.db}"
    [ "${#date_part}" -eq 8 ] && [ "${#time_part}" -eq 6 ] && [ -n "$pid_part" ] ||
        return 1
    printf '%s\n' "$date_part$time_part$pid_part" |
        awk '/[^0-9]/ { exit 1 } END { if (length($0) == 0) exit 1 }' ||
        return 1
}

backup_file_is_valid() {
    backup_path="$1"
    backup_kind="$2"
    backup_path_is_expected "$backup_path" "$backup_kind" || return 1
    private_regular_file "$backup_path" || return 1
    [ -s "$backup_path" ] || return 1

    check="$("$SQLITE" -batch -noheader "$backup_path" "PRAGMA integrity_check;" 2>&1)" ||
        return 1
    [ "$check" = "ok" ] || return 1
    "$SQLITE" -batch "$backup_path" "SELECT handlerId FROM handlerIds LIMIT 0;" >/dev/null 2>&1 ||
        return 1
    "$SQLITE" -batch "$backup_path" \
        "SELECT handlerId,name,value FROM properties LIMIT 0;" >/dev/null 2>&1 ||
        return 1
}

validate_state_file() {
    state_directory_is_secure || return 1
    private_regular_file "$STATE_FILE" || return 1

    awk -F= \
        -v app_id="$APP_ID" \
        -v command="$APP_COMMAND" \
        -v unload_policy="$UNLOAD_POLICY" \
        -v registered_rows="$REGISTERED_ROWS" '
        BEGIN {
            expected["version"] = "1"
            expected["app_id"] = app_id
            expected["command"] = command
            expected["unload_policy"] = unload_policy
            expected["registered_rows"] = registered_rows
            allowed["version"] = 1
            allowed["status"] = 1
            allowed["app_id"] = 1
            allowed["command"] = 1
            allowed["unload_policy"] = 1
            allowed["registered_rows"] = 1
            allowed["install_backup"] = 1
            allowed["uninstall_backup"] = 1
        }
        {
            if (NF != 2 || !($1 in allowed) || ++seen[$1] != 1) {
                bad = 1
                next
            }
            if (($1 in expected) && $2 != expected[$1])
                bad = 1
            if ($1 == "status" &&
                $2 !~ /^(installed|installing|uninstalled|rolled-back|failed|needs-review)$/)
                bad = 1
            if ($1 == "install_backup" && $2 == "")
                bad = 1
        }
        END {
            if (bad || NR != 8) {
                exit 1
            }
            for (key in allowed) {
                if (seen[key] != 1)
                    exit 1
            }
        }
    ' "$STATE_FILE" || return 1

    saved_install_backup="$(raw_state_value install_backup)" || return 1
    backup_has_no_test_rows "$saved_install_backup" || return 1

    saved_uninstall_backup="$(raw_state_value uninstall_backup)" || return 1
    if [ -n "$saved_uninstall_backup" ]; then
        backup_file_is_valid "$saved_uninstall_backup" uninstall || return 1
    fi
}

state_value() {
    validate_state_file || return 1
    raw_state_value "$1"
}

write_state() {
    new_status="$1"
    install_backup="$2"
    uninstall_backup="${3:-}"
    temp_file="$STATE_FILE.tmp.$$"

    state_directory_is_secure || return 1
    if [ "$new_status" != "installed" ] &&
       [ "$new_status" != "installing" ] &&
       [ "$new_status" != "uninstalled" ] &&
       [ "$new_status" != "rolled-back" ] &&
       [ "$new_status" != "failed" ] &&
       [ "$new_status" != "needs-review" ]; then
        return 1
    fi
    backup_has_no_test_rows "$install_backup" || return 1
    if [ -n "$uninstall_backup" ]; then
        backup_file_is_valid "$uninstall_backup" uninstall || return 1
    fi
    if [ -e "$STATE_FILE" ] || [ -L "$STATE_FILE" ]; then
        private_regular_file "$STATE_FILE" || return 1
    fi
    if [ -e "$temp_file" ] || [ -L "$temp_file" ]; then
        return 1
    fi

    (
        umask 077
        set -C
        {
            printf 'version=1\n'
            printf 'status=%s\n' "$new_status"
            printf 'app_id=%s\n' "$APP_ID"
            printf 'command=%s\n' "$APP_COMMAND"
            printf 'unload_policy=%s\n' "$UNLOAD_POLICY"
            printf 'registered_rows=%s\n' "$REGISTERED_ROWS"
            printf 'install_backup=%s\n' "$install_backup"
            printf 'uninstall_backup=%s\n' "$uninstall_backup"
        } > "$temp_file"
    ) || {
        rm -f "$temp_file"
        return 1
    }

    private_regular_file "$temp_file" || {
        rm -f "$temp_file"
        return 1
    }
    mv "$temp_file" "$STATE_FILE" || {
        rm -f "$temp_file"
        return 1
    }
    private_regular_file "$STATE_FILE"
}

make_backup() {
    backup_kind="$1"
    if [ "$backup_kind" != "install" ] &&
       [ "$backup_kind" != "uninstall" ]; then
        fail "invalid backup type"
    fi
    timestamp="$(date '+%Y%m%d-%H%M%S')" || fail "cannot read system time"
    BACKUP_PATH="$STATE_DIR/appreg-$backup_kind-$timestamp-$$.db"
    { [ ! -e "$BACKUP_PATH" ] && [ ! -L "$BACKUP_PATH" ]; } ||
        fail "backup path already exists: $BACKUP_PATH"

    "$SQLITE" -batch "$APPREG" ".backup $BACKUP_PATH" >/dev/null 2>&1 ||
        fail "could not create appreg backup"
    backup_file_is_valid "$BACKUP_PATH" "$backup_kind" ||
        fail "backup is missing, invalid, or has an unsupported schema: $BACKUP_PATH"
}

backup_has_no_test_rows() {
    backup_file="$1"
    backup_file_is_valid "$backup_file" install || return 1

    backup_handlers="$("$SQLITE" -batch -noheader "$backup_file" \
        "SELECT count(*) FROM handlerIds WHERE handlerId='$APP_ID';" 2>/dev/null)" ||
        return 1
    backup_properties="$("$SQLITE" -batch -noheader "$backup_file" \
        "SELECT count(*) FROM properties WHERE handlerId='$APP_ID';" 2>/dev/null)" ||
        return 1
    [ "$backup_handlers" = "0" ] && [ "$backup_properties" = "0" ]
}

remove_exact_registration() {
    backup_file="$1"
    backup_has_no_test_rows "$backup_file" ||
        return 1
    registry_is_exact ||
        return 1

    "$SQLITE" -batch "$APPREG" <<SQL
.bail on
.timeout 5000
BEGIN IMMEDIATE;
CREATE TEMP TABLE kws_mesquite_guard(ok INTEGER NOT NULL CHECK(ok=1));
INSERT INTO kws_mesquite_guard
SELECT CASE WHEN
    (SELECT count(*) FROM main.handlerIds WHERE handlerId='$APP_ID')=1
    AND (SELECT count(*) FROM main.properties WHERE handlerId='$APP_ID')=2
    AND (SELECT count(*) FROM main.properties WHERE handlerId='$APP_ID' AND name='command' AND value='$APP_COMMAND')=1
    AND (SELECT count(*) FROM main.properties WHERE handlerId='$APP_ID' AND name='unloadPolicy' AND value='$UNLOAD_POLICY')=1
THEN 1 ELSE 0 END;
DELETE FROM main.properties
WHERE handlerId='$APP_ID'
  AND ((name='command' AND value='$APP_COMMAND')
    OR (name='unloadPolicy' AND value='$UNLOAD_POLICY'));
DELETE FROM main.handlerIds
WHERE handlerId='$APP_ID'
  AND NOT EXISTS (SELECT 1 FROM main.properties WHERE handlerId='$APP_ID');
COMMIT;
SQL
}
