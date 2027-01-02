#!/bin/sh

set -u
REPORT="/mnt/us/kws-mesquite-registration.txt"
TRACE="/mnt/us/kws-mesquite-registration.trace"

: > "$REPORT" 2>/dev/null || exit 1
: > "$TRACE" 2>/dev/null || exit 1
exec >> "$TRACE" 2>&1
set -x

registration_trace() {
    exit_code="$?"
    trap - 0
    printf 'Mesquite registration shell trap: exit=%s\n' "$exit_code" >> "$REPORT"
}
trap registration_trace 0
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

printf 'Mesquite registration action started.\n' > "$REPORT"
printf 'timestamp: ' >> "$REPORT"
date 2>&1 >> "$REPORT"

. /mnt/us/extensions/mesquite-display-test/bin/common.sh

printf 'Mesquite registration phase: common.sh loaded\n' >> "$REPORT"
acquire_lock
printf 'Mesquite registration phase: lock acquired\n' >> "$REPORT"
require_root
printf 'Mesquite registration phase: root verified\n' >> "$REPORT"
require_sqlite
printf 'Mesquite registration phase: sqlite and appreg verified\n' >> "$REPORT"
require_runtime
printf 'Mesquite registration phase: Mesquite runtime verified\n' >> "$REPORT"

if [ -e "$STATE_FILE" ] || [ -L "$STATE_FILE" ]; then
    validate_state_file || fail "registration state is invalid or not trusted"
    current_status="$(state_value status)" || fail "registration state is malformed"
    if [ "$current_status" = "installed" ]; then
            saved_id="$(state_value app_id)" || fail "registration state is malformed"
            saved_command="$(state_value command)" || fail "registration state is malformed"
            saved_rows="$(state_value registered_rows)" || fail "registration state is malformed"
            [ "$saved_id" = "$APP_ID" ] &&
                [ "$saved_command" = "$APP_COMMAND" ] &&
                [ "$saved_rows" = "$REGISTERED_ROWS" ] ||
                fail "registration state does not match this package"
            registry_is_exact || fail "registered rows changed; refusing to overwrite them"
            printf 'Mesquite Display Test is already registered; no database changes made.\n'
            exit 0
    elif [ "$current_status" = "uninstalled" ] ||
         [ "$current_status" = "rolled-back" ] ||
         [ "$current_status" = "failed" ]; then
        registry_is_empty ||
            fail "test app rows remain in appreg; inspect the saved backup before retrying"
    else
        fail "previous registration is incomplete; preserve the backup and request manual review"
    fi
fi

registry_is_empty ||
    fail "app ID already exists in appreg; existing entries will not be modified"

make_backup install
write_state installing "$BACKUP_PATH" "" ||
    fail "cannot record pending registration; appreg was not modified; backup: $BACKUP_PATH"

if ! "$SQLITE" -batch "$APPREG" <<SQL
.bail on
.timeout 5000
BEGIN IMMEDIATE;
CREATE TEMP TABLE kws_mesquite_guard(ok INTEGER NOT NULL CHECK(ok=1));
INSERT INTO kws_mesquite_guard
SELECT CASE WHEN
    NOT EXISTS (SELECT 1 FROM main.handlerIds WHERE handlerId='$APP_ID')
    AND NOT EXISTS (SELECT 1 FROM main.properties WHERE handlerId='$APP_ID')
THEN 1 ELSE 0 END;
INSERT INTO main.handlerIds(handlerId) VALUES('$APP_ID');
INSERT INTO main.properties(handlerId,name,value)
VALUES('$APP_ID','command','$APP_COMMAND');
INSERT INTO main.properties(handlerId,name,value)
VALUES('$APP_ID','unloadPolicy','$UNLOAD_POLICY');
COMMIT;
SQL
then
    if registry_is_empty; then
        write_state failed "$BACKUP_PATH" "" ||
            printf 'Could not update registration state; preserve backup: %s\n' "$BACKUP_PATH" >&2
        fail "registration transaction failed and no test rows remain; backup: $BACKUP_PATH"
    fi

    if registry_is_exact && backup_has_no_test_rows "$BACKUP_PATH"; then
        if remove_exact_registration "$BACKUP_PATH" && registry_is_empty; then
            write_state rolled-back "$BACKUP_PATH" "" ||
                printf 'Could not update rollback state; preserve backup: %s\n' "$BACKUP_PATH" >&2
            fail "registration command reported failure; exact test rows were rolled back"
        fi
    fi

    write_state needs-review "$BACKUP_PATH" "" ||
        printf 'Could not update registration state; preserve backup: %s\n' "$BACKUP_PATH" >&2
    fail "database state is not the expected test registration; no rows were removed; preserve backup: $BACKUP_PATH"
fi

registry_is_exact || {
    write_state needs-review "$BACKUP_PATH" "" ||
        printf 'Could not update registration state; preserve backup: %s\n' "$BACKUP_PATH" >&2
    fail "post-registration verification failed; preserve backup: $BACKUP_PATH"
}

write_state installed "$BACKUP_PATH" || {
    if remove_exact_registration "$BACKUP_PATH" && registry_is_empty; then
        write_state rolled-back "$BACKUP_PATH" "" ||
            printf 'Could not update rollback state; preserve backup: %s\n' "$BACKUP_PATH" >&2
        fail "could not record success; test rows were rolled back"
    fi
    write_state needs-review "$BACKUP_PATH" "" ||
        printf 'Could not update registration state; preserve backup: %s\n' "$BACKUP_PATH" >&2
    fail "could not record success or safely roll back; preserve backup: $BACKUP_PATH"
}

printf 'Mesquite Display Test registered. Backup: %s\n' "$BACKUP_PATH"
printf 'No udev rule or other system file was changed.\n'
{
    printf 'Mesquite registration completed successfully.\n'
    printf 'backup: %s\n' "$BACKUP_PATH"
} >> "$REPORT"
