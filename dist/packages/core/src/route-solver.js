import { applyAlg, signature, solved, FACES } from './cube.js';
const corners = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
const edges = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
const identity = signature(solved());
const ids = (n) => Array.from({ length: n }, (_, i) => i);
function extract(key) {
    if (key.length !== 54 || [4, 13, 22, 31, 40, 49].some(i => key[i] !== identity[i]))
        throw Error('Centres du cube incompatibles');
    const read = (pieces) => { const perm = [], ori = []; for (const pos of pieces) {
        const colors = pos.map(i => key[i]);
        let found = false;
        for (let i = 0; i < pieces.length; i++)
            for (let o = 0; o < pos.length; o++) {
                if (pieces[i].every((p, j) => identity[p] === colors[(j + o) % pos.length])) {
                    perm.push(i);
                    ori.push(o);
                    found = true;
                }
            }
        if (!found || perm.length !== ori.length)
            throw Error('Pièce invalide');
    } if (new Set(perm).size !== pieces.length || perm.length !== pieces.length || ori.reduce((a, b) => a + b, 0) % pieces[0].length)
        throw Error('État du cube invalide'); return [perm, ori]; };
    const [cp, co] = read(corners), [ep, eo] = read(edges);
    const parity = (a) => a.reduce((s, v, i) => s + a.slice(i + 1).filter(w => w < v).length, 0) % 2;
    if (parity(cp) !== parity(ep))
        throw Error('Parité invalide');
    return { cp, co, ep, eo };
}
function multiply(a, b) { return { cp: b.cp.map(i => a.cp[i]), co: b.cp.map((i, j) => (a.co[i] + b.co[j]) % 3), ep: b.ep.map(i => a.ep[i]), eo: b.ep.map((i, j) => (a.eo[i] + b.eo[j]) % 2) }; }
function inv(a) { const cp = ids(8).map(i => a.cp.indexOf(i)), ep = ids(12).map(i => a.ep.indexOf(i)); return { cp, ep, co: cp.map(i => (3 - a.co[i]) % 3), eo: ep.map(i => a.eo[i]) }; }
const names = FACES.flatMap(f => [f, f + '2', f + "'"]);
const all = ids(18), p2 = all.filter(i => i < 3 || i >= 9 && i < 12 || i % 3 === 1);
const effects = names.map(m => extract(signature(applyAlg(solved(), [m]))));
function rank(a) { let r = 0; for (let i = 0; i < a.length; i++) {
    let less = 0;
    for (let j = i + 1; j < a.length; j++)
        if (a[j] < a[i])
            less++;
    r = r * (a.length - i) + less;
} return r; }
function unrank(r, n) { const digits = new Array(n); for (let i = n - 1; i >= 0; i--) {
    digits[i] = r % (n - i);
    r = Math.floor(r / (n - i));
} const a = ids(n); return digits.map(d => a.splice(d, 1)[0]); }
function oriRank(a, base) { let r = 0; for (let i = 0; i < a.length - 1; i++)
    r = r * base + a[i]; return r; }
function oriUnrank(r, n, base) { const a = new Array(n).fill(0); let sum = 0; for (let i = n - 2; i >= 0; i--) {
    a[i] = r % base;
    sum += a[i];
    r = Math.floor(r / base);
} a[n - 1] = (base - sum % base) % base; return a; }
const masks = ids(4096).filter(m => m.toString(2).replaceAll('0', '').length === 4);
const maskRanks = new Int16Array(4096).fill(-1);
masks.forEach((m, i) => maskRanks[m] = i);
const sliceGoal = maskRanks[0xf00];
const slice = (a) => maskRanks[a.reduce((m, v, i) => v >= 8 ? m | (1 << i) : m, 0)];
function table(n, moves, fn) { const t = new Uint16Array(n * moves.length); for (let i = 0; i < n; i++)
    for (let j = 0; j < moves.length; j++)
        t[i * moves.length + j] = fn(i, effects[moves[j]]); return t; }
function prune(a, b, na, nb, k, ga = 0, gb = 0) { const d = new Uint8Array(na * nb).fill(255), q = new Int32Array(d.length); let head = 0, tail = 1; const start = ga * nb + gb; d[start] = 0; q[0] = start; while (head < tail) {
    const node = q[head++], x = Math.floor(node / nb), y = node % nb, v = d[node] + 1;
    for (let j = 0; j < k; j++) {
        const next = a[x * k + j] * nb + b[y * k + j];
        if (d[next] === 255) {
            d[next] = v;
            q[tail++] = next;
        }
    }
} return d; }
function init() { const twist = table(2187, all, (i, m) => { const o = oriUnrank(i, 8, 3); return oriRank(m.cp.map((p, j) => (o[p] + m.co[j]) % 3), 3); }); const flip = table(2048, all, (i, m) => { const o = oriUnrank(i, 12, 2); return oriRank(m.ep.map((p, j) => (o[p] + m.eo[j]) % 2), 2); }); const sl = table(495, all, (i, m) => maskRanks[m.ep.reduce((r, p, j) => masks[i] & (1 << p) ? r | (1 << j) : r, 0)]); const cp = table(40320, p2, (i, m) => { const a = unrank(i, 8); return rank(m.cp.map(p => a[p])); }); const ep = table(40320, p2, (i, m) => { const a = unrank(i, 8); return rank(m.ep.slice(0, 8).map(p => a[p])); }); const sp = table(24, p2, (i, m) => { const a = unrank(i, 4); return rank(m.ep.slice(8).map(p => a[p - 8])); }); return { twist, flip, sl, cp, ep, sp, ts: prune(twist, sl, 2187, 495, 18, 0, sliceGoal), fs: prune(flip, sl, 2048, 495, 18, 0, sliceGoal), cs: prune(cp, sp, 40320, 24, p2.length), es: prune(ep, sp, 40320, 24, p2.length) }; }
let tables;
const allowed = (face, last) => face !== last && !(last >= 0 && face % 3 === last % 3 && face < last);
/** Solve a relative state, not necessarily through the solved cube. */
export function routeBetweenKeys(current, target) {
    if (current === target)
        return [];
    const relative = multiply(inv(extract(target)), extract(current));
    const t = tables ??= init();
    const deadline = Date.now() + 15000;
    let nodes = 0;
    const guard = () => { if ((++nodes & 65535) === 0 && Date.now() > deadline)
        throw Error('Calcul trop long : réessayer'); };
    const path = [], suffix = [];
    const k = p2.length;
    const second = (c, e, s, d, last) => { guard(); if (Math.max(t.cs[c * 24 + s], t.es[e * 24 + s]) > d)
        return false; if (!d)
        return c === 0 && e === 0 && s === 0; for (let j = 0; j < k; j++) {
        const m = p2[j], f = Math.floor(m / 3);
        if (!allowed(f, last))
            continue;
        suffix.push(m);
        if (second(t.cp[c * k + j], t.ep[e * k + j], t.sp[s * k + j], d - 1, f))
            return true;
        suffix.pop();
    } return false; };
    const first = (a, b, s, d, last) => { guard(); if (Math.max(t.ts[a * 495 + s], t.fs[b * 495 + s]) > d)
        return false; if (!d) {
        if (a || b || s !== sliceGoal)
            return false;
        let state = relative;
        for (const m of path)
            state = multiply(state, effects[m]);
        const c = rank(state.cp), e = rank(state.ep.slice(0, 8)), p = rank(state.ep.slice(8).map(x => x - 8));
        for (let depth = Math.max(t.cs[c * 24 + p], t.es[e * 24 + p]); depth <= 18; depth++) {
            suffix.length = 0;
            if (second(c, e, p, depth, -1))
                return true;
        }
        return false;
    } for (const m of all) {
        const f = Math.floor(m / 3);
        if (!allowed(f, last))
            continue;
        path.push(m);
        if (first(t.twist[a * 18 + m], t.flip[b * 18 + m], t.sl[s * 18 + m], d - 1, f))
            return true;
        path.pop();
    } return false; };
    const a = oriRank(relative.co, 3), b = oriRank(relative.eo, 2), s = slice(relative.ep);
    for (let d = Math.max(t.ts[a * 495 + s], t.fs[b * 495 + s]); d <= 12; d++) {
        path.length = 0;
        if (first(a, b, s, d, -1))
            return [...path, ...suffix].map(m => names[m]);
    }
    throw Error('Aucun trajet trouvé');
}
export function routeBetween(current, target) { const path = routeBetweenKeys(signature(current), signature(target)); if (signature(applyAlg(current, path)) !== signature(target))
    throw Error('Trajet non vérifié'); return path; }
//# sourceMappingURL=route-solver.js.map