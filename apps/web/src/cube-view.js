import { FACES, COLORS, faceColor, moveSpec, position, signature, applyMove, isSolved } from '../../../packages/core/src/cube.js';
const transforms = { F: 'translateZ(var(--half))', B: 'rotateY(180deg) translateZ(var(--half))', R: 'rotateY(90deg) translateZ(var(--half))', L: 'rotateY(-90deg) translateZ(var(--half))', U: 'rotateX(90deg) translateZ(var(--half))', D: 'rotateX(-90deg) translateZ(var(--half))' };
export function quaternionMatrix(q) { const norm = Math.hypot(...q); if (!norm || !Number.isFinite(norm))
    return 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)'; const [x, y, z, w] = q.map(v => v / norm); return `matrix3d(${1 - 2 * (y * y + z * z)},${2 * (x * y + z * w)},${2 * (x * z - y * w)},0,${2 * (x * y - z * w)},${1 - 2 * (x * x + z * z)},${2 * (y * z + x * w)},0,${2 * (x * z + y * w)},${2 * (y * z - x * w)},${1 - 2 * (x * x + y * y)},0,0,0,0,1)`; }
// Shortest-path interpolation avoids a flip when q and -q represent the same pose.
export function slerp(a, b, t) { let dot = a.reduce((n, x, i) => n + x * b[i], 0); const end = b.map(x => dot < 0 ? -x : x); dot = Math.min(1, Math.abs(dot)); const angle = Math.acos(dot); const u = angle < .001 ? 1 - t : Math.sin((1 - t) * angle) / Math.sin(angle), v = angle < .001 ? t : Math.sin(t * angle) / Math.sin(angle); const out = a.map((x, i) => u * x + v * end[i]); const norm = Math.hypot(...out); return out.map(x => x / norm); }
export class CubeView {
    root;
    object = document.createElement('div');
    net = document.createElement('div');
    stickers = new Map();
    flat = new Map();
    rx;
    ry;
    baseRx;
    baseRy;
    gyro = null;
    turnFrame = 0;
    turnGeneration = 0;
    queuedTurn = null;
    poseFrame = 0;
    shownPose = null;
    lastState = null;
    lastKey = '';
    temporary = null;
    model = null;
    constructor(root, options = {}) {
        this.root = root;
        this.baseRx = options.baseRx ?? -25;
        this.baseRy = options.baseRy ?? -33;
        this.rx = this.baseRx;
        this.ry = this.baseRy;
        root.classList.add('cube-viewport');
        const scene = document.createElement('div');
        scene.className = 'cube-scene';
        this.object.className = 'cube-object';
        scene.append(this.object);
        this.net.className = 'cube-net';
        root.append(scene, this.net);
        for (const face of FACES) {
            const plane = document.createElement('div');
            plane.className = 'cube-face';
            plane.style.transform = transforms[face];
            const flat = document.createElement('div');
            flat.className = 'net-face';
            flat.dataset.face = face;
            for (let i = 0; i < 9; i++) {
                const el = document.createElement('span');
                el.className = 'sticker';
                el.dataset.piece = String(i);
                plane.append(el);
                this.stickers.set(face + i, el);
                const f = document.createElement('span');
                f.className = 'sticker';
                flat.append(f);
                this.flat.set(face + i, f);
            }
            this.object.append(plane);
            this.net.append(flat);
        }
        let drag = null;
        scene.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button !== 0 || drag)
            return; e.preventDefault(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try {
            scene.setPointerCapture(e.pointerId);
        }
        catch { } this.gyro = null; this.shownPose = null; cancelAnimationFrame(this.poseFrame); this.poseFrame = 0; });
        scene.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId)
            return; if (e.pointerType === 'mouse' && !(e.buttons & 1)) {
            drag = null;
            return;
        } this.ry += (e.clientX - drag.x) * .65; this.rx -= (e.clientY - drag.y) * .65; drag.x = e.clientX; drag.y = e.clientY; this.orient(); });
        const stop = (e) => { if (drag?.id === e.pointerId)
            drag = null; };
        scene.addEventListener('pointerup', stop);
        scene.addEventListener('pointercancel', stop);
        scene.addEventListener('lostpointercapture', stop);
        this.orient();
        this.setView('3d');
    }
    render(state) { const key = signature(state); if (key === this.lastKey)
        return; this.finishTurn(); this.lastKey = key; this.lastState = state; this.paint(state); }
    paint(state) { for (const f of FACES)
        for (let i = 0; i < 9; i++) {
            const color = COLORS[faceColor(state, f, Math.floor(i / 3), i % 3)];
            const key = f + i;
            this.stickers.get(key).style.backgroundColor = color;
            this.flat.get(key).style.backgroundColor = color;
        } this.root.dataset.solved = String(isSolved(state)); }
    setView(mode) { if (mode === '2d')
        this.finishTurn(); this.root.dataset.view = mode; const scene = this.object.parentElement; scene.hidden = mode === '2d'; this.net.hidden = mode === '3d'; scene.setAttribute('aria-hidden', String(mode === '2d')); this.net.setAttribute('aria-hidden', String(mode === '3d')); }
    setQuaternion(q, immediate = false) { this.gyro = q; if (immediate || !this.shownPose || !this.root.getClientRects().length || typeof requestAnimationFrame !== 'function' || document.documentElement?.dataset.cubeMotion === 'off') {
        cancelAnimationFrame(this.poseFrame);
        this.poseFrame = 0;
        this.shownPose = q;
        this.orient();
        return;
    } if (this.poseFrame)
        return; let last = performance.now(); const tick = (now) => { this.poseFrame = 0; if (!this.gyro || !this.shownPose)
        return; if (document.documentElement?.dataset.cubeMotion === 'off' || !this.root.isConnected) {
        this.shownPose = this.gyro;
        this.orient();
        return;
    } const t = 1 - Math.exp(-Math.max(1, now - last) / 30); last = now; this.shownPose = slerp(this.shownPose, this.gyro, t); const dot = Math.abs(this.shownPose.reduce((sum, x, i) => sum + x * this.gyro[i], 0)); if (dot > .999999) {
        this.shownPose = this.gyro;
        this.orient();
        return;
    } this.orient(); this.poseFrame = requestAnimationFrame(tick); }; this.poseFrame = requestAnimationFrame(tick); }
    resetOrientation() { if (this.poseFrame)
        cancelAnimationFrame(this.poseFrame); this.poseFrame = 0; this.gyro = null; this.shownPose = null; this.rx = this.baseRx; this.ry = this.baseRy; this.orient(); }
    orient() { this.object.style.transform = this.shownPose ? quaternionMatrix(this.shownPose) : `rotateX(${this.rx}deg) rotateY(${this.ry}deg)`; }
    finishTurn() { this.turnGeneration++; if (this.turnFrame)
        cancelAnimationFrame(this.turnFrame); this.turnFrame = 0; this.queuedTurn = null; if (this.temporary) {
        this.temporary.remove();
        this.temporary = null;
        for (const face of Array.from(this.object.children))
            face.style.visibility = '';
    } }
    // Device state and timing never wait for the renderer. The animation buffer holds at most one extra turn.
    turn(move, state) {
        const previous = this.lastState;
        const key = signature(state);
        if (!previous || signature(applyMove(previous, move)) !== key || this.root.dataset.view === '2d' || !this.root.isConnected || !this.root.getClientRects().length || document.documentElement?.dataset.cubeMotion === 'off' || typeof requestAnimationFrame !== 'function') {
            this.render(state);
            return;
        }
        this.lastState = state;
        this.lastKey = key;
        this.paint(state);
        if (this.turnFrame && !this.queuedTurn) {
            this.queuedTurn = { move, previous };
            return;
        }
        // If BLE sends a burst, jump to the last verified pre-turn state rather than growing a backlog.
        this.finishTurn();
        this.beginTurn(move, previous);
    }
    beginTurn(move, previous) {
        const { axis, layers, dir, turns } = moveSpec(move);
        if (!this.model) {
            const temp = document.createElement('div');
            temp.className = 'turn-model';
            const stationary = document.createElement('div'), moving = document.createElement('div');
            stationary.className = moving.className = 'turn-group';
            temp.append(stationary, moving);
            const cubies = [];
            const mini = { F: 'translateZ(var(--cubie-half))', B: 'rotateY(180deg) translateZ(var(--cubie-half))', R: 'rotateY(90deg) translateZ(var(--cubie-half))', L: 'rotateY(-90deg) translateZ(var(--cubie-half))', U: 'rotateX(90deg) translateZ(var(--cubie-half))', D: 'rotateX(-90deg) translateZ(var(--cubie-half))' };
            const outer = { U: (_x, y) => y === 1, D: (_x, y) => y === -1, R: x => x === 1, L: x => x === -1, F: (_x, _y, z) => z === 1, B: (_x, _y, z) => z === -1 };
            for (let x = -1; x <= 1; x++)
                for (let y = -1; y <= 1; y++)
                    for (let z = -1; z <= 1; z++) {
                        if (!x && !y && !z)
                            continue;
                        const cubie = document.createElement('div');
                        cubie.className = 'turn-cubie';
                        cubie.style.transform = `translate3d(calc(var(--cubie-step)*${x}),calc(var(--cubie-step)*${-y}),calc(var(--cubie-step)*${z}))`;
                        const stickers = new Map();
                        for (const f of FACES) {
                            const face = document.createElement('div');
                            face.className = 'turn-cubie-face';
                            face.style.transform = mini[f];
                            if (outer[f](x, y, z)) {
                                const sticker = document.createElement('span');
                                sticker.className = 'sticker';
                                for (let i = 0; i < 9; i++) {
                                    const p = position(f, Math.floor(i / 3), i % 3);
                                    if (p[0] === x && p[1] === y && p[2] === z) {
                                        sticker.dataset.piece = String(i);
                                        break;
                                    }
                                }
                                stickers.set(f, sticker);
                                face.append(sticker);
                            }
                            cubie.append(face);
                        }
                        cubies.push({ position: [x, y, z], element: cubie, stickers });
                    }
            this.model = { root: temp, stationary, moving, cubies };
        }
        const { root: temp, stationary, moving, cubies } = this.model;
        this.temporary = temp;
        const colored = new Map();
        for (const f of FACES)
            for (let i = 0; i < 9; i++)
                colored.set(position(f, Math.floor(i / 3), i % 3).join(',') + ':' + f, COLORS[faceColor(previous, f, Math.floor(i / 3), i % 3)]);
        for (const c of cubies) {
            for (const [f, sticker] of c.stickers)
                sticker.style.backgroundColor = colored.get(c.position.join(',') + ':' + f);
            (layers.includes(c.position[axis]) ? moving : stationary).append(c.element);
        }
        moving.style.transform = 'none';
        for (const face of Array.from(this.object.children))
            face.style.visibility = 'hidden';
        this.object.append(temp);
        // Core uses y-up coordinates; CSS uses y-down. Reflections invert X/Z rotation signs.
        const angle = dir * turns * 90 * (axis === 1 ? 1 : -1), fn = ['rotateX', 'rotateY', 'rotateZ'][axis];
        const duration = turns === 2 ? 115 : 80;
        const generation = ++this.turnGeneration;
        let start = null;
        moving.style.transform = `${fn}(0deg)`;
        const frame = (now) => {
            if (generation !== this.turnGeneration)
                return;
            if (document.documentElement?.dataset.cubeMotion === 'off' || !this.root.isConnected) {
                this.finishTurn();
                return;
            }
            if (start === null)
                start = now;
            const progress = Math.min(1, (now - start) / duration);
            const eased = progress * progress * (3 - 2 * progress);
            moving.style.transform = `${fn}(${angle * eased}deg)`;
            if (progress < 1) {
                this.turnFrame = requestAnimationFrame(frame);
                return;
            }
            const next = this.queuedTurn;
            this.finishTurn();
            if (next && this.root.isConnected && this.root.getClientRects().length && this.root.dataset.view === '3d' && document.documentElement?.dataset.cubeMotion !== 'off')
                this.beginTurn(next.move, next.previous);
        };
        this.turnFrame = requestAnimationFrame(frame);
    }
}
//# sourceMappingURL=cube-view.js.map