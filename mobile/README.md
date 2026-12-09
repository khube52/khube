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

The native-only adapter is bundled before Capacitor sync. It uses the official Capacitor Community BLE plugin for device selection, permissions, GATT discovery, notifications, and writes. On Android the device address is provided to the common GAN decoder; browsers instead use advertisement manufacturer data and a manual fallback. The adapter does not replace the GAN protocol. Real hardware and reconnect behaviour still require validation. Native bridge files are deliberately not part of the public website build.
