import { applyMove, FACES, signature } from '../../core/src/cube.js';
import { ganSerialDelta, isAmbiguousWrapSnapshot } from './gan4.js';
export function inferQuarterTurn(before, after) {
    const key = signature(after);
    const matches = FACES.flatMap(f => [f, f + "'"]).filter(m => signature(applyMove(before, m)) === key);
    return matches.length === 1 ? matches[0] : null;
}
/** History windows never cross the firmware's 255/0 boundary. */
export function historyWindow(next, latest) {
    const span = ganSerialDelta(next, latest);
    if (span > 126)
        return null;
    const start = next & ~1;
    let end = Math.min(start + 31, 255, next + span);
    if (end % 2 === 0)
        end--;
    if (end < next)
        return null;
    return { end, count: end - start + 1 };
}
/** Ordered delivery with bounded history requests; direct notifications always take priority. */
export class GanStream {
    emit;
    grace;
    requestHistory;
    state = null;
    serial = null;
    moves = new Map();
    snapshots = new Map();
    since = null;
    requestAt = -Infinity;
    requested = new Set();
    requestCount = 0;
    constructor(emit, grace = 220, requestHistory) {
        this.emit = emit;
        this.grace = grace;
        this.requestHistory = requestHistory;
    }
    /** Drop the prior counter and history after a user-confirmed hardware reset. */
    invalidate() { this.state = null; this.serial = null; this.moves.clear(); this.snapshots.clear(); this.resetGap(); }
    get synchronized() { return this.state !== null; }
    log(message) { this.emit({ type: 'log', message }); }
    resetGap() { this.since = null; this.requested.clear(); this.requestAt = -Infinity; this.requestCount = 0; }
    accept(p) { this.state = p.state; this.serial = p.serial & 255; this.emit({ type: 'state', state: p.state, serial: this.serial }); }
    advance(move, serial, deviceMs, arrival) { if (!this.state)
        return; if (this.serial === 255 && serial === 0)
        this.log('Passage compteur 255 → 0 · suivi maintenu'); this.serial = serial; this.state = applyMove(this.state, move); this.emit({ type: 'move', move, serial, state: this.state, deviceMs, arrival }); }
    discardOld() { if (this.serial === null)
        return; for (const m of this.moves.keys())
        if (ganSerialDelta(this.serial, m) > 127 || m === this.serial)
            this.moves.delete(m); for (const n of this.snapshots.keys())
        if (ganSerialDelta(this.serial, n) > 127)
            this.snapshots.delete(n); }
    receive(p, now) {
        if (p.type === 'HISTORY') {
            if (this.serial === null || this.since === null)
                return;
            let recovered = 0;
            for (const entry of p.moves) {
                const delta = ganSerialDelta(this.serial, entry.serial);
                if (delta === 0 || delta > 127 || !this.requested.has(entry.serial) || this.moves.has(entry.serial))
                    continue;
                this.moves.set(entry.serial, { move: entry.move, deviceMs: null, arrival: now });
                recovered++;
            }
            this.log('Historique GAN reçu · ' + recovered + ' mouvement(s) manquant(s)');
            this.drain(now);
            return;
        }
        const serial = p.serial & 255;
        if (this.state === null || this.serial === null) {
            if (p.type === 'STATE') {
                this.accept(p);
                this.discardOld();
            }
            return;
        }
        const delta = ganSerialDelta(this.serial, serial);
        if (p.type === 'STATE' && isAmbiguousWrapSnapshot(this.serial, serial, signature(this.state) === signature(p.state))) {
            this.log('État ambigu en fin de cycle · compteur 255/0 · état inchangé, compteur conservé');
            this.emit({ type: 'state', state: this.state, serial: this.serial });
            return;
        }
        if (delta > 127) {
            if (p.type === 'MOVE')
                this.log('MOVE ignoré · ancien · compteur ' + serial);
            return;
        }
        if (p.type === 'MOVE') {
            if (delta === 0) {
                this.log('MOVE ignoré · doublon · compteur ' + serial);
                return;
            }
            this.moves.set(serial, { move: p.move, deviceMs: p.deviceMs, arrival: now });
        }
        else
            this.snapshots.set(serial, p);
        this.drain(now);
    }
    tick(now) { this.drain(now); }
    drain(now) {
        if (this.state === null || this.serial === null)
            return;
        for (let n = 0; n < 128; n++) {
            this.discardOld();
            const check = this.snapshots.get(this.serial);
            if (check) {
                this.snapshots.delete(this.serial);
                if (signature(this.state) !== signature(check.state)) {
                    this.log('État divergent au compteur ' + this.serial);
                    this.emit({ type: 'lost', reason: 'Mouvement manquant ou état divergent.' });
                }
                this.accept(check);
            }
            const next = (this.serial + 1) & 255, move = this.moves.get(next);
            if (move) {
                this.moves.delete(next);
                if (move.deviceMs === null)
                    this.log('MOVE récupéré depuis historique GAN · ' + move.move + ' · compteur ' + next);
                this.advance(move.move, next, move.deviceMs, move.arrival);
                this.resetGap();
                continue;
            }
            if (!this.moves.size && !this.snapshots.size) {
                this.resetGap();
                return;
            }
            if (this.since === null) {
                this.since = now;
                this.log('Paquet manquant ou retardé · attente compteur ' + next);
            }
            const elapsed = now - this.since;
            // Wait briefly for a live packet, then request the known history window. Retry without flooding GATT.
            if (this.requestHistory && elapsed >= 80 && elapsed < 1400 && now - this.requestAt >= 300 && this.requestCount < 4) {
                const latest = [...this.moves.keys(), ...this.snapshots.keys()].sort((a, b) => ganSerialDelta(this.serial, b) - ganSerialDelta(this.serial, a))[0];
                const window = latest === undefined ? null : historyWindow(next, latest);
                if (window) {
                    this.requestAt = now;
                    this.requestCount++;
                    for (let i = 0; i < window.count; i++)
                        this.requested.add(window.end - i);
                    this.log('Demande historique GAN · compteur ' + window.end + ' · ' + window.count + ' mouvements');
                    this.requestHistory(window.end, window.count);
                }
            }
            if (elapsed < (this.requestHistory ? 1500 : this.grace))
                return;
            const snapshot = this.snapshots.get(next);
            if (snapshot) {
                const inferred = inferQuarterTurn(this.state, snapshot.state);
                if (inferred) {
                    this.log('MOVE retrouvé par état complet · ' + inferred + ' · compteur ' + next + ' · horodatage inconnu');
                    this.advance(inferred, next, null, now);
                    this.resetGap();
                    continue;
                }
            }
            const ordered = [...this.snapshots.entries()].sort((a, b) => ganSerialDelta(this.serial, a[0]) - ganSerialDelta(this.serial, b[0]));
            const latest = ordered.at(-1);
            if (!latest) {
                if (elapsed < 1200 && this.moves.size < 32)
                    return;
                this.log('Discontinuité détectée · attente état complet');
                this.emit({ type: 'lost', reason: 'Mouvement manquant · attente état complet.' });
                this.state = null;
                this.serial = null;
                this.moves.clear();
                this.snapshots.clear();
                this.resetGap();
                return;
            }
            this.log('Resynchronisation sur état complet · compteur attendu ' + this.serial + ' · reçu ' + latest[0]);
            this.emit({ type: 'lost', reason: 'Mouvement manquant ou état divergent.' });
            this.snapshots.clear();
            this.accept(latest[1]);
            this.resetGap();
        }
    }
}
//# sourceMappingURL=gan-stream.js.map