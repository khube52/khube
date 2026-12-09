/** Register only on a trusted origin. Do not activate updates in the middle of a solve. */
export function registerPwa() {
    // Native Capacitor already ships all assets; never let a Web service worker serve stale app versions.
    const native = window.Capacitor?.isNativePlatform?.();
    if (native)
        return;
    if (!window.isSecureContext || !('serviceWorker' in navigator))
        return;
    window.addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Tracube offline cache unavailable:', error)); }, { once: true });
}
//# sourceMappingURL=pwa.js.map