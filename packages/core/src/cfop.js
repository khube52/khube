import { applyAlg, applyMove, faceColor, FACES, inverse, parseAlg, signature, solved } from './cube.js';
export const F2L_SLOTS = ['FR', 'FL', 'BL', 'BR'];
export const slotLabels = { FR: 'Avant droit', FL: 'Avant gauche', BL: 'Arrière gauche', BR: 'Arrière droit' };
// All catalogue notation is yellow up / green front (z2 from the GAN frame).
const frameMap = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' };
export const displayTurn = (m) => frameMap[m[0]] + m.slice(1);
export const setupTurn = (move, frame) => frame === 'yellow' ? displayTurn(move) : move;
export const setupPhysicalTurn = (move, frame) => setupTurn(move, frame);
export function setupMoveMatches(expected, actual) { return expected === actual || (expected.endsWith('2') && [expected[0], expected[0] + "'"].includes(actual)); }
const opposite = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
// Remove regrips, wide turns and slices using the changing centre frame.
export function physicalNotation(text) { let frame = applyAlg(solved(), ['z2']); const out = []; for (const m of parseAlg(text)) {
    const base = m.replace(/[2']$/, '');
    const suffix = m.slice(base.length);
    const put = (f, s = suffix) => out.push(faceColor(frame, f, 1, 1) + s);
    const neg = suffix === '2' ? '2' : suffix === "'" ? '' : "'";
    if (base.length === 2 && base.endsWith('w'))
        put(opposite[base[0]]);
    else if (base === 'M') {
        put('R');
        put('L', neg);
    }
    else if (base === 'E') {
        put('U');
        put('D', neg);
    }
    else if (base === 'S') {
        put('F', neg);
        put('B');
    }
    else if (FACES.includes(base))
        put(base);
    frame = applyMove(frame, m);
} return out; }
const exact = (s) => s.every(t => t.color === faceAt(t.n));
function faceAt(n) { return n[0] === 1 ? 'R' : n[0] === -1 ? 'L' : n[1] === 1 ? 'U' : n[1] === -1 ? 'D' : n[2] === 1 ? 'F' : 'B'; }
export const pairSolved = (s) => s.filter(t => t.p[0] === -1 && t.p[1] >= 0 && t.p[2] === 1).every(t => t.color === faceAt(t.n));
export const firstLayers = (s) => s.filter(t => t.p[1] >= 0).every(t => t.color === faceAt(t.n));
export const oriented = (s) => Array.from({ length: 9 }, (_, i) => faceColor(s, 'D', Math.floor(i / 3), i % 3) === 'D').every(Boolean);
export function goalReached(s, goal) { if (goal === 'permutation')
    return exact(s); if (goal === 'pair')
    return pairSolved(s) && firstLayers(s); if (!firstLayers(s))
    return false; if (goal === 'orientation')
    return oriented(s); if (goal === 'edges')
    return [1, 3, 5, 7].every(i => faceColor(s, 'D', Math.floor(i / 3), i % 3) === 'D'); return oriented(s) && ['', 'D', 'D2', "D'"].some(m => { const a = m ? applyMove(s, m) : s; return a.filter(t => t.p[1] === -1 && Math.abs(t.p[0]) === 1 && Math.abs(t.p[2]) === 1).every(t => t.color === faceAt(t.n)); }); }
export function caseGoalReached(s, c) { return c.goal === 'pair' ? firstLayers(s) : goalReached(s, c.goal); }
const orientationKey = (s) => { const a = applyMove(s, 'z2'); return a.filter(t => t.color === 'D').map(t => `${t.p.join(',')}:${t.n.join(',')}`).sort().join(';'); };
export function ollKey(s) { return ['', 'D', 'D2', "D'"].map(m => orientationKey(m ? applyMove(s, m) : s)).sort()[0]; }
// Canonical PLL orbit under pre/post AUF (top-layer alignment).
function pllOrbit(s) {
    const keys = [];
    for (const a of ['', 'D', 'D2', "D'"])
        for (const b of ['', 'D', 'D2', "D'"]) {
            let t = a ? applyMove(s, a) : s;
            if (b) { // Relabel side colours: equivalent view of the last-layer permutation.
                // Relabel all colours and rotate whole cube back to fixed centres, then AUF.
                // Instead rotate around the vertical axis and relabel to preserve centres.
                const rot = b.replace('D', 'y');
                t = applyMove(t, rot);
                const centres = new Map();
                for (const st of t)
                    if (st.p.filter(v => v !== 0).length === 1)
                        centres.set(st.color, faceAt(st.n));
                t = t.map(st => ({ ...st, color: centres.get(st.color) }));
            }
            keys.push(signature(t));
        }
    return [...new Set(keys)].sort();
}
export function pllKey(s) { return pllOrbit(s)[0]; }
function pairPieces(s, colors = ['FL', 'FLU']) { const pieces = new Map(); for (const t of s) {
    const k = t.p.join(',');
    const group = pieces.get(k) ?? [];
    group.push(t);
    pieces.set(k, group);
} return [...pieces.values()].filter(g => colors.includes(g.map(t => t.color).sort().join(''))); }
function pairKey(s, colors) { return pairPieces(s, colors).flat().map(t => `${t.color}:${t.p.join(',')}:${t.n.join(',')}`).sort().join(';'); }
function compact(path) { const result = []; for (const m of path) {
    const last = result.at(-1), count = (x) => x.endsWith('2') ? 2 : x.endsWith("'") ? 3 : 1;
    if (last && last[0] === m[0]) {
        result.pop();
        const n = (count(last) + count(m)) % 4;
        if (n)
            result.push(m[0] + (n === 1 ? '' : n === 2 ? '2' : "'"));
    }
    else
        result.push(m);
} return result; }
const f2lKey = (s) => ['', 'D', 'D2', "D'"].map(m => pairKey(m ? applyMove(s, m) : s)).sort()[0];
const otherSlots = (s) => s.filter(t => t.p[1] >= 0 && !(t.p[0] === -1 && t.p[2] === 1)).every(t => t.color === faceAt(t.n));
// Primary front-right sequences: SpeedCubeDB via @moishy/algsets (MIT), published by Cube Academy.
const SCDB_F2L = ["U R U' R'", "U' F' U F", "F' U' F", "R U R'", "U' R U R' U2 R U' R'", "U F' U' F U2 F' U F", "U' R U2 R' U' R U2 R'", "r' U2 R2 U R2 U r", "U' R U' R' U F' U' F", "U' R U R' U R U R'", "U' R U2 R' U F' U' F", "R U' R' U R U' R' U2 R U' R'", "R U' R' U R' F R F' R U' R'", "U' R U' R' U R U R'", "F' U F U2 R U R'", "R U' R' U2 F' U' F", "R U2 R' U' R U R'", "F' U2 F U F' U' F", "U R U2 R' U R U' R'", "U' R U' R2 F R F' R U' R'", "U2 R U R' U R U' R'", "F' L' U2 L F", "U R U' R' U' R U' R' U R U' R'", "F U R U' R' F' R U' R'", "U' R' F R F' R U R'", "U R U' R' F R' F' R", "R U' R' U R U' R'", "R U R' U' F R' F' R", "R' F R F' U R U' R'", "R U R' U' R U R'", "U' R' F R F' R U' R'", "U R U' R' U R U' R' U R U' R'", "U' R U' R' U2 R U' R'", "U R U R' U2 R U R'", "U' R U R' U F' U' F", "U F' U' F U' R U R'", "R2 U2 F R2 F' U2 R' U R'", "R U' R' U' R U R' U2 R U' R'", "R U' R' U R U2 R' U R U' R'", "F' L' U2 L F R U R'", "R U' R' F' L' U2 L F"];
function f2lCases() {
    const triggers = ['U', "U'", 'U2', ...['U', "U'", 'U2'].flatMap(u => [`R ${u} R'`, `F' ${u} F`])].map(a => physicalNotation(a));
    const start = solved();
    const paths = new Map([[pairKey(start), []]]), groups = new Map();
    const queue = [{ state: start, path: [] }];
    for (let i = 0; i < queue.length; i++) {
        const { state, path } = queue[i];
        for (const t of triggers) {
            const next = applyAlg(state, t), key = pairKey(next);
            if (paths.has(key) || !otherSlots(next))
                continue;
            const p = compact([...path, ...t]);
            paths.set(key, p);
            queue.push({ state: next, path: p });
            if (goalReached(next, 'pair'))
                continue;
            const orbit = f2lKey(next);
            if (groups.has(orbit))
                continue;
            const alg = inverse(p).map(displayTurn).join(' ');
            const inSlot = pairPieces(next).map(g => g[0].p[1] >= 0);
            const group = inSlot.every(Boolean) ? 'Paire dans le slot' : inSlot.some(Boolean) ? 'Une pièce dans le slot' : 'Paire dans la couche haute';
            const c = { id: `f2l-${groups.size + 1}`, name: `F2L K${String(groups.size + 1).padStart(2, '0')}`, family: 'F2L', goal: 'pair', group, algorithms: [alg], setup: p, state: next };
            groups.set(orbit, c);
        }
    }
    for (const c of groups.values()) {
        const base = c.algorithms[0];
        const candidates = triggers.flatMap(t => { const next = applyAlg(c.state, t), path = paths.get(pairKey(next)); if (!path)
            return []; const solution = compact([...t, ...inverse(path)]); const alg = solution.map(displayTurn).join(' '); return alg !== base && goalReached(applyAlg(c.state, solution), 'pair') ? [alg] : []; }).sort((a, b) => a.split(' ').length - b.split(' ').length);
        const best = candidates.find(a => a.split(' ').length <= base.split(' ').length + 3);
        if (best)
            c.algorithms.push(best);
    }
    const primary = SCDB_F2L.map((alg, i) => { const setup = inverse(physicalNotation(alg)), state = applyAlg(start, setup), old = groups.get(f2lKey(state)); if (!old || !otherSlots(state) || goalReached(state, 'pair'))
        throw Error(`Invalid F2L reference ${i + 1}`); const candidates = old.algorithms.flatMap(a => ['', 'U', 'U2', "U'"].map(u => [u, a].filter(Boolean).join(' '))).filter(a => a !== alg && goalReached(applyAlg(state, physicalNotation(a)), 'pair')); return { ...old, name: `F2L ${i + 1}`, setup, state, algorithms: [alg, ...new Set(candidates)].slice(0, 4) }; });
    if (new Set(primary.map(c => c.id)).size !== 41)
        throw Error('F2L numbering collision');
    return primary;
}
// Mathematical move sequences from the public-domain algorithm tables in andyjudson/cfop (MIT repository).
const ollData = {
    1: ["R U2 R2 F R F' U2 R' F R F'"], 2: ["f U R U' R' S' U R U' R' F'"], 3: ["r' R2 U R' U r U2 r' U M'"], 4: ["R' F2 R2 U2 R' F' R U2 R2 F2 R"], 5: ["l' U2 L U L' U l"], 6: ["r U2 R' U' R U' r'"], 7: ["r U R' U R U2 r'"], 8: ["R' F' r U' r' F2 R", "l' U' L U' L' U2 l"], 9: ["R U R' U' R' F R2 U R' U' F'"], 10: ["R U R' U R' F R F' R U2 R'"], 11: ["r' R2 U R' U R U2 R' U M'"], 12: ["r R2 U' R U' R' U2 R U' M"], 13: ["F U R U' R2 F' R U R U' R'"], 14: ["R' F R U R' F' R F U' F'"], 15: ["r U r' R U R' U' r U' r'"], 16: ["R' F' R L' U' L U R' F R"], 17: ["F R' F' R U S' R U' R' S", "F R' F' R2 r' U R U' R' U' M'"], 18: ["r U R' U R U2 r' r' U' R U' R' U2 r"], 19: ["S' R U R' S U' R' F R F'"], 20: ["S R' U' R U R U R U' R' S'"], 21: ["R U R' U R U' R' U R U2 R'", "R U2 R' U' R U R' U' R U' R'"], 22: ["R U2 R2 U' R2 U' R2 U2 R"], 23: ["R2 D R' U2 R D' R' U2 R'", "R2 D' R U2 R' D R U2 R"], 24: ["R U R D R' U' R D' R2", "r U R' U' r' F R F'"], 25: ["R2 D' R U' R' D R U R", "F' r U R' U' r' F R"], 26: ["R U2 R' U' R U' R'"], 27: ["R U R' U R U2 R'"], 28: ["r U R' U' M U R U' R'"], 29: ["r2 D' r U r' D r2 U' r' U' r"], 30: ["F U R U2 R' U' R U2 R' U' F'"], 31: ["R' U' F U R U' R' F' R"], 32: ["S R U R' U' R' F R f'"], 33: ["R U R' U' R' F R F'"], 34: ["f R f' U' r' U' R U M'", "R U R2 U' R' F R U R U' F'"], 35: ["R U2 R2 F R F' R U2 R'"], 36: ["L' U' L U' L' U L U L F' L' F"], 37: ["F R' F' R U R U' R'"], 38: ["R U R' U R U' R' U' R' F R F'"], 39: ["L F' L' U' L U F U' L'"], 40: ["R' F R U R' U' F' U R", "f R' F' R U R U' R' S'"], 41: ["R U R' U R U2 R' F R U R' U' F'"], 42: ["R' U' R U' R' U2 R F R U R' U' F'"], 43: ["R' U' F' U F R"], 44: ["F U R U' R' F'"], 45: ["F R U R' U' F'"], 46: ["R' U' R' F R F' U R"], 47: ["F R' F' R U2 R U' R' U R U2 R'"], 48: ["F R U R' U' R U R' U' F'"], 49: ["r U' r2 U r2 U r2 U' r"], 50: ["r' U r2 U' r2 U' r2 U r'"], 51: ["F U R U' R' U R U' R' F'"], 52: ["R' F' U' F U' R U R' U R"], 53: ["r' U' R U' R' U R U' R' U2 r"], 54: ["r U R' U R U' R' U R U2 r'"], 55: ["R U2 R2 U' R U' R' U2 F R F'"], 56: ["r U r' U R U' R' U R U' R' r U' r'"], 57: ["R U R' U' M' U R U' r'"]
};
const pllData = { Ua: ["R U R' U R' U' R2 U' R' U R' U R", "M2 U M U2 M' U M2"], Ub: ["R' U R' U' R' U' R' U R U R2", "M2 U' M U2 M' U' M2"], H: ["M2 U' M2 U2 M2 U' M2"], Z: ["M' U' M2 U' M2 U' M' U2 M2", "M' U M2 U M2 U M' U2 M2"], Aa: ["x R' U R' D2 R U' R' D2 R2 x'"], Ab: ["x R2 D2 R U R' D2 R U' R x'"], E: ["x' R U' R' D R U R' D' R U R' D R U' R' D' x"], T: ["R U R' U' R' F R2 U' R' U' R U R' F'"], F: ["R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"], Jb: ["R U R' F' R U R' U' R' F R2 U' R'"], Ja: ["x R2 F R F' R U2 r' U r U2 x'"], Ra: ["R U' R' U' R U R D R' U' R D' R' U2 R'"], Rb: ["R' U2 R U2 R' F R U R' U' R' F' R2"], Y: ["F R U' R' U' R U R' F' R U R' U' R' F R F'"], Na: ["R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"], Nb: ["R' U R U' R' F' U' F R U R' U' R U' f R f'"], V: ["R' U R' U' R D' R' D R' U D' R2 U' R2 D R2"], Ga: ["R2 U R' U R' U' R U' R2 D U' R' U R D'"], Gb: ["D R' U' R U D' R2 U R' U R U' R U' R2"], Gc: ["D R2 U' R U' R U R' U R2 D' U R U' R'"], Gd: ["R U R' U' D R2 U' R U' R' U R' U R2 D'"] };
function makeCase(family, id, goal, algorithms, group) { const setup = inverse(physicalNotation(algorithms[0])); const state = applyAlg(solved(), setup); const valid = [algorithms[0]]; for (const alg of algorithms.slice(1)) {
    let match;
    outer: for (const y of ['', 'y', 'y2', "y'"])
        for (const u of ['', 'U', 'U2', "U'"])
            for (const v of ['', 'U', 'U2', "U'"]) {
                const candidate = [u, y, alg, v].filter(Boolean).join(' ');
                if (goalReached(applyAlg(state, physicalNotation(candidate)), goal)) {
                    match = candidate;
                    break outer;
                }
            }
    if (match && !valid.includes(match))
        valid.push(match);
} return { id, name: family === 'PLL' ? id.replace('pll-', '') + ' Perm' : id.toUpperCase().replace('-', ' '), family, goal, group, algorithms: valid, setup, state }; }
export function catalog() { const primary = f2lCases().map(c => ({ ...c, slot: 'FR' })); const f = [...primary, ...["y'", 'y2', 'y'].flatMap((rotation, i) => primary.map(c => { const regripped = c.algorithms.map(a => rotation + ' ' + a), setup = inverse(physicalNotation(regripped[0])), state = applyAlg(solved(), setup); const direct = regripped.map(a => compact(physicalNotation(a)).map(displayTurn).join(' ')); const algorithms = [...new Set([...direct, ...regripped])]; return { ...c, id: c.id + '-' + F2L_SLOTS[i + 1].toLowerCase(), slot: F2L_SLOTS[i + 1], algorithms, setup, state }; }))]; const o = Object.entries(ollData).map(([id, a]) => makeCase('OLL', 'oll-' + id, 'orientation', a, 'Orientation')); const p = Object.entries(pllData).map(([id, a]) => makeCase('PLL', 'pll-' + id, 'permutation', a, 'Permutation')); const edgeAlgs = ["F R U R' U' F'", "F U R U' R' F'", "F R U R' U' F' f R U R' U' f'"]; const twoO = [...edgeAlgs.map((a, i) => ({ ...makeCase('2-look OLL', '2oll-edge-' + (i + 1), 'edges', [a], 'Croix jaune'), name: ['Ligne', 'Angle', 'Point'][i] })), ...o.filter(c => Number(c.id.split('-')[1]) >= 21 && Number(c.id.split('-')[1]) <= 27).map(c => ({ ...c, id: '2' + c.id, name: c.name, family: '2-look OLL', group: 'Coins jaunes' }))]; const twoP = [...p.filter(c => ['pll-T', 'pll-Y'].includes(c.id)).map(c => ({ ...c, id: '2' + c.id, name: c.id === 'pll-T' ? 'Coins adjacents' : 'Coins diagonaux', family: '2-look PLL', goal: 'corners', group: 'Coins' })), ...p.filter(c => ['pll-Ua', 'pll-Ub', 'pll-H', 'pll-Z'].includes(c.id)).map(c => ({ ...c, id: '2' + c.id, family: '2-look PLL', group: 'Arêtes' }))]; return [...f, ...o, ...p, ...twoO, ...twoP]; }
export function validAlternative(c, alg) { try {
    return !!alg.trim() && caseGoalReached(applyAlg(c.state, physicalNotation(alg)), c);
}
catch {
    return false;
} }
/** Published reference probabilities, not measured frequencies. Do not extrapolate to F2L or a user's solving method. */
export function caseProbability(c) {
    const source = 'https://cubedojang.com/learn/case-frequency/';
    if (c.family === 'OLL') {
        const n = Number(c.id.split('-')[1]);
        return { numerator: 1, denominator: n === 20 ? 216 : [1, 21, 55, 56, 57].includes(n) ? 108 : 54, source };
    }
    if (c.family === 'PLL') {
        const n = c.id.slice(4);
        return { numerator: 1, denominator: ['H', 'Na', 'Nb'].includes(n) ? 72 : ['E', 'Z'].includes(n) ? 36 : 18, source };
    }
    if (c.family === '2-look OLL') {
        const source = 'https://www.cuberpal.com/blog/two-look-oll';
        const n = c.id.match(/^2oll-edge-([123])$/);
        if (n)
            return { numerator: [2, 4, 1][Number(n[1]) - 1], denominator: 8, source };
        return { numerator: c.id === '2oll-21' ? 2 : 4, denominator: 27, source };
    }
    if (c.family === '2-look PLL') {
        const source = 'https://easyrubic.com/en/blog/2-look-pll-algorithms';
        const values = { '2pll-T': [2, 3], '2pll-Y': [1, 6], '2pll-Ua': [1, 3], '2pll-Ub': [1, 3], '2pll-Z': [1, 6], '2pll-H': [1, 12] };
        const p = values[c.id];
        if (p)
            return { numerator: p[0], denominator: p[1], source };
    }
    return null;
}
export function probabilityLabel(c) { const p = caseProbability(c); return p ? (100 * p.numerator / p.denominator).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' % (th.)' : 'Fréquence non documentée'; }
//# sourceMappingURL=cfop.js.map