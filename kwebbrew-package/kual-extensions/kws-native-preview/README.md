# KWS Native Preview

This is a temporary, static KUAL test for the KT4's native `eips` image renderer. It offers
two calibration images, one with 600x800 pixels and one with 800x600 pixels. Each has a
heavy frame, four labeled corners, edge ticks, and a center cross to reveal cropping,
rotation, and coordinate mapping.

The test does not fetch weather, change framebuffer rotation, change power settings, or stop
Kindle Framework. It runs one short-lived helper to draw the image, then leaves no
persistent background process. The image is explicitly marked as a test and contains no
live weather data.

## Install and test

1. Copy the folder named `kws-native-preview` to
   `/mnt/us/extensions/kws-native-preview/`. The folder name must match exactly.
2. Safely eject the Kindle, open KUAL, and select
   **KWS Native Preview → Calibrate 600x800 bitmap**. The action starts a short-lived
   helper and closes KUAL. Wait several seconds for the helper to clear the display and
   draw the image; do not select another KUAL action.
3. Rotate the Kindle physically until the corner labels are upright. Check whether all four
   labeled corners, the full frame, edge ticks, and center cross are visible.
4. To return to the Kindle interface, touch the screen once. On the first KT4 test, this
   caused the search field and then the Home screen to redraw. Brief sleep/wake alone did
   not restore the UI in that test. Do not select the second calibration until Home is back.
5. If Home returned, reopen KUAL and select
   **KWS Native Preview → Calibrate 800x600 bitmap**. Repeat the same visual check and
   return-to-Home step. Compare which input size displays with all markers intact.
6. If the normal interface does not return, stop testing and send
   `/mnt/us/kws-native-preview.log` plus a description or photo of the screen. Do not
   repeat the test or attempt a forced restart as part of this test.

The delayed draw is intended to avoid KUAL repainting over the test image. Each run logs
which raster size was drawn. It does not change system rotation, verify touch mapping,
retrieve live weather, or prove that a persistent dashboard can safely take over the screen.

## KT4 test result

On the first reported KT4 run using the earlier static mockup, KUAL closed and the log ended
with `Test image drawn after KUAL exit`; `eips` did not report a drawing error. The device
was physically held in landscape and the image was upright, but its upper portion was
clipped. A brief sleep/wake did not redraw the Home screen; touching the screen showed the
search field and then the rest of the Home screen.

The paired calibration run logged successful draws for both `800x600` and `600x800`; neither
`eips` invocation returned a drawing error. The driver emitted `update_mode=PARTIAL` and
`swipe feature is not supported` messages for both runs. The photos still show incomplete
geometry (one has the right side cut off; the other shows only part of the pattern), so a
successful draw is not proof of correct fit. The updated script appends timestamped format
entries so future evidence distinguishes runs. Home was restored after the latest test.
Neither raster size is confirmed as a usable full-screen mapping; do not build the weather
dashboard on this result yet.

## Remove

Delete only `/mnt/us/extensions/kws-native-preview` and, optionally,
`/mnt/us/kws-native-preview.log` over USB.
