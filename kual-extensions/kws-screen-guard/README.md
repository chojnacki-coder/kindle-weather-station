# KWS Screen Guard

This KUAL extension enables `com.lab126.powerd.preventScreenSaver` while the Kindle
Weather Station is displayed. It does not stop the Kindle framework, change framebuffer
rotation, write to sysfs, or install a background daemon.

## Install and use

1. Copy the whole `kws-screen-guard` folder to `/mnt/us/extensions/`.
2. Safely eject the Kindle, open KUAL, and select **KWS Screen Guard → Keep screen awake**.
3. Exit KUAL and launch Kindle Weather Station from KWebBrew.
4. When finished, leave the weather app, open KUAL, and select
   **KWS Screen Guard → Restore previous screen setting**.

The extension saves the original `preventScreenSaver` value before enabling it and
verifies both setting and restoration. Repeated starts keep the original saved value.
If the property cannot be read, set, or verified, the script reports an error instead of
claiming success. No auto-start is configured.

Keeping the Kindle awake can increase battery use. The weather page's existing 30-minute
refresh continues to run while the page is active; it does not refresh while the device
sleeps. Landscape mode is configured separately in the KWebBrew app.
