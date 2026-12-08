import { solved, FACES } from '../../core/src/cube.js';
export async function ganCipher(mac) {
    if (!/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(mac))
        throw Error('Adresse MAC invalide');
    const salt = mac.split(':').map(x => parseInt(x, 16)).reverse();
    const salted = (hex) => Uint8Array.from(hex.split(' ').map((x, i) => (parseInt(x, 16) + (salt[i] ?? 0)) % 255));
    const key = await crypto.subtle.importKey('raw', salted('01 02 42 28 31 91 16 07 20 05 18 54 42 11 12 53'), 'AES-CBC', false, ['encrypt', 'decrypt']);
    const iv = salted('11 03 32 28 21 01 76 27 20 95 78 14 32 12 02 43');
    // WebCrypto enforces PKCS#7. Append a valid encrypted padding block to each raw CBC block.
    const decrypt = async (input) => {
        if (input.length !== 20)
            throw Error('Longueur GAN Gen4 invalide');
        const result = Uint8Array.from(input);
        for (const offset of [4, 0]) {
            const chunk = result.slice(offset, offset + 16);
            const pad = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv: chunk }, key, new Uint8Array(0)));
            const payload = new Uint8Array(32);
            payload.set(chunk);
            payload.set(pad, 16);
            result.set(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, key, payload)), offset);
        }
        return result;
    };
    // CBC encryption uses the same overlapping blocks, in the reverse order.
    const encrypt = async (input) => {
        if (input.length !== 20)
            throw Error('Longueur GAN Gen4 invalide');
        const result = Uint8Array.from(input);
        for (const offset of [0, 4]) {
            const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, key, result.slice(offset, offset + 16)));
            result.set(encrypted.slice(0, 16), offset);
        }
        return result;
    };
    return { decrypt, encrypt };
}
export async function ganDecryptor(mac) { return (await ganCipher(mac)).decrypt; }
/** Request only already observed serials, in an odd-ended, even-sized window. */
export function ganHistoryCommand(end, count) {
    if (!Number.isInteger(end) || end < 1 || end > 255 || end % 2 !== 1 || !Number.isInteger(count) || count < 2 || count > 32 || count % 2 || count > end + 1)
        throw Error('Fenêtre historique GAN invalide');
    const bytes = new Uint8Array(20);
    bytes.set([0xd1, 4, end, 0, count, 0]);
    return bytes;
}
export function ganBatteryCommand() { const data = new Uint8Array(20); data.set([0xdd, 4, 0, 0xef, 0, 0]); return data; }
const corners = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
const edges = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
const parity = (a) => a.reduce((s, v, i) => s + a.slice(i + 1).filter(w => w < v).length, 0) % 2;
export function decodeGan4(data) {
    if (data.length !== 20)
        throw Error('Trame incorrecte');
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const code = data[0];
    const bits = (start, n) => { let value = 0; for (let i = start; i < start + n; i++)
        value = value * 2 + ((data[i >> 3] >> (7 - i % 8)) & 1); return value; };
    if (code === 1) {
        const face = [2, 32, 8, 1, 16, 4].indexOf(data[8] & 63), dir = data[8] >> 6;
        if (data[1] !== 7 || face < 0 || dir > 1)
            throw Error('Mouvement invalide');
        return { type: 'MOVE', move: FACES[face] + (dir ? "'" : ''), serial: dv.getUint16(6, true), deviceMs: dv.getUint32(2, true) };
    }
    if (code === 0xd1) {
        const length = data[1];
        if (length < 2 || length > 18)
            throw Error('Historique GAN invalide');
        const start = data[2];
        const moves = [];
        for (let i = 0; i < (length - 1) * 2; i++) {
            if (i > start)
                break;
            const nibble = bits(24 + i * 4, 4);
            const face = [1, 5, 3, 0, 4, 2].indexOf(nibble >> 1);
            if (face < 0)
                throw Error('Face historique GAN invalide');
            moves.push({ serial: start - i, move: FACES[face] + (nibble & 1 ? "'" : '') });
        }
        return { type: 'HISTORY', moves };
    }
    if (code === 0xef) {
        const length = data[1];
        if (length < 1 || length > 18)
            throw Error('Batterie GAN invalide');
        return { type: 'BATTERY', level: Math.min(data[length + 1], 100) };
    }
    if (code === 0xec) {
        if (data[1] !== 10)
            throw Error('Gyroscope invalide');
        const q = (i) => { const a = dv.getUint16(i); return (a & 0x8000 ? -1 : 1) * (a & 0x7fff) / 32767; };
        const quaternion = [q(4), q(6), q(8), q(2)];
        const norm = Math.hypot(...quaternion);
        if (norm < .9 || norm > 1.1)
            throw Error('Quaternion invalide');
        return { type: 'GYRO', quaternion };
    }
    if (code === 0xed) {
        if (data[1] !== 14)
            throw Error('État invalide');
        const cp = Array.from({ length: 7 }, (_, i) => bits(32 + i * 3, 3)), co = Array.from({ length: 7 }, (_, i) => bits(53 + i * 2, 2)), ep = Array.from({ length: 11 }, (_, i) => bits(69 + i * 4, 4)), eo = Array.from({ length: 11 }, (_, i) => bits(113 + i, 1));
        const sum = (a) => a.reduce((s, v) => s + v, 0);
        cp.push(28 - sum(cp));
        co.push((3 - sum(co) % 3) % 3);
        ep.push(66 - sum(ep));
        eo.push(sum(eo) % 2);
        if (new Set(cp).size !== 8 || cp.some(v => v < 0 || v > 7) || new Set(ep).size !== 12 || ep.some(v => v < 0 || v > 11) || co.some(v => v > 2) || parity(cp) !== parity(ep))
            throw Error('État de pièces invalide');
        const base = solved();
        const colors = base.map(s => s.color);
        for (const [pieces, permutation, orientation] of [[corners, cp, co], [edges, ep, eo]])
            for (let i = 0; i < pieces.length; i++) {
                const p = pieces[i], source = pieces[permutation[i]];
                for (let j = 0; j < p.length; j++)
                    colors[p[(j + orientation[i]) % p.length]] = base[source[j]].color;
            }
        return { type: 'STATE', serial: dv.getUint16(2, true), state: base.map((s, i) => ({ ...s, color: colors[i] })) };
    }
    return { type: 'UNKNOWN', code };
}
/** Gen4 sequence numbers occupy two bytes on the wire, but advance modulo 256. */
export function ganSerialDelta(previous, received) { return (received - previous) & 0xff; }
/** Some Gen4 firmware reports snapshot serial zero at the end of the cycle.
 * Do not advance to zero on that ambiguous snapshot when its facelets are unchanged.
 */
export function isAmbiguousWrapSnapshot(previous, received, sameState) { return (previous & 0xff) === 255 && (received & 0xff) === 0 && sameState; }
function multiply(a, b) { const [x, y, z, w] = a, [X, Y, Z, W] = b; return [w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z]; }
function unit(q) { const n = Math.hypot(...q); if (!n || !Number.isFinite(n))
    throw Error('Quaternion invalide'); return [q[0] / n, q[1] / n, q[2] / n, q[3] / n]; }
function axisAngle(axis, deg) { const r = deg * Math.PI / 360, s = Math.sin(r), c = Math.cos(r); return axis === 'x' ? [s, 0, 0, c] : [0, s, 0, c]; }
/** Relative orientation from a user-held reference; convert GAN axes to CSS axes. */
export class GanOrientation {
    reference = null;
    latest = null;
    target;
    constructor(baseRx = 0, baseRy = 0) { this.target = unit(multiply(axisAngle('x', baseRx), axisAngle('y', baseRy))); }
    reset() { this.reference = this.latest; return this.latest ? this.target : null; }
    clear() { this.reference = null; this.latest = null; }
    update(raw) {
        const [x, y, z, w] = unit(raw);
        const current = [-x, z, y, w];
        this.latest = current;
        if (!this.reference)
            this.reference = current;
        const [a, b, c, d] = this.reference; // The sensor reports body-to-world orientation. Express the motion in the
        // calibrated body frame, not the arbitrary world axes.
        const relative = multiply([-a, -b, -c, d], current);
        return unit(multiply(this.target, relative));
    }
}
/** Gen4 facelet reset and explicit full-state read (GAN protocol). */
export function ganResetCommand() { const data = new Uint8Array(20); data.set([0xd2, 0x0d, 0x05, 0x39, 0x77, 0, 0, 1, 0x23, 0x45, 0x67, 0x89, 0xab, 0, 0, 0]); return data; }
export function ganStateCommand() { const data = new Uint8Array(20); data.set([0xdd, 4, 0, 0xed, 0, 0]); return data; }
//# sourceMappingURL=gan4.js.map