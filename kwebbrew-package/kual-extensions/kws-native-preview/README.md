# KWS Native Preview

This is a temporary, static KUAL test for the KT4's native `eips` image renderer. It
displays a 600x800 test image containing an 800x600 landscape mockup rotated into the
current portrait framebuffer.

The test does not fetch weather, change framebuffer rotation, change power settings, stop
Kindle Framework, or install a background process. The image is explicitly marked as a
test and contains no live weather data.

## Install and test

1. Copy the folder named `kws-native-preview` to
   `/mnt/us/extensions/kws-native-preview/`. The folder name must match exactly.
2. Safely eject the Kindle, open KUAL, and select
   **KWS Native Preview → Show landscape screen test**.
   KUAL is configured to close the menu after launching the test.
3. Rotate the Kindle physically until the test labels are upright. Check whether the image
   reaches all four screen edges and remains visible.
4. If the image remains on screen after the test, briefly press the power button to sleep
   the Kindle, then press it again to wake it and redraw the normal interface. Do not hold
   the button down for this test.
5. If nothing appears, copy `/mnt/us/kws-native-preview.log` from the Kindle over USB
   and inspect the reported error.

This only verifies whether `eips` can paint the panel. It does not yet verify landscape
touch mapping, live weather retrieval, or a persistent full-screen dashboard.

## Remove

Delete only `/mnt/us/extensions/kws-native-preview` and, optionally,
`/mnt/us/kws-native-preview.log` over USB.
