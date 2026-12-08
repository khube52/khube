import { applyMove, COLORS, faceColor, position } from '../../../packages/core/src/cube.js';
import { slotLabels } from '../../../packages/core/src/cfop.js';
export const familyLabel = { F2L: 'F2L', OLL: '1 LOOK OLL', PLL: '1 LOOK PLL', '2-look OLL': '2 LOOK OLL', '2-look PLL': '2 LOOK PLL' };
const esc = (x) => x.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t];
const pointText = (p) => p.map(n => Number(n.toFixed(2))).join(',');
// A single front-right view, with auxiliary tabs only for hidden target stickers.
export function f2lDiagram(state, slot = 'FR') {
    const rotation = { FR: '', FL: "y'", BL: 'y2', BR: 'y' }[slot];
    const native = applyMove(state, 'z2');
    const s = rotation ? applyMove(native, rotation) : native;
    const pair = { FR: 'FL', FL: 'FR', BL: 'BR', BR: 'BL' }[slot];
    const targets = new Set();
    for (const t of s) {
        const piece = s.filter(a => a.p.every((v, i) => v === t.p[i]));
        if ([pair, pair + 'U'].includes(piece.map(a => a.color).sort().join('')))
            targets.add(t.p.join(','));
    }
    const o = [22, 53], u = [21, 9], v = [21, -9], d = [0, 24], rear = add(o, v, 3), right = add(o, u, 3), toward = [-21, 9];
    let out = '';
    const poly = (a, b, c, e, fill, attr = '') => `<polygon points="${[a, b, c, e].map(pointText).join(' ')}" fill="${fill}" stroke="#171b1d" stroke-width="1.5" stroke-linejoin="round" ${attr}/>`;
    for (const [f, base, h, k] of [['U', rear, u, toward], ['F', o, u, d], ['R', right, v, d]]) {
        out += poly(base, add(base, h, 3), add(add(base, h, 3), k, 3), add(base, k, 3), '#171b1d');
        for (let r = 0; r < 3; r++)
            for (let c = 0; c < 3; c++) {
                const p = position(f, r, c), target = targets.has(p.join(',')), color = faceColor(s, f, r, c);
                const a = add(add(base, h, c + .055), k, r + .055), b = add(a, h, .89), e = add(a, k, .89);
                const relevant = target || r === 1 && c === 1 || f !== 'U' && r > 0 && color === faceColor(s, f, 1, 1);
                out += poly(a, b, add(b, k, .89), e, relevant ? COLORS[color] : '#788085', `data-face="${f}" data-row="${r}" data-col="${c}" data-color="${color}" data-target="${target}"`);
            }
    }
    // Top-layer back and left stickers are shown just outside the corresponding top edge.
    for (const [f, base, h, offset] of [['B', rear, u, [0, -11]], ['L', o, v, [-11, -5]]]) {
        for (let c = 0; c < 3; c++) {
            const col = 2 - c, p = position(f, 0, col);
            if (!targets.has(p.join(',')))
                continue;
            const a = add(add(base, h, c + .075), offset), b = add(a, h, .85), e = add(a, [0, 8]);
            const color = faceColor(s, f, 0, col);
            out += poly(a, b, add(b, [0, 8]), e, COLORS[color], `data-hidden-face="${f}" data-row="0" data-col="${col}" data-color="${color}" data-target="true"`);
        }
    }
    // If the corner is already in its slot, expose its underside sticker beneath the front-right corner.
    for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) {
            if (!targets.has(position('D', r, c).join(',')))
                continue;
            const color = faceColor(s, 'D', r, c), a = add(add(add(o, d, 3), u, c + .08), [0, 5]), b = add(a, u, .84), e = add(a, [0, 8]);
            out += poly(a, b, add(b, [0, 8]), e, COLORS[color], `data-hidden-face="D" data-row="${r}" data-col="${c}" data-color="${color}" data-target="true"`);
        }
    return out;
}
// All diagrams are generated from the same sticker model used to validate execution.
export function caseDiagram(c, state = c.state) {
    if (c.family === 'F2L')
        return `<svg viewBox="0 0 170 174" class="f2l-diagram" role="img" aria-label="${esc(c.name)} : paire ${slotLabels[c.slot ?? 'FR']} en perspective"><desc>Jaune dessus, vue orientée vers le slot ${slotLabels[c.slot ?? 'FR']}. Les stickers cachés de la paire sont projetés en bordure.</desc>${f2lDiagram(state, c.slot)}</svg>`;
    const s = applyMove(state, 'z2');
    let out = '';
    const rect = (x, y, color, w = 14, h = 14) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.7" fill="${color}" stroke="#262a2b" stroke-width="1.1"/>`;
    const color = (f, r, k) => { const a = faceColor(s, f, r, k); return c.family.includes('OLL') ? a === 'D' ? COLORS.D : '#646b70' : COLORS[a]; };
    for (let r = 0; r < 3; r++)
        for (let k = 0; k < 3; k++)
            out += rect(24 + k * 15, 24 + r * 15, color('U', r, k));
    for (let k = 0; k < 3; k++) {
        out += rect(24 + k * 15, 14, color('B', 0, 2 - k), 14, 8);
        out += rect(24 + k * 15, 70, color('F', 0, k), 14, 8);
        out += rect(14, 24 + k * 15, color('L', 0, k), 8, 14);
        out += rect(70, 24 + k * 15, color('R', 0, 2 - k), 8, 14);
    }
    return `<svg viewBox="0 0 92 92" role="img" aria-label="${esc(c.name)}">${out}</svg>`;
}
//# sourceMappingURL=case-diagram.js.map