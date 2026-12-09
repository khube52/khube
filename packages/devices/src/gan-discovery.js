/** GAN advertisements contain a little-endian address at the end of manufacturer data.
 * GAN firmware uses company IDs of the form 0xXX01. The Web Bluetooth device ID is NOT a MAC.
 * Reference: https://gist.github.com/afedotov/e94a73735edd8b69d7661017e8a76ef7
 */
export const GAN_MANUFACTURER_IDS = Array.from({ length: 256 }, (_, i) => (i << 8) | 1);
export function normalizeMac(value) { const v = value.trim().toUpperCase(); return /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(v) && v !== '00:00:00:00:00:00' && v !== 'FF:FF:FF:FF:FF:FF' ? v : null; }
export function ganMacFromManufacturer(data) {
    for (const [id, bytes] of data) {
        if ((id & 255) !== 1 || bytes.byteLength < 7)
            continue;
        const mac = Array.from({ length: 6 }, (_, i) => bytes.getUint8(bytes.byteLength - 1 - i).toString(16).padStart(2, '0')).join(':');
        const v = normalizeMac(mac);
        if (v)
            return v;
    }
    return null;
}
export async function discoverGanMac(device, timeoutMs = 4000) {
    if (typeof device.watchAdvertisements !== 'function')
        return null;
    return new Promise(resolve => {
        const controller = new AbortController();
        let done = false;
        const finish = (value) => { if (done)
            return; done = true; clearTimeout(timer); device.removeEventListener?.('advertisementreceived', onAdvertisement); controller.abort(); resolve(value); };
        const onAdvertisement = (event) => { const data = event.manufacturerData; if (!data)
            return; const mac = ganMacFromManufacturer(data); if (mac)
            finish(mac); };
        const timer = setTimeout(() => finish(null), timeoutMs);
        try {
            device.addEventListener('advertisementreceived', onAdvertisement);
            void device.watchAdvertisements({ signal: controller.signal }).catch(() => finish(null));
        }
        catch {
            finish(null);
        }
    });
}
//# sourceMappingURL=gan-discovery.js.map