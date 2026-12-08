# Phase 4 — installation and acceptance (0.4.0)

## Windows

1. Extract the release, stop the previous server, launch `scripts/start-windows.bat`.
2. Open `http://localhost:5173` in Chrome/Edge (use the same origin as your previous version to keep local data).
3. Use the browser menu to install the application. Wait for the initial cache, close all Khûbe windows and reopen. Check that offline reopening works. Keep the server running for updates. No forced worker activation during a solve.

## Android, local test without hosting

With Android SDK Platform-Tools installed on the PC, use the standard USB debugging workflow on your own authorized phone. Start Khûbe on the PC, connect by USB, authorize that PC, and run in a terminal:

```
adb devices
adb reverse tcp:5173 tcp:5173
```

Open `http://localhost:5173` on Android Chrome. The phone's local port is forwarded over USB to the PC server. Use Chrome's Add to Home screen / Install app menu if available. Wait for caching, reopen, then test with USB disconnected. Remove the forwarding (`adb reverse --remove tcp:5173`) and turn off USB debugging when no longer needed. No LAN HTTP insecure-origin exception or browser security bypass is required. The USB procedure is documented but not physically tested here.

Alternatively serve the `dist/` folder at a trusted HTTPS static origin, with no server-side user data. The optional local Node server accepts HOST, PORT, TLS_KEY and TLS_CERT (both certificate files required; they must be trusted by the phone). The default server remains bound to loopback; a plain HTTP non-loopback bind is rejected. Do not bypass certificate warnings.

Official references: https://developer.android.com/develop/ui/views/layout/webapps/access-local-server and https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable.

## Acceptance

- Install on Windows and Android, check launch and offline reload after first successful cache.
- Disconnect GAN from any other app/device; connect in Android Chrome, enter the same GAN MAC if needed, verify battery and state, perform a guided scramble and a PLL drill.
- Perform a full solve, confirm live TPS during preparation and 0.00 after two seconds idle, verify saved solve and training attempts after restarting.
- Export/import JSON if moving a database between devices (separate browser origins). No cloud sync in this phase.

Mobile portrait layouts are checked with emulated viewports; Bluetooth permissions, physical connection and actual install/offline cache remain acceptance tests on the devices. iOS and native wrappers are not implemented in this release.
