import { applyMove, applyAlg, parseAlg, signature, solved, FACES, COLORS, canonicalCenters } from './cube.js';
export const faceNames = { U: 'blanc', D: 'jaune', F: 'vert', B: 'bleu', R: 'rouge', L: 'orange' };
const equal = (a, b) => a.every((v, i) => v === b[i]);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const norm = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
const reference = solved();
const solvedKey = signature(reference);
/** Ordered CFOP state checkpoints. Later algorithms may temporarily disrupt earlier phases.
 * Pair checkpoints are inferred only within the F2L interval, when the cross is intact.
 */
export function analyzeSolve(s, cross = 'U') {
    if (s.source === 'manual' || !s.moves.length)
        return { ok: false, reason: 'Aucun flux de mouvements exploitable.' };
    if (s.penalty === 'DNF')
        return { ok: false, reason: 'Résolution DNF : rapport CFOP non calculé.' };
    try {
        const scramble = parseAlg(s.scramble);
        if (!Number.isFinite(s.timeMs) || s.timeMs < 0 || s.moves.some((m, i) => !Number.isFinite(m.tMs) || m.tMs < 0 || m.tMs > s.timeMs + 1 || (i > 0 && m.tMs < s.moves[i - 1].tMs)))
            return { ok: false, reason: 'Horodatages incohérents.' };
        const axis = norm[cross], sides = FACES.filter(f => dot(norm[f], axis) === 0), last = FACES.find(f => dot(norm[f], axis) === -1);
        const isEdge = (p) => p.filter(v => v !== 0).length === 2;
        const crossStickers = reference.filter(t => dot(t.p, axis) === 1 && isEdge(t.p));
        const slots = sides.flatMap((a, i) => sides.slice(i + 1).filter(b => dot(norm[a], norm[b]) === 0).map(b => ({ colors: [a, b], stickers: reference.filter(t => dot(t.p, norm[a]) === 1 && dot(t.p, norm[b]) === 1 && dot(t.p, axis) >= 0) })));
        const exact = (state, target) => target.every(t => state.some(s => s.color === t.color && equal(s.p, t.p) && equal(s.n, t.n)));
        const predicates = [(state) => exact(state, crossStickers), ...slots.map(slot => (state) => exact(state, slot.stickers)), (state) => state.filter(t => equal(t.n, norm[last])).every(t => t.color === last)];
        let state = applyAlg(reference, scramble);
        const checkpoints = [];
        const inspect = () => { const normalized = canonicalCenters(state); checkpoints.push(predicates.map(p => p(normalized))); };
        inspect();
        s.moves.forEach(m => { state = applyMove(state, m.move); inspect(); });
        if (signature(canonicalCenters(state)) !== solvedKey)
            return { ok: false, reason: 'La relecture ne se termine pas sur un cube résolu : historique incomplet ou divergent.' };
        const crossEnd = checkpoints.findIndex(c => c[0]);
        const f2lEnd = checkpoints.findIndex((c, i) => i >= crossEnd && c.slice(0, 5).every(Boolean));
        const ollEnd = checkpoints.findIndex((c, i) => i >= f2lEnd && c.every(Boolean));
        // Last unsolved observation with a correct cross, within the F2L interval only.
        // Find the next correct observation, not an arbitrary intermediate turn.
        const pairMilestones = slots.map((_, slot) => { let lastBad = -1; for (let i = crossEnd; i <= f2lEnd; i++) {
            const c = checkpoints[i];
            if (c[0] && !c[slot + 1])
                lastBad = i;
        } return lastBad < 0 ? crossEnd : checkpoints.findIndex((c, i) => i > lastBad && c[0] && c[slot + 1]); });
        const end = s.moves.length;
        const time = (i) => i === 0 ? 0 : Math.min(s.timeMs, s.moves[i - 1].tMs);
        const split = (label, from, to, colors, final = false) => { const timeMs = Math.max(0, (final ? s.timeMs : time(to)) - time(from)), moves = to - from; const recognitionMs = moves === 0 ? 0 : from === 0 ? null : Math.min(timeMs, Math.max(0, time(from + 1) - time(from))); const recognitionEstimated = !!(moves && from && (s.moves[from - 1].estimated || s.moves[from].estimated)); return { label, from, to, timeMs, moves, tps: timeMs > 0 ? moves * 1000 / timeMs : null, recognitionMs, recognitionEstimated, estimated: !!(from && s.moves[from - 1].estimated || to && s.moves[to - 1].estimated), ...(colors ? { colors } : {}) }; };
        let cursor = crossEnd;
        const sorted = slots.map((slot, i) => ({ slot, index: pairMilestones[i] })).sort((a, b) => a.index - b.index);
        const pairs = sorted.map(({ slot, index }, i) => { const next = i === 3 ? f2lEnd : Math.max(cursor, index); const r = split('Paire ' + (i + 1), cursor, next, slot.colors); cursor = next; return r; });
        const result = { crossFace: cross, cross: split('Croix', 0, crossEnd), f2l: split('F2L', crossEnd, f2lEnd), pairs, oll: split('OLL', f2lEnd, ollEnd), pll: split('PLL', ollEnd, end, undefined, true), totalMs: s.timeMs, estimated: s.moves.some(m => m.estimated), precompleted: sorted.filter(p => p.index <= crossEnd).length };
        return { ok: true, analysis: result };
    }
    catch {
        return { ok: false, reason: 'Notation ou état du cube non exploitable.' };
    }
}
export function splitColor(face) { return COLORS[face]; }
/** Earliest aligned cross, with earliest F2L as tie-breaker. A tied starting face is ambiguous. */
const autoCache = new WeakMap();
export function analyzeAutomatic(s) {
    const key = s.penalty + ':' + s.timeMs + ':' + s.moves.length + ':' + s.scramble;
    const cached = autoCache.get(s);
    if (cached?.key === key)
        return cached.result;
    const white = analyzeSolve(s, 'U');
    if (!white.ok) {
        autoCache.set(s, { key, result: white, ambiguous: false });
        return white;
    }
    const options = FACES.map(f => f === 'U' ? white : analyzeSolve(s, f)).filter((r) => r.ok).sort((a, b) => a.analysis.cross.to - b.analysis.cross.to || a.analysis.f2l.to - b.analysis.f2l.to);
    const result = options[0] ?? white;
    const ambiguous = options.length > 1 && options[1].analysis.cross.to === result.analysis.cross.to && options[1].analysis.f2l.to === result.analysis.f2l.to;
    autoCache.set(s, { key, result, ambiguous });
    return result;
}
export function automaticCrossCertain(s) { const r = analyzeAutomatic(s); return r.ok && !autoCache.get(s)?.ambiguous ? r.analysis.crossFace : null; }
//# sourceMappingURL=solve-analysis.js.map