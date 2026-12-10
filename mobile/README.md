# Tracube Mobile — preview native

This folder is only a Capacitor shell. All application code, storage, timer and CFOP remain in the shared repository. No server.url is configured; the autonomous dist build is copied into the APK. The application ID is com.khube52.khube (legacy ID intentionally kept so upgrades can preserve app-local data; signing continuity still required). The Android Gradle project is generated from the pinned Capacitor 8.6.3 template; it is not yet a checked-in, customized native platform.

## Local development

Requirements: Node 22+, TypeScript 5.8.3, Java 21, Android SDK 36, Python with Pillow.

From the repository root, run `npm run build:offline`, then `cd mobile`, `npm install`, `npm run android:add` (first time only), `npm run android:sync`, `python brand.py`, then `cd android` and `./gradlew assembleDebug`. The output is app/build/outputs/apk/debug/app-debug.apk. Use gradlew.bat on Windows.

The Android preview workflow builds the shared code, runs unit tests and Chromium geometry checks, then creates the APK. The artifact is a debug build; it is not suitable for Play Store distribution or stable upgrades across different debug signing keys. No release signing is configured. Browser smoke tests are not physical Android acceptance.

Native BLE, permissions, native import/export, lifecycle, wake lock, data migration/persistence across app updates, Android back behavior and actual offline/device testing remain open. Web Bluetooth is not assumed to be available in the WebView. Use JSON export/import for cross-origin migration; there is no automatic browser data sharing.

No iOS platform has been generated yet. All native integration must stay behind platform adapters. Do not copy the retired Android projects.

The visible brand and packages are Tracube. The historical IndexedDB and localStorage keys, application ID, and repository URL are kept for compatibility. The inspection setting is part of version-1 JSON backups; old snapshots default to disabled. The repository and public site URL require a separate migration if renamed.

## Bluetooth Android

The APK uses a dedicated scan and picker with duplicate advertisements, GAN name/service recognition, a fallback list of all BLE peripherals, and explicit Android permission/location checks. The native GATT transport serializes operations and teardown, copies notification bytes, and invalidates stale callbacks. It requests the initial GAN Gen4 state explicitly through the existing protocol after subscribing, with bounded retries; the web path is unchanged. Android uses the advertised GAN MAC when available, otherwise the native Bluetooth address, with the existing manual override. For testing on a phone: grant Nearby devices/Bluetooth and location access if prompted, enable Bluetooth and location services, close other cube apps, wake the cube, select it, verify state/moves/gyro/battery, disconnect and reconnect. Real hardware acceptance remains necessary. Native bridge files are deliberately not part of the public website build.
