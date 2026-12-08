/** Register only on a trusted origin. Do not activate updates in the middle of a solve. */
export function registerPwa() {
    if (!window.isSecureContext || !('serviceWorker' in navigator))
        return;
    window.addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Khûbe offline cache unavailable:', error)); }, { once: true });
}
//# sourceMappingURL=pwa.js.map