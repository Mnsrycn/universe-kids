# V11 Android build

The V11 branch now contains a Capacitor wrapper configuration and a GitHub Actions workflow that builds an unsigned debug APK. The first successful artifact is available from run `52619120613` (`universe-kids-v11-debug-apk`, approximately 3.8 MB; artifact retention is 14 days).

## Build
1. Open the repository's Actions tab.
2. Select **Build Android APK (V11)**.
3. Run the workflow on `rebuild/v11-full-rebuild`, or wait for it after a V11 commit.
4. When the run succeeds, open its Artifacts section and download `universe-kids-v11-debug-apk`.
5. Extract the ZIP and install `app-debug.apk` on an Android test device.

This is a debug APK for controlled testing, not a signed Play Store release. Do not install it for real nursery operations until the Firebase rules and six-role acceptance checks are completed.

## Current Android limitations
- The APK build is generated in CI; it is not yet a signed production release.
- The browser print workflow is still based on `window.print()`. Printing inside the Android WebView must be tested on a real device and may require a native print/share bridge.
- External push notifications are not enabled. They require Firebase Cloud Messaging setup, a VAPID key and a trusted server-side sender. A local notification permission prompt alone would not provide reliable off-app delivery.
- Hardware back handling should be tested on device; the receipt/invoice screen now includes an explicit in-app return button.
