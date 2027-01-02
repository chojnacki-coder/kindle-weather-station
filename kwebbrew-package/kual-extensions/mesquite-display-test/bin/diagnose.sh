#!/bin/sh

REPORT="/mnt/us/kws-mesquite-diagnostic.txt"

report_path_metadata() {
    path="$1"
    printf 'path metadata: %s\n' "$path"
    ls -ld "$path" 2>&1 | sed 's/^/  /'
    stat -c '  %u:%g %A %n' "$path" 2>&1
}

{
    printf 'Kindle Weather Station Mesquite diagnostic\n'
    printf 'user id: '
    id -u 2>&1
    printf 'mesquite executable: '
    if [ -x /usr/bin/mesquite ]; then
        printf 'yes\n'
    else
        printf 'no\n'
    fi
    printf 'lipc-set-prop executable: '
    if [ -x /usr/bin/lipc-set-prop ]; then
        printf 'yes\n'
    else
        printf 'no\n'
    fi
    printf 'sqlite3 executable: '
    if [ -x /usr/bin/sqlite3 ]; then
        printf 'yes\n'
    else
        printf 'no\n'
    fi
    printf 'appreg readable: '
    if [ -r /var/local/appreg.db ]; then
        printf 'yes\n'
    else
        printf 'no\n'
    fi
    printf 'appreg writable: '
    if [ -w /var/local/appreg.db ]; then
        printf 'yes\n'
    else
        printf 'no\n'
    fi
    printf 'package config readable: '
    if [ -r /mnt/us/extensions/mesquite-display-test/app/bin/config.xml ]; then
        printf 'yes\n'
    else
        printf 'no\n'
    fi
    printf 'package page readable: '
    if [ -r /mnt/us/extensions/mesquite-display-test/app/bin/index.html ]; then
        printf 'yes\n'
    else
        printf 'no\n'
    fi
    printf 'KWebBrew Mesquite probe readable: '
    if [ -r /mnt/us/apps/pl.kindle.weather/mesquite-probe.html ]; then
        printf 'yes\n'
    else
        printf 'no\n'
    fi
    report_path_metadata /mnt/us
    report_path_metadata /mnt/us/extensions
    report_path_metadata /mnt/us/extensions/mesquite-display-test
    report_path_metadata /mnt/us/extensions/mesquite-display-test/app
    report_path_metadata /mnt/us/extensions/mesquite-display-test/app/bin
    report_path_metadata /mnt/us/extensions/mesquite-display-test/app/bin/config.xml
    report_path_metadata /mnt/us/extensions/mesquite-display-test/app/bin/index.html
    report_path_metadata /mnt/us/apps
    report_path_metadata /mnt/us/apps/pl.kindle.weather
    report_path_metadata /mnt/us/apps/pl.kindle.weather/mesquite-probe.html
    printf 'registration state file: '
    if [ -r /var/local/mesquite-display-test-state/registration.state ]; then
        printf 'present\n'
        sed 's/^/  /' /var/local/mesquite-display-test-state/registration.state
    else
        printf 'absent\n'
    fi
    if [ -x /usr/bin/sqlite3 ] && [ -r /var/local/appreg.db ]; then
        printf 'appreg handler rows: '
        /usr/bin/sqlite3 -batch -noheader /var/local/appreg.db \
            "SELECT count(*) FROM handlerIds WHERE handlerId='com.kws.MesquiteDisplayTest';" 2>&1
        printf 'appreg property rows: '
        /usr/bin/sqlite3 -batch -noheader /var/local/appreg.db \
            "SELECT count(*) FROM properties WHERE handlerId='com.kws.MesquiteDisplayTest';" 2>&1
    fi
} > "$REPORT" 2>&1

printf 'Mesquite diagnostic written to /mnt/us/kws-mesquite-diagnostic.txt\n'
