export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
export const COLORS = { U: '#ffffff', D: '#ffd83d', F: '#00c85f', B: '#2e6bff', R: '#ff4d4f', L: '#ff8a2a' };
const normals = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
// Face coordinates are defined as seen from outside the puzzle.
export function position(face, row, col) {
    const a = col - 1, b = 1 - row;
    switch (face) {
        case 'U': return [a, 1, -b];
        case 'D': return [a, -1, b];
        case 'F': return [a, b, 1];
        case 'B': return [-a, b, -1];
        case 'R': return [1, b, -a];
        case 'L': return [-1, b, a];
    }
}
export function solved() { return FACES.flatMap(color => Array.from({ length: 9 }, (_, i) => ({ color, p: position(color, Math.floor(i / 3), i % 3), n: normals[color] }))); }
const same = (a, b) => a.every((v, i) => v === b[i]);
export function faceColor(state, face, row, col) {
    const s = state.find(s => same(s.p, position(face, row, col)) && same(s.n, normals[face]));
    if (!s)
        throw Error('Missing sticker');
    return s.color;
}
export function signature(state) { return FACES.map(f => Array.from({ length: 9 }, (_, i) => faceColor(state, f, Math.floor(i / 3), i % 3)).join('')).join(''); }
export function isSolved(state) { return FACES.every(f => { const c = faceColor(state, f, 1, 1); return Array.from({ length: 9 }, (_, i) => faceColor(state, f, Math.floor(i / 3), i % 3) === c).every(Boolean); }); }
const spec = { U: [1, [1], -1], D: [1, [-1], 1], R: [0, [1], -1], L: [0, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1], M: [0, [0], 1], E: [1, [0], 1], S: [2, [0], -1], x: [0, [-1, 0, 1], -1], y: [1, [-1, 0, 1], -1], z: [2, [-1, 0, 1], -1], Rw: [0, [0, 1], -1], Lw: [0, [-1, 0], 1], Uw: [1, [0, 1], -1], Dw: [1, [-1, 0], 1], Fw: [2, [0, 1], -1], Bw: [2, [-1, 0], 1] };
export function normalizeMove(raw) { const m = /^([URFDLB]w?|[urfdlbMESxyz])(2'?|'?)$/.exec(raw.replace(/’/g, "'")); if (!m)
    throw Error(`Invalid move: ${raw}`); let face = m[1]; if (/^[urfdlb]$/.test(face))
    face = face.toUpperCase() + 'w'; return face + (m[2] === "2'" ? '2' : m[2]); }
export function parseAlg(text) { return text.trim() ? text.trim().split(/\s+/).map(normalizeMove) : []; }
export function invertMove(raw) { const m = normalizeMove(raw); return m.endsWith('2') ? m : m.endsWith("'") ? m.slice(0, -1) : m + "'"; }
export function inverse(moves) { return [...moves].reverse().map(invertMove); }
function rotate(v, axis, dir) { const [x, y, z] = v; switch (axis) {
    case 0: return [x, -dir * z, dir * y];
    case 1: return [dir * z, y, -dir * x];
    default: return [-dir * y, dir * x, z];
} }
export function moveSpec(raw) { const m = normalizeMove(raw); const base = m.replace(/[2']$/, ''); const [axis, layers, dir] = spec[base]; return { axis, layers, dir: dir * (m.endsWith("'") ? -1 : 1), turns: m.endsWith('2') ? 2 : 1 }; }
export function applyMove(state, raw) { const { axis, layers, dir, turns } = moveSpec(raw); return state.map(s => { if (!layers.includes(s.p[axis]))
    return s; let { p, n } = s; for (let i = 0; i < turns; i++) {
    p = rotate(p, axis, dir);
    n = rotate(n, axis, dir);
} return { ...s, p, n }; }); }
export function applyAlg(state, moves) { return moves.reduce(applyMove, state); }
export function randomTurns(count = 25) { const result = []; let lastAxis = -1; for (let i = 0; i < count; i++) {
    const candidates = FACES.filter(f => moveSpec(f).axis !== lastAxis);
    const f = candidates[Math.floor(Math.random() * candidates.length)];
    lastAxis = moveSpec(f).axis;
    result.push(f + ['', "'", '2'][Math.floor(Math.random() * 3)]);
} return result; }
//# sourceMappingURL=cube.js.map