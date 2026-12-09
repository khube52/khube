export class Timer {
    state = 'idle';
    startAt = 0;
    endAt = 0;
    moves = [];
    arm() { if (this.state === 'running')
        throw Error('Timer running'); this.state = 'ready'; this.moves = []; this.startAt = 0; this.endAt = 0; }
    start(now) { if (this.state !== 'ready')
        return false; this.startAt = now; this.state = 'running'; return true; }
    record(move, now) { if (this.state === 'running')
        this.moves.push({ move, tMs: Math.max(0, Math.round(now - this.startAt)) }); }
    stop(now) { if (this.state !== 'running')
        return false; this.endAt = Math.max(now, this.startAt); this.state = 'finished'; return true; }
    interrupt() { if (this.state === 'running')
        this.state = 'interrupted'; }
    elapsed(now) { return this.state === 'running' ? Math.max(0, now - this.startAt) : this.state === 'finished' ? this.endAt - this.startAt : 0; }
}
export const effective = (s) => s.penalty === 'DNF' ? Infinity : s.timeMs + (s.penalty === '+2' ? 2000 : 0);
export function average(solves, n, trim = n >= 5 ? Math.ceil(n * .05) : 0) { if (solves.length < n)
    return null; const a = solves.slice(-n).map(effective).sort((a, b) => a - b).slice(trim, n - trim); return a.reduce((x, y) => x + y, 0) / a.length; }
export function formatTime(ms) { if (ms === null)
    return '—'; if (!Number.isFinite(ms))
    return 'DNF'; const cs = Math.floor(Math.max(0, ms) / 10); const sec = Math.floor(cs / 100); const rest = (cs % 100).toString().padStart(2, '0'); return sec >= 60 ? `${Math.floor(sec / 60)}:${(sec % 60).toString().padStart(2, '0')}.${rest}` : `${sec}.${rest}`; }
/** Best completed rolling window in the provided chronological history. */
export function personalBest(solves, n) {
    let best = Infinity;
    for (let i = n; i <= solves.length; i++) {
        const a = average(solves.slice(i - n, i), n);
        if (a !== null && a < best)
            best = a;
    }
    return Number.isFinite(best) ? best : null;
}
/** Average rate since the timer started; no misleading value for manual timing. */
export function turnsPerSecond(moves, elapsedMs) { return moves > 0 && elapsedMs > 0 ? moves * 1000 / elapsedMs : null; }
/** Strict improvement over the global single PB, measured in stored milliseconds. */
export function singleImprovement(history, candidate) {
    let previous = Infinity;
    for (const solve of history)
        previous = Math.min(previous, effective(solve));
    const next = effective(candidate);
    return Number.isFinite(previous) && Number.isFinite(next) && next < previous ? previous - next : null;
}
/** WCA-style inspection, measured with the same monotonic clock as the timer. */
export class Inspection {
    started = null;
    get active() { return this.started !== null; }
    begin(now) { this.started = now; }
    clear() { this.started = null; }
    elapsed(now) { return this.started === null ? 0 : Math.max(0, now - this.started); }
    penalty(now) { if (!this.active)
        return 'none'; const ms = this.elapsed(now); return ms >= 17000 ? 'DNF' : ms >= 15000 ? '+2' : 'none'; }
    display(now) { const p = this.penalty(now); return p === 'none' ? String(Math.max(0, Math.ceil((15000 - this.elapsed(now)) / 1000))) : p; }
    consume(now) { const p = this.penalty(now); this.clear(); return p; }
}
export function sessionMoments(solves) { const times = solves.map(effective).filter(Number.isFinite); if (!times.length)
    return { mean: null, sd: null }; const mean = times.reduce((a, b) => a + b, 0) / times.length; return { mean, sd: Math.sqrt(times.reduce((sum, t) => sum + (t - mean) ** 2, 0) / times.length) }; }
//# sourceMappingURL=timer.js.map