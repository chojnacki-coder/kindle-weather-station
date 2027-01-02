#!/bin/sh

set -eu

SCRIPT_DIR=$(CDPATH= cd "$(dirname "$0")" && pwd)
. "$SCRIPT_DIR/../bin/common.sh"

TEST_ROOT=$(mktemp -d) || exit 1
trap 'rm -rf "$TEST_ROOT"' 0 HUP INT TERM

STATE_PARENT="$TEST_ROOT/parent"
STATE_DIR="$STATE_PARENT/mesquite-display-test-state"
STATE_FILE="$STATE_DIR/registration.state"
SQLITE="$TEST_ROOT/sqlite-mock"
SQLITE_LOG="$TEST_ROOT/sqlite.log"
INSTALL_BACKUP="$STATE_DIR/appreg-install-20270101-190000-123.db"
SYSTEM_PARENT=""
SYSTEM_STATE_DIR=""
SYSTEM_APPREG=""
MOCK_BAD_SYSTEM_APPREG=no
export SQLITE_LOG

mkdir "$STATE_PARENT" "$STATE_DIR"

stat() {
    if [ "$2" = "%u:%g %A" ] && [ -n "$SYSTEM_PARENT" ] &&
       [ "$3" = "$SYSTEM_PARENT" ]; then
        printf '9000:150 drwxrwsr-x\n'
        return
    fi
    if [ "$2" = "%u:%g %A" ] && [ -n "$SYSTEM_STATE_DIR" ] &&
       [ "$3" = "$SYSTEM_STATE_DIR" ]; then
        printf '0:0 drwx------\n'
        return
    fi
    if [ "$2" = "%u:%g %A" ] && [ -n "$SYSTEM_APPREG" ] &&
       [ "$3" = "$SYSTEM_APPREG" ]; then
        if [ "$MOCK_BAD_SYSTEM_APPREG" = "yes" ]; then
            printf '0:0 -rw-------\n'
        else
            printf '9000:150 -rw-rw-r--\n'
        fi
        return
    fi
    case "$3" in
        "$STATE_PARENT")
            if [ "$2" = "%u:%g %A" ]; then
                printf '0:0 drwxr-xr-x\n'
            else
                printf '0 drwxr-xr-x\n'
            fi
            ;;
        "$STATE_DIR")
            if [ "$2" = "%u:%g %A" ]; then
                printf '0:0 drwx------\n'
            else
                printf '0 drwx------\n'
            fi
            ;;
        *) printf '0 -rw-------\n' ;;
    esac
}

cat > "$SQLITE" <<'MOCK'
#!/bin/sh
query=
for arg
do
    query="$arg"
done
printf '%s\n' "$query" >> "$SQLITE_LOG"
case "$query" in
    "PRAGMA integrity_check;")
        printf '%s\n' "${MOCK_INTEGRITY:-ok}"
        ;;
    "SELECT handlerId FROM handlerIds LIMIT 0;" | \
    "SELECT handlerId,name,value FROM properties LIMIT 0;")
        exit 0
        ;;
    "SELECT count(*) FROM handlerIds WHERE handlerId='com.kws.MesquiteDisplayTest';" | \
    "SELECT count(*) FROM properties WHERE handlerId='com.kws.MesquiteDisplayTest';")
        printf '0\n'
        ;;
    *)
        exit 2
        ;;
esac
MOCK
chmod 700 "$SQLITE"

write_state_fixture() {
    install_path="$1"
    uninstall_path="${2:-}"
    cat > "$STATE_FILE" <<EOF
version=1
status=installed
app_id=$APP_ID
command=$APP_COMMAND
unload_policy=$UNLOAD_POLICY
registered_rows=$REGISTERED_ROWS
install_backup=$install_path
uninstall_backup=$uninstall_path
EOF
}

fail_test() {
    printf 'FAIL: %s\n' "$*" >&2
    exit 1
}

ORIGINAL_STATE_PARENT="$STATE_PARENT"
ORIGINAL_STATE_DIR="$STATE_DIR"
ORIGINAL_STATE_FILE="$STATE_FILE"
ORIGINAL_APPREG="$APPREG"
SYSTEM_PARENT="$TEST_ROOT/framework-local"
SYSTEM_STATE_DIR="$SYSTEM_PARENT/mesquite-display-test-state"
SYSTEM_APPREG="$SYSTEM_PARENT/appreg.db"
mkdir "$SYSTEM_PARENT" "$SYSTEM_STATE_DIR"
printf 'fixture appreg\n' > "$SYSTEM_APPREG"
STATE_PARENT="$SYSTEM_PARENT"
STATE_DIR="$SYSTEM_STATE_DIR"
STATE_FILE="$STATE_DIR/registration.state"
APPREG="$SYSTEM_APPREG"
state_directory_is_secure ||
    fail_test "the exact KT4 framework/javausers state parent was rejected"
MOCK_BAD_SYSTEM_APPREG=yes
if state_parent_is_trusted; then
    fail_test "framework/javausers parent was accepted with mismatched appreg metadata"
fi
MOCK_BAD_SYSTEM_APPREG=no
STATE_PARENT="$ORIGINAL_STATE_PARENT"
STATE_DIR="$ORIGINAL_STATE_DIR"
STATE_FILE="$ORIGINAL_STATE_FILE"
APPREG="$ORIGINAL_APPREG"
SYSTEM_PARENT=""
SYSTEM_STATE_DIR=""
SYSTEM_APPREG=""

printf 'fixture database\n' > "$INSTALL_BACKUP"
write_state_fixture "$INSTALL_BACKUP"
validate_state_file || fail_test "valid state and backup were rejected"

write_state_fixture "$STATE_PARENT/outside.db"
if validate_state_file; then
    fail_test "state with a changed backup path was accepted"
fi

write_state_fixture "$INSTALL_BACKUP"
printf 'duplicate status\n' >> "$STATE_FILE"
if validate_state_file; then
    fail_test "state with a duplicate field was accepted"
fi

write_state_fixture "$INSTALL_BACKUP"
sed 's/^app_id=.*/app_id=com.example.Modified/' "$STATE_FILE" > "$STATE_FILE.tmp"
mv "$STATE_FILE.tmp" "$STATE_FILE"
if validate_state_file; then
    fail_test "state with a changed application ID was accepted"
fi

SYMLINK_TEST="$TEST_ROOT/symlink-test"
printf 'target\n' > "$TEST_ROOT/symlink-target"
ln -s "$TEST_ROOT/symlink-target" "$SYMLINK_TEST" ||
    fail_test "could not create symlink capability fixture"
if [ -L "$SYMLINK_TEST" ]; then
    mv "$STATE_FILE" "$STATE_FILE.saved"
    ln -s "$STATE_FILE.saved" "$STATE_FILE" || fail_test "could not create state symlink fixture"
    if validate_state_file; then
        fail_test "state symlink was accepted"
    fi
    rm "$STATE_FILE"
    mv "$STATE_FILE.saved" "$STATE_FILE"

    rm "$INSTALL_BACKUP"
    printf 'real fixture database\n' > "$TEST_ROOT/backup-target.db"
    ln -s "$TEST_ROOT/backup-target.db" "$INSTALL_BACKUP" ||
        fail_test "could not create backup symlink fixture"
    write_state_fixture "$INSTALL_BACKUP"
    : > "$SQLITE_LOG"
    if backup_has_no_test_rows "$INSTALL_BACKUP"; then
        fail_test "backup symlink was accepted"
    fi
    [ ! -s "$SQLITE_LOG" ] || fail_test "SQLite was invoked for a backup symlink"
else
    printf 'SKIP: host filesystem did not create real symbolic links\n'
fi

rm "$INSTALL_BACKUP"
printf 'fixture database\n' > "$INSTALL_BACKUP"
MOCK_INTEGRITY="corrupt"
export MOCK_INTEGRITY
: > "$SQLITE_LOG"
if backup_has_no_test_rows "$INSTALL_BACKUP"; then
    fail_test "backup with failed integrity_check was accepted"
fi
if grep -q '^SELECT count' "$SQLITE_LOG"; then
    fail_test "backup rows were queried after integrity_check failed"
fi

printf 'PASS: state, backup path, duplicate field, and integrity checks\n'
