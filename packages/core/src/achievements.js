import { applyAlg, applyMove, canonicalCenters, faceColor, FACES, isSolved, solved } from './cube.js';
import { analyzeAutomatic, automaticCrossCertain } from './solve-analysis.js';
import { effective } from './timer.js';
/** Milestones reflect existing valid solves, not streaks or repeated engagement. */
export const ACHIEVEMENTS = [
    { id: 'first', name: 'Le cube a perdu', description: 'Terminer une première résolution.', limit: Infinity },
    { id: 'sub60', name: 'Une minute papillon', description: 'Résoudre en moins de 60 s.', limit: 60000 },
    { id: 'sub30', name: 'Trente secondes chrono', description: 'Résoudre en moins de 30 s.', limit: 30000 },
    { id: 'sub20', name: 'Ça tourne rond', description: 'Résoudre en moins de 20 s.', limit: 20000 },
    { id: 'sub15', name: 'Les doigts en Wi-Fi', description: 'Résoudre en moins de 15 s.', limit: 15000 },
    { id: 'sub10', name: 'Cube en PLS', description: 'Résoudre en moins de 10 s.', limit: 10000 },
    { id: 'sub5', name: 'Le temps a laggé', description: 'Résoudre en moins de 5 s.', limit: 5000 },
];
const rarities = { first: 'common', sub60: 'common', sub30: 'uncommon', sub20: 'rare', sub15: 'rare', sub10: 'epic', sub5: 'legendary', solves10: 'common', solves50: 'uncommon', solves100: 'uncommon', solves250: 'rare', solves500: 'epic', solves1000: 'legendary', 'beyond-limits': 'legendary', colorblind: 'epic', 'v6-turbo': 'rare', 'aura-mango': 'rare', 'over-9000': 'legendary', 'pi-tps': 'rare', 'f2l-master': 'uncommon', 'gan-master': 'epic', bouquet: 'uncommon', cubeception: 'rare', majorant: 'legendary' };
export const achievementRarity = (id) => rarities[id] ?? 'common';
export function achievements(solves, training, events = {}) { const timed = ACHIEVEMENTS.map(a => { const first = [...solves].filter(s => s.timeMs > 0 && effective(s) < a.limit).sort((a, b) => a.date.localeCompare(b.date))[0]; return { ...a, unlocked: !!first, date: first?.date ?? null }; }); const ids = Array.from({ length: 41 }, (_, i) => ['', '-fl', '-bl', '-br'].map(suffix => 'f2l-' + (i + 1) + suffix)).flat(); const count = ids.filter(id => training?.preferences[id]?.status === 'mastered').length; const valid = solves.filter(s => s.timeMs > 0 && Number.isFinite(effective(s))).sort((a, b) => a.date.localeCompare(b.date)); const usage = [{ n: 10, name: 'Premiers tours' }, { n: 50, name: 'Cube régulier' }, { n: 100, name: 'Centurion' }, { n: 250, name: 'Deux cent cinquante' }, { n: 500, name: 'Demi-millier' }, { n: 1000, name: 'Millénaire' }].map(({ n, name }) => ({ id: 'solves' + n, name, description: 'Enregistrer ' + n + ' résolutions valides (' + Math.min(valid.length, n) + '/' + n + ').', limit: Infinity, unlocked: valid.length >= n, date: valid[n - 1]?.date ?? null })); return [...timed, ...usage, ...specialAchievements(valid, training, events), { id: 'majorant', name: 'Majorant', description: 'Maîtriser les 41 cas F2L dans les quatre slots (' + count + '/164).', limit: Infinity, unlocked: count === 164, date: null }].map(a => ({ ...a, rarity: achievementRarity(a.id) })); }
const opposite = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
const axis = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
const eq = (a, b) => a.every((x, i) => x === b[i]);
const pieces = (s) => { const map = new Map(); for (const t of s) {
    const k = t.p.join(',');
    const a = map.get(k) ?? [];
    a.push(t);
    map.set(k, a);
} return [...map.values()]; };
/** A daisy: four same-coloured edge stickers around the opposite-colored center. */
export function hasFlower(s) { for (const f of FACES) {
    const c = faceColor(s, f, 1, 1);
    if ([[0, 1], [1, 0], [1, 2], [2, 1]].every(([r, col]) => faceColor(s, f, r, col) === opposite[c]))
        return true;
} return false; }
/** H permutation recognition with AUF: corners solved, opposite last-layer edges exchanged. */
export function isHPerm(s, cross) {
    const last = opposite[cross];
    const normalized = canonicalCenters(s);
    for (const auf of ['', last, last + '2', last + "'"]) {
        const state = auf ? applyMove(normalized, auf) : normalized;
        let good = true;
        for (const t of state) {
            const lastEdge = dot(t.p, axis[last]) === 1 && t.p.filter(v => v !== 0).length === 2;
            const face = FACES.find(f => eq(axis[f], t.n));
            if (!face) {
                good = false;
                break;
            }
            const expected = lastEdge && face !== last ? opposite[face] : face;
            if (t.color !== expected) {
                good = false;
                break;
            }
        }
        if (good)
            return true;
    }
    return false;
}
/** Paired F2L corner + edge in a wrong slot, with the same two side colors
 * pointing along the same normals; a misplaced single piece is not counted. */
export function wrongPairSlots(state, cross) {
    const s = canonicalCenters(state), a = axis[cross], out = new Set(), all = pieces(s);
    const crossEdges = all.filter(p => p.length === 2 && dot(p[0].p, a) === 1);
    if (crossEdges.length !== 4 || !crossEdges.every(p => p.every(t => eq(t.n, axis[t.color]))))
        return out;
    for (const corner of all.filter(p => p.length === 3 && dot(p[0].p, a) === 1)) {
        const base = corner.find(t => t.color === cross && eq(t.n, a));
        if (!base)
            continue;
        const sides = corner.filter(t => t !== base);
        if (sides.some(t => t.color === opposite[cross]))
            continue;
        const edgePos = corner[0].p.map((x, i) => x - a[i]);
        const edge = all.find(p => p.length === 2 && eq(p[0].p, edgePos));
        if (!edge || !sides.every(t => edge.some(e => e.color === t.color && eq(e.n, t.n))))
            continue;
        if (sides.every(t => eq(t.n, axis[t.color])))
            continue;
        out.add(corner[0].p.join(',') + ':' + sides.map(t => t.color).sort().join(''));
    }
    return out;
}
const evidenceCache = new WeakMap();
function evidence(s) {
    const key = s.penalty + ':' + s.timeMs + ':' + (s.moves?.length ?? 0);
    const cache = evidenceCache.get(s);
    if (cache?.key === key)
        return cache.value;
    const value = { cross: null, h: false, wrong: 0, flower: false };
    if (s.source === 'manual' || !s.moves?.length || !s.scramble || !Number.isFinite(s.timeMs) || s.penalty === 'DNF')
        return value;
    try {
        const r = analyzeAutomatic(s);
        if (!r.ok)
            return value;
        const a = r.analysis;
        value.cross = automaticCrossCertain(s);
        let state = applyAlg(solved(), s.scramble.trim().split(/\s+/).filter(Boolean));
        let previous = new Set();
        for (let i = 0; i <= s.moves.length; i++) {
            if (i === a.pll.from && a.pll.moves > 1) {
                const first = s.moves[a.pll.from], last = s.moves[a.pll.to - 1], duration = last.tMs - first.tMs;
                if (duration > 0 && duration < 1000 && !first.estimated && !last.estimated)
                    value.h = isHPerm(state, a.crossFace);
            }
            if (i >= a.cross.to && i <= a.f2l.to && value.cross) {
                const current = wrongPairSlots(state, value.cross);
                if (i > a.cross.to)
                    for (const id of current)
                        if (!previous.has(id))
                            value.wrong++;
                previous = current;
            }
            if (!value.flower && i > 0)
                value.flower = hasFlower(state);
            if (i < s.moves.length)
                state = applyMove(state, s.moves[i].move);
        }
        if (!isSolved(state))
            return { cross: null, h: false, wrong: 0, flower: false };
    }
    catch {
        return { cross: null, h: false, wrong: 0, flower: false };
    }
    evidenceCache.set(s, { key, value });
    return value;
}
function specialAchievements(valid, training, events) {
    const first = (predicate) => valid.find(predicate)?.date ?? null;
    const rate = (s) => s.source !== 'manual' && s.moves?.length && s.timeMs > 0 && !s.moves.some(m => m.estimated) ? s.moves.length * 1000 / s.timeMs : 0;
    const fromDate = (id, name, description, date, hidden = false) => ({ id, name, description, limit: Infinity, unlocked: !!date, date, hidden });
    const observed = valid.filter(s => s.moves?.length).map(s => ({ s, e: evidence(s) }));
    const crosses = new Set();
    let colorblind = null, wrong = 0, wrongDate = null;
    for (const { s, e } of observed) {
        if (e.cross) {
            crosses.add(e.cross);
            if (crosses.size === 6 && !colorblind)
                colorblind = s.date;
        }
        wrong += e.wrong;
        if (wrong >= 10 && !wrongDate)
            wrongDate = s.date;
    }
    const hSolve = observed.find(x => x.e.h)?.s.date ?? null;
    const hTraining = training?.attempts.filter(a => ['pll-H', '2pll-H'].includes(a.caseId) && a.success && a.verified && !a.timeEstimated && a.timeMs !== null && a.timeMs > 0 && a.timeMs < 1000).sort((a, b) => a.date.localeCompare(b.date))[0]?.date ?? null;
    const h = [hSolve, hTraining].filter((d) => !!d).sort()[0] ?? null;
    const mastered = ['Ga', 'Gb', 'Gc', 'Gd', 'Aa', 'Ab', 'Na', 'Nb'].every(p => training?.preferences['pll-' + p]?.status === 'mastered');
    const flower = events.flower ?? observed.find(x => x.e.flower)?.s.date ?? null;
    const cubeception = events.cubeception ?? first(s => matchesCubeceptionSuffix((s.moves ?? []).map(m => m.move)));
    return [
        fromDate('beyond-limits', 'Au-delà des limites', 'Exécuter une H-perm vérifiée en moins d’une seconde.', h),
        fromDate('colorblind', 'colorblind', 'Résoudre avec une croix initiale identifiée sur chacune des six couleurs (' + crosses.size + '/6).', colorblind),
        fromDate('v6-turbo', 'V6-Turbo', 'Atteindre au moins 4 TPS sur une résolution mesurée.', first(s => rate(s) >= 4)),
        fromDate('aura-mango', 'Aura mango', 'Arrêter le chronomètre sur 0.69 s.', first(s => s.penalty === 'none' && Math.floor(s.timeMs / 10) === 69), true),
        fromDate('over-9000', "It's over 9000...", 'Terminer une résolution avec plus de 9000 mouvements.', first(s => (s.moves?.length ?? 0) > 9000), true),
        fromDate('pi-tps', 'circle gets the square', 'Obtenir un TPS moyen affiché de 3.14.', first(s => rate(s).toFixed(2) === '3.14'), true),
        fromDate('f2l-master', 'F2L master', 'Insérer une paire F2L assemblée dans un mauvais slot dix fois (' + Math.min(wrong, 10) + '/10).', wrongDate, true),
        { id: 'gan-master', name: 'GAN', description: 'Maîtriser les quatre G-perms, les deux A-perms et les deux N-perms.', limit: Infinity, unlocked: mastered, date: null, hidden: true },
        fromDate('bouquet', 'Un joli bouquet', 'Former une fleur de quatre arêtes autour du centre opposé.', flower, true),
        fromDate('cubeception', 'Cubeception', 'Exécuter le motif cube dans un cube (ou cube dans un cube dans un cube) en derniers mouvements.', cubeception, true)
    ];
}
/** Recognition is based on the most recent contiguous turns, not the entire solve.
 * Half turns from BLE may arrive as two identical quarter turns. Whole-cube orientations
 * are equivalent for outer-face sequences. Pattern references: https://kubixel.com/en/patterns/
 */
const cubeceptionPatterns = ["F L F U' R U F2 L2 U' L' B D' B' L2 U", "U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'"];
function compactTurns(moves) { const stack = []; for (const m of moves) {
    if (!/^[URFDLB](?:2|')?$/.test(m)) {
        stack.length = 0;
        continue;
    }
    const face = m[0], n = m.endsWith('2') ? 2 : m.endsWith("'") ? 3 : 1;
    const last = stack.at(-1);
    if (last?.face === face) {
        last.n = (last.n + n) % 4;
        if (last.n === 0)
            stack.pop();
    }
    else
        stack.push({ face, n });
} return stack.map(({ face, n }) => face + (n === 2 ? '2' : n === 3 ? "'" : '')); }
const orientationMaps = () => { const out = []; const queue = [solved()]; const seen = new Set(); for (let i = 0; i < queue.length; i++) {
    const state = queue[i];
    const key = FACES.map(f => faceColor(state, f, 1, 1)).join('');
    if (seen.has(key))
        continue;
    seen.add(key);
    out.push(Object.fromEntries(FACES.map((f, j) => [f, key[j]])));
    for (const move of ['x', 'y', 'z'])
        queue.push(applyMove(state, move));
} return out; };
const rotatedPatterns = new Map();
for (const pattern of cubeceptionPatterns) {
    const p = pattern.split(' ');
    for (const map of orientationMaps()) {
        const moves = compactTurns(p.map(m => map[m[0]] + m.slice(1)));
        let values = rotatedPatterns.get(moves.length);
        if (!values) {
            values = new Set();
            rotatedPatterns.set(moves.length, values);
        }
        values.add(moves.join(' '));
    }
}
export function matchesCubeceptionSuffix(moves) { const recent = moves.slice(-48); for (const [length, keys] of rotatedPatterns) {
    if (recent.length < length)
        continue;
    for (let start = Math.max(0, recent.length - length * 2); start <= recent.length - length; start++) {
        const candidate = compactTurns(recent.slice(start));
        if (candidate.length === length && keys.has(candidate.join(' ')))
            return true;
    }
} return false; }
//# sourceMappingURL=achievements.js.map