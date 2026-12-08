import { applyAlg, invertMove, signature, solved } from './cube.js';
const solvedKey = signature(solved());
// Consecutive turns of a face can be combined without changing the target.
function reducePath(path) { const stack = []; for (const m of path) {
    const face = m[0], count = m.endsWith('2') ? 2 : m.endsWith("'") ? 3 : 1;
    const last = stack.at(-1);
    if (last?.face === face) {
        last.count = (last.count + count) % 4;
        if (!last.count)
            stack.pop();
    }
    else
        stack.push({ face, count });
} return stack.flatMap(({ face, count }) => count === 1 ? [face] : count === 2 ? [face + '2'] : [face + "'"]); }
export class PhysicalSolve {
    success;
    allowEstimatedEndpoints;
    constructor(success = (s) => signature(s) === solvedKey, allowEstimatedEndpoints = false) {
        this.success = success;
        this.allowEstimatedEndpoints = allowEstimatedEndpoints;
    }
    guideFeedback = null;
    guideDelayUntil = 0;
    mistakes = 0;
    /** During free manipulation, abandon correction chains and wait for a stable state. */
    guideTurn(move, state, arrival) { const expected = this.pending[0]; if (signature(state) === this.target) {
        this.pending = [];
        this.phase = 'ready';
        this.guideFeedback = null;
        this.mistakes = 0;
        return;
    } const correct = expected === move || (expected?.endsWith('2') && expected[0] === move[0]); this.guideFeedback = correct ? 'ok' : expected?.[0] === move[0] ? 'direction' : 'wrong'; this.mistakes = correct ? 0 : this.mistakes + 1; if (this.mistakes >= 2) {
        this.phase = 'waiting';
        this.pending = [];
        this.guideDelayUntil = arrival + 1500;
        this.reason = 'Échauffement · nouveau trajet après 1,5 s d’immobilité.';
        return;
    } this.pending = reducePath([invertMove(move), ...this.pending]); }
    waitingTurn(state, arrival) { if (this.guideDelayUntil) {
        this.guideDelayUntil = arrival + 1500;
        return;
    } this.sync(state); if (this.phase === 'waiting') {
        this.guideDelayUntil = arrival + 1500;
        this.reason = 'Échauffement · nouveau trajet après 1,5 s d’immobilité.';
    } }
    timeEstimated = false;
    observations = [];
    /** Keep real device intervals wherever possible; extrapolate missing endpoints only from receipt times. */
    estimatedTimeline() { const a = this.observations; const anchors = a.flatMap((m, i) => m.device === null ? [] : [i]); const times = a.map(() => 0); if (anchors.length) {
        const first = anchors[0], last = anchors.at(-1);
        const lead = Math.max(0, a[first].arrival - a[0].arrival);
        times[first] = lead;
        for (let i = 0; i < first; i++)
            times[i] = lead * i / first;
        for (let j = 1; j < anchors.length; j++) {
            const l = anchors[j - 1], r = anchors[j], delta = (a[r].device - a[l].device) >>> 0;
            if (delta > 1800000) {
                this.lost('Horloge du cube incohérente.');
                return false;
            }
            for (let i = l + 1; i <= r; i++)
                times[i] = times[l] + delta * (i - l) / (r - l);
        }
        const tail = Math.max(0, a.at(-1).arrival - a[last].arrival);
        for (let i = last + 1; i < a.length; i++)
            times[i] = times[last] + tail * (i - last) / (a.length - 1 - last);
    }
    else
        for (let i = 1; i < a.length; i++)
            times[i] = Math.max(times[i - 1], a[i].arrival - a[0].arrival); this.timeMs = Math.round(times.at(-1) ?? 0); if (!Number.isFinite(this.timeMs) || this.timeMs > 1800000) {
        this.lost('Horloge du cube incohérente.');
        return false;
    } this.moves = a.map((m, i) => ({ move: m.move, tMs: Math.round(times[i]), estimated: true })); this.lastElapsed = this.timeMs; this.timeEstimated = true; return true; }
    approximateFinish(state, arrival) { if (!this.estimatedTimeline())
        return; if (this.success(state)) {
        this.confirmationAt = arrival;
        this.phase = 'confirming';
    } }
    phase = 'waiting';
    pending = [];
    moves = [];
    timeMs = 0;
    reason = '';
    origin = solved();
    target = '';
    goal = solved();
    scramble = [];
    confirmationAt = 0;
    lastDevice = 0;
    firstArrival = 0;
    lastElapsed = 0;
    recovering = false;
    recovered = [];
    begin(scramble, state, origin = solved()) { this.guideFeedback = null; this.guideDelayUntil = 0; this.mistakes = 0; this.origin = origin; this.scramble = [...scramble]; this.goal = applyAlg(origin, scramble); this.target = signature(this.goal); this.moves = []; this.observations = []; this.timeEstimated = false; this.recovered = []; this.timeMs = 0; this.lastElapsed = 0; this.reason = ''; this.recovering = false; this.pending = []; this.phase = 'waiting'; if (state)
        this.sync(state); }
    targetState() { return this.goal; }
    /** Replace the setup route without changing the original target or recorded scramble. */
    setGuidePath(state, path) { if (this.phase !== 'waiting' || signature(applyAlg(state, path)) !== this.target)
        throw Error('Trajet invalide'); this.guideDelayUntil = 0; this.guideFeedback = null; this.mistakes = 0; this.origin = state; this.scramble = [...path]; this.pending = reducePath(path); this.recovering = false; this.reason = ''; this.phase = this.pending.length ? 'guiding' : 'ready'; }
    // A lost packet during setup must not create a false start or a false record.
    recoverSetup() { if (['waiting', 'guiding', 'ready'].includes(this.phase)) {
        this.recovering = true;
        this.phase = 'waiting';
        this.pending = [];
        this.reason = 'Synchronisation perdue : attente de l’état du cube.';
        return true;
    } return false; }
    sync(state) {
        const key = signature(state);
        if (this.phase === 'waiting') {
            if (this.guideDelayUntil)
                return;
            if (key === this.target) {
                this.pending = [];
                this.phase = 'ready';
                this.recovering = false;
                this.reason = '';
                return;
            }
            // Resume only from an exact known setup prefix, including either half-turn direction.
            if (this.recovering) {
                let prefix = this.origin;
                let remaining = null;
                for (let i = 0; i <= this.scramble.length; i++) {
                    if (signature(prefix) === key)
                        remaining = reducePath(this.scramble.slice(i));
                    const m = this.scramble[i];
                    if (!m)
                        break;
                    if (m.endsWith('2'))
                        for (const quarter of [m[0], m[0] + "'"]) {
                            if (signature(applyAlg(prefix, [quarter])) === key)
                                remaining = reducePath([quarter, ...this.scramble.slice(i + 1)]);
                        }
                    prefix = applyAlg(prefix, [m]);
                }
                if (remaining) {
                    this.pending = remaining;
                    this.phase = key === this.target ? 'ready' : 'guiding';
                    this.recovering = false;
                    this.reason = '';
                    return;
                }
                this.reason = 'Cube resynchronisé : résous-le pour reprendre le mélange.';
            }
            if (key === signature(this.origin)) {
                this.pending = reducePath(this.scramble);
                this.phase = this.target === key ? 'ready' : 'guiding';
                this.recovering = false;
                this.reason = '';
            }
        }
        else if (this.phase === 'confirming') {
            if (this.success(state))
                this.phase = 'finished';
            else
                this.lost('État final non confirmé.');
        }
    }
    /** A facelet-confirmed turn has no device timestamp. Keep exact solve endpoints only. */
    recoveredMove(move, state, arrival = 0) { if (this.phase === 'waiting') {
        this.waitingTurn(state, arrival);
        return;
    } if (this.phase === 'guiding') {
        this.guideTurn(move, state, arrival);
        return;
    } if (this.allowEstimatedEndpoints && ['ready', 'running'].includes(this.phase)) {
        const first = this.phase === 'ready';
        this.observations.push({ move, device: null, arrival });
        if (first) {
            this.phase = 'running';
            this.firstArrival = arrival;
            this.lastElapsed = 0;
            this.timeEstimated = true;
        }
        if (this.timeEstimated || this.success(state)) {
            this.approximateFinish(state, arrival);
            return;
        }
        this.recovered.push(move);
        return;
    } if (this.phase === 'running' && !this.success(state)) {
        this.recovered.push(move);
        return;
    } if (this.phase === 'ready' || this.phase === 'running' || this.phase === 'confirming')
        this.lost('Horodatage du premier ou dernier mouvement manquant : tentative non enregistrée.'); }
    lost(reason) { if (this.phase === 'finished')
        return; this.phase = 'interrupted'; this.reason = reason; this.pending = []; }
    move(move, state, deviceMs, arrival) { if (this.phase === 'waiting') {
        this.waitingTurn(state, arrival);
        return;
    } if (this.phase === 'guiding') {
        this.guideTurn(move, state, arrival);
        return;
    } if (this.phase === 'confirming') {
        this.lost('Nouveau mouvement avant confirmation de la résolution.');
        return;
    } if (this.phase === 'ready') {
        this.phase = 'running';
        this.lastDevice = deviceMs;
        this.firstArrival = arrival;
        this.lastElapsed = 0;
    } if (this.phase !== 'running')
        return; if (this.allowEstimatedEndpoints) {
        this.observations.push({ move, device: deviceMs, arrival });
        if (this.timeEstimated) {
            this.approximateFinish(state, arrival);
            return;
        }
    } const delta = (deviceMs - this.lastDevice) >>> 0; const elapsed = this.lastElapsed + delta; if (delta > 1800000 || elapsed > 1800000) {
        this.lost('Horloge du cube incohérente.');
        return;
    } if (this.recovered.length) {
        const count = this.recovered.length;
        this.recovered.forEach((m, i) => this.moves.push({ move: m, tMs: Math.round(this.lastElapsed + delta * (i + 1) / (count + 1)), estimated: true }));
        this.recovered = [];
    } this.lastDevice = deviceMs; this.lastElapsed = elapsed; this.moves.push({ move, tMs: elapsed }); if (this.success(state)) {
        this.timeMs = elapsed;
        this.confirmationAt = arrival;
        this.phase = 'confirming';
    } }
    elapsed(now) { return this.phase === 'running' ? Math.max(this.lastElapsed, now - this.firstArrival) : ['confirming', 'finished'].includes(this.phase) ? this.timeMs : 0; }
    checkTimeout(now) { if (this.phase === 'confirming' && now - this.confirmationAt > 5000)
        this.lost('État final non reçu : nouvelle tentative nécessaire.'); }
}
export function replayStates(scramble, moves) { const initial = applyAlg(solved(), scramble.trim().split(/\s+/).filter(Boolean)); const states = [initial]; for (const m of moves)
    states.push(applyAlg(states.at(-1), [m.move])); return states; }
//# sourceMappingURL=physical.js.map