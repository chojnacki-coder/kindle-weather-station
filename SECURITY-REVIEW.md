# Security Review: Mesquite Display Test PoC

## Scope and method

This was a read-only review of the PoC shell scripts and HTML:

- `kwebbrew-package/kual-extensions/mesquite-display-test/bin/common.sh`
- `kwebbrew-package/kual-extensions/mesquite-display-test/bin/install.sh`
- `kwebbrew-package/kual-extensions/mesquite-display-test/bin/start.sh`
- `kwebbrew-package/kual-extensions/mesquite-display-test/bin/uninstall.sh`
- `kwebbrew-package/kual-extensions/mesquite-display-test/app/bin/index.html`

No scripts were run, no files on a Kindle were accessed, and no device behavior was tested. Findings about Mesquite, Pillow, appmgrd, and returning to KUAL therefore remain unverified device assumptions.

## Findings

### 1. User-writable state and backup files are trusted by root scripts

- **Severity:** Medium
- **Confidence:** 8/10
- **Location:** `bin/common.sh:13-15,95-127`; consumed by `bin/uninstall.sh:16-23`

The registration state and backups reside under `/mnt/us/mesquite-display-test-state`, but the scripts do not verify their ownership, file type, or permissions before trusting them. `uninstall.sh` reads the `install_backup` path from the state file and passes it to `backup_has_no_test_rows()`. That helper checks the expected filename pattern and that the file is nonempty and has no rows for this app ID, but it does not establish that it is the original backup created by the installer.

Modification of the state or backup can undermine the script's assurance that the backup is the genuine pre-install snapshot. The database deletion itself remains constrained to the exact PoC handler and property values; the review did not find evidence that this path deletes arbitrary app registrations.

**Suggested remediation:** Store trusted state outside user-writable storage where feasible. Otherwise, verify file type, ownership and permissions, and bind the backup to the state using a trusted integrity mechanism. Revalidate immediately before database changes.

### 2. Uninstall does not recheck SQLite backup integrity

- **Severity:** Medium
- **Confidence:** 8/10
- **Location:** `bin/common.sh:148-163`

`make_backup()` runs `PRAGMA integrity_check` on backups it creates, but `backup_has_no_test_rows()` does not perform that check when uninstalling. A later-corrupted or substituted backup may pass the limited existence and row-count queries, so the script cannot substantiate that the backup it relies on is an intact pre-install database.

**Suggested remediation:** During uninstall, run `PRAGMA integrity_check` and validate the expected schema and required tables before trusting the backup. Fail closed if any check fails.

## Positive controls observed

- The registration transaction checks that the PoC ID is absent before inserting its handler and properties.
- Removal checks for the exact expected handler and two property values, and uses a transaction guard before deleting them.
- The scripts do not restore the full backup over `appreg.db`; they retain backups and attempt selective removal.
- The reviewed source does not add udev rules or change other shared system files.

These observations are source-level only and do not demonstrate that the Kindle's SQLite build or app manager behaves as expected.

## Unverified behavior and deployment boundary

The following require a separately planned, supervised test on the target Kindle:

- Whether the `lipc-set-prop ... start app://...` invocation launches the registered Mesquite application.
- Whether the Pillow `interrogatePillow` request and `nativeBridge.setLipcProperty()` call stop that application.
- Whether stopping the application returns to KUAL rather than another Kindle interface.
- Whether the Kindle's SQLite version supports the transaction and backup commands with the expected behavior.

Until these are tested on the target KT4 and firmware, the PoC must not be described as device-compatible or as having a confirmed recovery path.
