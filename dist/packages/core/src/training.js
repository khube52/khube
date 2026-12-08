import { applyAlg, inverse, signature, solved } from './cube.js';
import { PhysicalSolve } from './physical.js';
import { caseGoalReached } from './cfop.js';
export const emptyTraining = () => ({ attempts: [], preferences: {} });
export function trainingStats(attempts) { const times = attempts.filter(a => a.success && a.timeMs !== null && !a.timeEstimated).map(a => a.timeMs); const avg = (n) => { if (times.length < n)
    return null; const t = times.slice(-n).sort((a, b) => a - b).slice(1, -1); return t.reduce((a, b) => a + b, 0) / t.length; }; return { count: attempts.length, success: attempts.filter(a => a.success).length, best: times.length ? Math.min(...times) : null, ao5: avg(5), ao12: avg(12), rate: attempts.length ? attempts.filter(a => a.success).length / attempts.length : null }; }
export function chooseCase(cases, attempts, weighted, random = Math.random) { if (!cases.length)
    throw Error('Empty case pool'); const weights = cases.map(c => { if (!weighted)
    return 1; const a = attempts.filter(t => t.caseId === c.id).slice(-10); const times = a.filter(t => t.success && t.timeMs !== null && !t.timeEstimated).map(t => t.timeMs); return 1 + a.filter(t => !t.success).length * 2 + (times.length ? Math.min(15, times.reduce((x, y) => x + y, 0) / times.length / 1000) : 5); }); let pick = random() * weights.reduce((a, b) => a + b, 0); for (let i = 0; i < cases.length; i++) {
    pick -= weights[i];
    if (pick < 0)
        return cases[i];
} return cases.at(-1); }
export class TrainingRun {
    item;
    setup;
    physical;
    readyAt = null;
    reactionMs = null;
    state;
    source;
    manualStart = null;
    manualEnd = null;
    recorded = false;
    constructor(item, source, current, setup = item.setup) {
        this.item = item;
        this.setup = setup;
        this.source = source;
        this.physical = new PhysicalSolve(s => caseGoalReached(s, item), source === 'gan');
        this.state = current ?? solved();
        this.physical.begin(setup, source === 'gan' ? current : null);
        if (source !== 'gan') {
            this.state = applyAlg(solved(), setup);
            this.physical.recoverSetup();
            this.physical.sync(this.state);
        }
    }
    resetFrom(origin, path) { this.state = origin; this.physical.begin(path, origin, origin); }
    markReady(now) { if (this.physical.phase === 'ready' && this.readyAt === null)
        this.readyAt = now; }
    sync(s, now) { this.state = s; this.physical.sync(s); this.markReady(now); }
    turn(move, s, device, now) { this.state = s; const before = this.physical.phase; if (before === 'ready' && device !== null)
        this.reactionMs = this.readyAt === null ? null : Math.max(0, Math.round(now - this.readyAt)); if (device === null)
        this.physical.recoveredMove(move, s, now);
    else
        this.physical.move(move, s, device, now); this.markReady(now); if (this.source === 'virtual' && this.physical.phase === 'confirming')
        this.physical.sync(s); }
    virtualTurn(move, now) { this.turn(move, applyAlg(this.state, [move]), Math.round(now) >>> 0, now); }
    manualToggle(now) { if (this.manualStart === null) {
        this.manualStart = now;
        this.reactionMs = this.readyAt === null ? null : Math.round(now - this.readyAt);
        this.physical.phase = 'running';
    }
    else if (this.manualEnd === null) {
        this.manualEnd = now;
        this.physical.timeMs = Math.max(0, Math.round(now - this.manualStart));
        this.physical.phase = 'finished';
    } }
    elapsed(now) { if (this.source === 'manual' && this.manualStart !== null)
        return Math.max(0, (this.manualEnd ?? now) - this.manualStart); return this.physical.elapsed(now); }
    /** An exact reset path is available after a verified run, even when OLL/F2L leaves the last layer unsolved. */
    resetPath() { if (this.physical.phase !== 'finished' || this.source === 'manual')
        return null; const path = inverse(this.physical.moves.map(m => m.move)); return signature(applyAlg(this.state, path)) === signature(applyAlg(solved(), this.setup)) ? path : null; }
}
//# sourceMappingURL=training.js.map