#!/bin/sh

set -u
. /mnt/us/extensions/mesquite-display-test/bin/common.sh

acquire_lock
require_root
require_sqlite

if [ ! -e "$STATE_FILE" ] && [ ! -L "$STATE_FILE" ]; then
    fail "no registration state exists; appreg was not changed"
fi
validate_state_file || fail "registration state or referenced backups are invalid; appreg was not changed"
status="$(state_value status)" || fail "registration state is malformed"
saved_id="$(state_value app_id)" || fail "registration state is malformed"
saved_command="$(state_value command)" || fail "registration state is malformed"
saved_policy="$(state_value unload_policy)" || fail "registration state is malformed"
saved_rows="$(state_value registered_rows)" || fail "registration state is malformed"
install_backup="$(state_value install_backup)" || fail "registration state is malformed"

[ "$saved_id" = "$APP_ID" ] &&
    [ "$saved_command" = "$APP_COMMAND" ] &&
    [ "$saved_policy" = "$UNLOAD_POLICY" ] &&
    [ "$saved_rows" = "$REGISTERED_ROWS" ] ||
    fail "registration state does not match this package"
backup_has_no_test_rows "$install_backup" ||
    fail "pre-install backup is missing, invalid, or contains this app ID; refusing to delete records"

if [ "$status" = "installed" ] ||
   [ "$status" = "installing" ]; then
    :
elif [ "$status" = "uninstalled" ] ||
     [ "$status" = "rolled-back" ] ||
     [ "$status" = "failed" ]; then
    registry_is_empty ||
        fail "unexpected rows exist for this app ID; refusing to delete them"
    printf 'No test application rows remain in appreg.\n'
    exit 0
else
    fail "registration is marked '$status'; preserve the backup and request manual review"
fi

if registry_is_empty; then
    write_state uninstalled "$install_backup" "" ||
        fail "appreg is already clear, but could not update the state file"
    printf 'No test rows were present; state marked uninstalled. Backup retained: %s\n' "$install_backup"
    exit 0
fi

registry_is_exact ||
    fail "appreg contains changed or additional rows; no records were deleted"

make_backup uninstall
uninstall_backup="$BACKUP_PATH"

remove_exact_registration "$install_backup" ||
    fail "could not remove the exact test rows; uninstall backup retained: $uninstall_backup"

registry_is_empty ||
    fail "post-unregistration verification failed; preserve both appreg backups"

write_state uninstalled "$install_backup" "$uninstall_backup" ||
    fail "rows were removed, but the state file could not be updated; uninstall backup: $uninstall_backup"

printf 'Only the recorded Mesquite Display Test appreg rows were removed.\n'
printf 'No udev rule or other shared system file was changed.\n'
printf 'Uninstall backup retained: %s\n' "$uninstall_backup"
