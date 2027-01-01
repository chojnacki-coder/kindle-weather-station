#!/bin/sh

REPORT="/mnt/us/kws-device-inventory.txt"

read_powerd_property() {
    property="$1"
    printf '\n[powerd.%s]\n' "$property"
    if command -v lipc-get-prop >/dev/null 2>&1; then
        lipc-get-prop com.lab126.powerd "$property" 2>&1
        status=$?
        if [ "$status" -ne 0 ]; then
            printf '[read failed: exit %s]\n' "$status"
        fi
    else
        printf '[lipc-get-prop not found]\n'
    fi
}

read_path() {
    path="$1"
    printf '\n[%s]\n' "$path"
    if [ -r "$path" ]; then
        cat "$path" 2>&1
        status=$?
        if [ "$status" -ne 0 ]; then
            printf '[read failed: exit %s]\n' "$status"
        fi
    else
        printf '[not readable or absent]\n'
    fi
}

path_access() {
    path="$1"
    readable="no"
    writable="no"
    [ -r "$path" ] && readable="yes"
    [ -w "$path" ] && writable="yes"
    printf '%s: readable=%s writable=%s\n' "$path" "$readable" "$writable"
}

if ! {
    printf 'Kindle Weather Station read-only device inventory\n'
    printf 'Collected: '
    date '+%Y-%m-%d %H:%M:%S %z' 2>&1

    printf '\n[identity]\n'
    id 2>&1
    read_path /etc/prettyversion.txt
    printf '\n[kernel]\n'
    uname -a 2>&1

    printf '\n[tools]\n'
    for path in /usr/sbin/eips /usr/bin/lipc-get-prop /usr/bin/lipc-set-prop \
        /usr/bin/rtcwake /usr/bin/fbink; do
        if [ -x "$path" ]; then
            printf '%s: executable\n' "$path"
        elif [ -e "$path" ]; then
            printf '%s: present, not executable\n' "$path"
        else
            printf '%s: absent\n' "$path"
        fi
    done

    printf '\n[on-device-dashboard-tools]\n'
    for tool in wget curl timeout dd od nohup setsid start stop awk grep sed tr \
        busybox python python3 jq convert magick file; do
        tool_path="$(command -v "$tool" 2>/dev/null)"
        if [ -n "$tool_path" ]; then
            printf '%s: %s\n' "$tool" "$tool_path"
        else
            printf '%s: absent\n' "$tool"
        fi
    done
    printf '\n[touch-event-handlers]\n'
    if [ -r /proc/bus/input/devices ]; then
        awk '
            /^N: Name=/ { name = $0 }
            /^H: Handlers=/ {
                if (tolower(name) ~ /touch|cyttsp/) {
                    print name
                    print $0
                }
            }
        ' /proc/bus/input/devices
    else
        printf '[input device report not readable]\n'
    fi

    printf '\n[framebuffer-info]\n'
    if [ -x /usr/sbin/eips ]; then
        /usr/sbin/eips -i 2>&1
        status=$?
        if [ "$status" -ne 0 ]; then
            printf '[eips -i failed: exit %s]\n' "$status"
        fi
    else
        printf '[eips not available]\n'
    fi

    printf '\n[framebuffer-attributes]\n'
    for path in \
        /sys/class/graphics/fb0/name \
        /sys/class/graphics/fb0/virtual_size \
        /sys/class/graphics/fb0/bits_per_pixel \
        /sys/class/graphics/fb0/rotate \
        /sys/devices/platform/mxc_epdc_fb/graphics/fb0/rotate \
        /sys/devices/platform/imx_epdc_fb/graphics/fb0/rotate; do
        read_path "$path"
    done

    read_powerd_property state
    read_powerd_property preventScreenSaver
    read_powerd_property battLevel
    read_powerd_property screenSaverTimeout

    printf '\n[power-and-rtc-path-access]\n'
    path_access /sys/power/state
    path_access /sys/class/rtc/rtc0/wakealarm
    path_access /sys/class/rtc/rtc1/wakealarm

    read_path /proc/bus/input/devices
} > "$REPORT" 2>&1; then
    printf 'Could not write inventory report: %s\n' "$REPORT" >&2
    exit 1
fi

printf 'Inventory report written to %s\n' "$REPORT"
