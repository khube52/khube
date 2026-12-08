import { CubeView } from './cube-view.js';
import { applyMove, parseAlg } from '../../../packages/core/src/cube.js';
/** An isolated player in the algorithm's yellow-up reference frame. */
export class AlgorithmPreview {
    dialog = document.createElement('dialog');
    view;
    frames = [];
    moves = [];
    index = 0;
    timer = 0;
    constructor(parent) {
        this.dialog.id = 'algorithm-preview';
        this.dialog.className = 'algorithm-preview';
        this.dialog.setAttribute('aria-labelledby', 'algorithm-preview-title');
        this.dialog.innerHTML = `<div class="preview-head"><h2 id="algorithm-preview-title">Démonstration 3D</h2><button class="icon-btn" id="preview-close" aria-label="Fermer la démonstration" autofocus>×</button></div><div id="preview-cube"></div><div id="preview-notation" aria-label="Séquence de mouvements"></div><input id="preview-seek" type="range" min="0" value="0" aria-label="Position dans l’algorithme"><div class="preview-controls"><button class="secondary" id="preview-prev" aria-label="Coup précédent">‹</button><button class="primary" id="preview-play">Lecture</button><button class="secondary" id="preview-next" aria-label="Coup suivant">›</button><button class="secondary" id="preview-reset" aria-label="Revenir au début">↺</button><label>Vitesse <select id="preview-speed"><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label></div><p id="preview-position" class="hint" aria-live="polite"></p>`;
        parent.append(this.dialog);
        this.view = new CubeView(this.el('preview-cube'), { baseRx: -28, baseRy: -32 });
        this.el('preview-close').onclick = () => this.close();
        this.el('preview-prev').onclick = () => { this.pause(); this.seek(this.index - 1); };
        this.el('preview-next').onclick = () => { this.pause(); this.seek(this.index + 1, true); };
        this.el('preview-reset').onclick = () => { this.pause(); this.seek(0); };
        this.el('preview-play').onclick = () => { if (this.timer)
            this.pause();
        else
            this.play(); };
        this.el('preview-seek').oninput = e => { this.pause(); this.seek(Number(e.target.value)); };
        this.el('preview-speed').onchange = () => { if (this.timer) {
            this.pause();
            this.play();
        } };
        this.dialog.addEventListener('close', () => this.pause());
        this.dialog.addEventListener('cancel', () => this.pause());
        this.dialog.addEventListener('click', e => { if (e.target === this.dialog) {
            const r = this.dialog.getBoundingClientRect();
            if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
                this.close();
        } });
    }
    el(id) { return this.dialog.querySelector('#' + id); }
    get open() { return this.dialog.open; }
    show(item, algorithm) { this.pause(); this.moves = parseAlg(algorithm); this.frames = [applyMove(item.state, 'z2')]; for (const m of this.moves)
        this.frames.push(applyMove(this.frames.at(-1), m)); this.el('algorithm-preview-title').textContent = item.name + ' · Démonstration 3D'; this.el('preview-seek').max = String(this.moves.length); this.el('preview-notation').replaceChildren(...this.moves.map(m => { const span = document.createElement('span'); span.textContent = m; return span; })); if (!this.dialog.open)
        this.dialog.showModal(); this.view.resetOrientation(); this.seek(0); this.play(); }
    close() { this.pause(); if (this.dialog.open)
        this.dialog.close(); }
    pause() { window.clearTimeout(this.timer); this.timer = 0; this.el('preview-play').textContent = 'Lecture'; }
    play() { if (!this.open || !this.moves.length)
        return; if (this.index === this.moves.length)
        this.seek(0); this.el('preview-play').textContent = 'Pause'; const step = () => { this.timer = 0; if (!this.open) {
        this.pause();
        return;
    } this.seek(this.index + 1, true); if (this.index < this.moves.length)
        this.timer = window.setTimeout(step, 440 / Number(this.el('preview-speed').value));
    else
        this.pause(); }; this.timer = window.setTimeout(step, 440 / Number(this.el('preview-speed').value)); }
    seek(index, animate = false) { const next = Math.max(0, Math.min(this.moves.length, index)); if (animate && next === this.index + 1)
        this.view.turn(this.moves[this.index], this.frames[next]);
    else
        this.view.render(this.frames[next]); this.index = next; this.el('preview-seek').value = String(next); this.el('preview-position').textContent = `${next} / ${this.moves.length} coups · jaune dessus au départ`; Array.from(this.el('preview-notation').children).forEach((span, i) => span.classList.toggle('current', i === next - 1)); this.el('preview-prev').disabled = next === 0; this.el('preview-next').disabled = next === this.moves.length; }
}
//# sourceMappingURL=algorithm-preview.js.map