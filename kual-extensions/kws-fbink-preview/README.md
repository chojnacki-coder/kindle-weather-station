# Kindle Weather Station (KUAL + FBInk)

Fullscreen landscape weather dashboard for the Kindle Basic 10th generation
(KT4, firmware 5.16.2.1.1). Version 1.0.

It shows current conditions, European AQI with PM2.5 and PM10, "what to wear"
and a running rating (same rules as the KWebBrew app), the next 6 hours, 5 days
and the battery level. It refreshes every 10 minutes. If a download fails, the
last data is shown with "brak sieci" and the request is retried after a minute.

## Install

1. Copy the whole `kws-fbink-preview` folder to `/mnt/us/extensions/`. When
   updating, copy it over the installed one.
2. Safely eject the Kindle and connect it to Wi-Fi.
3. In KUAL, choose **Kindle Weather Station → Start weather station**. Keep the
   Kindle on a charger.

Location and timing are set in `live.conf` (`MAX_CYCLES=0` means no limit).

## Exit

**Touch the screen**, press **Power** (a running download finishes first), or
use **Stop weather station**. If Power also put the Kindle to sleep, press it
again to wake. If the screen ever stays unresponsive, hold Power for about 40
seconds to restart.

## What it changes while running

- disables the status bar (`pillow`) and pauses the window manager (`awesome`),
  so the clock and Wi-Fi icon are not drawn over the dashboard,
- sets `preventScreenSaver` to 1.

Both are restored on exit and do not survive a restart. Framework is not
stopped, no system file is changed and nothing starts automatically.

## Troubleshooting and removal

The log is `/mnt/us/kws-fbink-live.log`. To remove the station, stop it and
delete `/mnt/us/extensions/kws-fbink-preview` and the log over USB.

## Development

- `sh kual-extensions/kws-fbink-preview/tests/live-test.sh` (run from the repository root) tests the station on a
  computer with stubbed Kindle tools. It does not replace a test on the device.
- The text uses Noto Sans (`NotoSans-OFL.txt`), pre-rendered into `bin/font.dat`
  with `tools/fbink-font/make-font.html`.

## FBInk

The bundled `fbink` is upstream FBInk v1.25.0, the `PW2/bin/fbink` variant from
the maintainer's [Kindle binary package](https://www.mobileread.com/forums/showthread.php?t=299620)
(ARM soft-float, glibc). The station draws only if FBInk identifies the device as
`Basic 3` / `Jaeger` / `Rex` with a 608-byte line length. Do not use the static
musl variant.

SHA-256: `B6E9B97F7F9F2945D7792674420F5767D9A2FF437A9E6B96893BF03F4AD027C4`

- [Source](https://github.com/NiLuJe/FBInk/tree/v1.25.0)
- License: GPLv3+, see `FBInk-LICENSE.txt`
