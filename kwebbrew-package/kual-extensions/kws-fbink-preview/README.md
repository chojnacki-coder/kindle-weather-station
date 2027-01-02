# KWS FBInk Preview

This removable KUAL extension checks FBInk's device identification before
drawing a calibration bitmap, a one-shot weather snapshot, or the live weather
test. The calibration and snapshot actions do not change system settings; see
the live test section for what it changes temporarily. Nothing is installed
outside the USB-storage extension folder and nothing starts automatically.

The bundled `fbink` is upstream FBInk v1.25.0, the `PW2/bin/fbink` variant from
the maintainer's [Kindle binary package](https://www.mobileread.com/forums/showthread.php?t=299620).
It is a 32-bit ARM EABI5 soft-float executable using `/lib/ld-linux.so.3`,
`libc.so.6`, and `libm.so.6`. The script checks the loader and then requires
FBInk to report the KT4's known `Basic 3`, `Jaeger`, `Rex`, 608-byte line length,
before it writes to the framebuffer. A matching glibc
FBInk build has been reported working on a Kindle 10th Generation/KT4. The
bundled PW2 package binary was also run successfully for the calibration test
on this device. The first weather rendering test showed only the last row;
a subsequent photo after the version 0.3 fix shows all four rows.
The bundled binary SHA-256 is
`B6E9B97F7F9F2945D7792674420F5767D9A2FF437A9E6B96893BF03F4AD027C4`.

## Weather station (version 0.6)

**KWS FBInk Preview → Start weather station** draws a landscape dashboard and
refreshes it every 10 minutes: current conditions, European AQI with PM2.5 and
PM10, "what to wear" and running rating (same rules as the KWebBrew app), the
next 6 hours, 5 days and the battery level. Location and timing are set in
`live.conf` (`MAX_CYCLES=0` means no limit). If a download fails, the last data
is shown with "brak sieci" and the request is retried after a minute.

While it runs, the extension temporarily

- disables the status bar (`pillow`) and pauses the window manager (`awesome`),
  so the clock and Wi-Fi icon are not drawn over the dashboard,
- sets `preventScreenSaver` to 1, so keep the Kindle on a charger.

Framework is not stopped and no system file is changed. Everything is restored,
and Home reopened, when you **touch the screen** or press **Power** (read
passively from `/dev/input`; a running download finishes first), or with **Stop
weather station**. If Power also put the Kindle to sleep, press it again to
wake. If the screen ever stays unresponsive, hold Power for about 40 seconds to
restart; these runtime changes do not survive a restart.

To test: copy the folder over the installed one, eject, and start the action
with Wi-Fi on. Check the picture and battery level, and that a touch returns
you to Home within a few seconds. The log is `/mnt/us/kws-fbink-live.log`.

Confirmed on the KT4 with the earlier 0.5 test screen: full landscape image and
refresh. Power returned to Home, but only after roughly 30-60 seconds, based on
the `powerd` state alone. The 0.6 layout, the direct input reading and the
battery reading are not yet tested on the Kindle.

The host test is `tests/live-test.sh`. The text uses Noto Sans
(`NotoSans-OFL.txt`), pre-rendered into `bin/font.dat` with
`kwebbrew-package/tools/fbink-font/make-font.html`.

Upstream source and GPL license:

- The package includes the upstream `FBInk-LICENSE.txt`.
- [FBInk v1.25.0 source](https://github.com/NiLuJe/FBInk/tree/v1.25.0)
- [FBInk GPLv3+ license](https://github.com/NiLuJe/FBInk/blob/v1.25.0/LICENSE)
- [FBInk CLI image scaling documentation](https://github.com/NiLuJe/FBInk/blob/v1.25.0/CLI.md#options-for-printing-an-image)
- Exact-model evidence: [FBInk PR #93](https://github.com/NiLuJe/FBInk/pull/93) records a glibc build running on a Kindle 10th gen and identifies the device as `Basic 3` / `Jaeger` / `Rex`.

## One-shot weather snapshot

This action reuses the latest report from the existing **KWS Native Weather
Probe**; it does not make another API request. It needs both
`kws-fbink-preview` and `kws-native-weather-probe` installed under
`/mnt/us/extensions/`.

1. In KUAL, run **KWS Native Weather Probe → Fetch and show weather sample**.
   This refreshes `/mnt/us/kws-native-weather-probe.txt` using the existing
   Open-Meteo request and parser. Its location comes from
   `/mnt/us/extensions/kws-native-weather-probe/weather.conf`, not from the
   KWebBrew browser configuration or cache.
2. Then run **KWS FBInk Preview → Show latest weather sample**. KUAL closes and
   FBInk should display `KWS POGODA` followed by all three report rows. The
   action verifies the KT4 device identity and report shape first.
3. This is one manual snapshot of current conditions, details, and two hourly
   entries. It does not show the full KWebBrew forecast or air-quality panels,
   refresh automatically, or change system orientation.
4. Return to Home by pressing Power to sleep and pressing it again to wake,
   as in the confirmed calibration test.

The sample is only as current as the last successful Native Weather Probe
fetch. Run that fetch before each display. Errors are written to
`/mnt/us/kws-fbink-weather.log`; the renderer does not draw an old report if
the report is missing, malformed, or the FBInk device checks fail.

## Install and test

1. Copy the folder named `kws-fbink-preview` to
   `/mnt/us/extensions/kws-fbink-preview/`. The folder name must match exactly.
   If an older version is installed, copy the updated folder over it; do not
   remove the extension folder first.
2. Safely eject the Kindle, open KUAL, and select
   **KWS FBInk Preview → Probe and show 600x800**. KUAL closes while the helper
   waits five seconds, probes FBInk, and, only if the device fields match, draws
   the calibration bitmap with `w=-2,h=-2` auto-fit scaling.
3. Keep the device in the same physical orientation as the earlier `eips`
   calibration. Check all four labeled corners, frame, edge ticks, and center
   cross. This tests fitting/scaling in the current framebuffer orientation; it
   does not request landscape or rotate the framebuffer.
4. To return to Kindle UI, press Power once to sleep and press it again to wake.
   The user reported this restored Home after the first FBInk calibration. Do
   not select the other calibration until Home has returned.
5. If Home returned, reopen KUAL and optionally repeat with **Probe and show
   800x600**. Compare the pattern and return to Home again.
6. If the device check fails, FBInk does not draw the image. If the display or
   Home recovery behaves unexpectedly, stop testing, do not repeat the action,
   and send `/mnt/us/kws-fbink-preview.log` plus a description or photo of the
   screen. Do not force-restart as part of this test.

## Remove

Delete only `/mnt/us/extensions/kws-fbink-preview` and, optionally,
`/mnt/us/kws-fbink-preview.log`, `/mnt/us/kws-fbink-preview-probe.log`, and
`/mnt/us/kws-fbink-weather.log` over USB. Keep
`/mnt/us/extensions/kws-native-weather-probe` if you still use its KUAL action.
The test does not modify Kindle system files.

## KT4 test result

The 600x800 action was run on the physical KT4. The logs identified FBInk
v1.25.0, `Basic 3` / `Jaeger` / `Rex`, device ID `0x3AB`, view 600x800, 8 bpp,
and 608-byte line length. FBInk reported successful auto-fit rendering with
`-2x-2`; the user confirmed the image displayed cleanly and fully and considers
the result confirmation of landscape and an effective 800x600 display. Home was
restored by Power sleep/wake. The log describes the 600x800 input bitmap and
logical viewport at `currentRota=3`; the user subsequently confirmed the
800x600 landscape test also worked. The available log covers the 600x800
input; it does not identify a separate 800x600 action. Weather rendering and
refresh are not part of this calibration.

The first weather snapshot test on the KT4 showed only the last forecast row;
the Kindle status bar was also visible in the photo. The user restored Home with
Power. The original command used `--clear` with multiple text arguments, which
upstream documents as clearing before each argument. Version 0.3 uses one
multiline argument instead. The subsequent device photo shows all four lines,
matching the Native Weather Probe sample, without the status bar or KUAL
visible at that moment. Lines are closely spaced, and the text is upright with
the device held in portrait. Recovery from this particular retest was not
reported. Automatic refresh was not tested.
