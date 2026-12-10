import { AlgorithmPreview } from './algorithm-preview.js';
import { animatePanelToggle, interfaceMotion } from './panels.js';
import { renderGuide } from './guide-display.js';
import { updateClock } from './clock.js';
import { setupPlanner } from './route-planner.js';
import { applyAlg, applyMove, FACES, inverse, signature, solved } from '../../../packages/core/src/cube.js';
import { catalog, displayTurn, setupTurn, validAlternative, F2L_SLOTS, slotLabels } from '../../../packages/core/src/cfop.js';
import { chooseCase, TrainingRun, trainingStats } from '../../../packages/core/src/training.js';
import { formatTime, turnsPerSecond } from '../../../packages/core/src/timer.js';
import { CubeView } from './cube-view.js';
import { caseDiagram, familyLabel } from './case-diagram.js';
export { caseDiagram } from './case-diagram.js';
const esc = (x) => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const modeHelp = { guided: 'Algorithmes visibles pendant l’exercice (sauf AUF aléatoire).', memory: 'Algorithmes masqués dès que tu es prêt. Tu peux les révéler si nécessaire.', timed: 'Algorithmes masqués dès que tu es prêt, rappel possible. Même chronométrage qu’en mode Mémoire.' };
const families = ['F2L', 'OLL', 'PLL', '2-look OLL', '2-look PLL'];
// Published theoretical last-layer reference shares (no edge/corner control).
// https://cubedojang.com/learn/case-frequency/ ; https://cubedojo.app/algorithms/oll-2-look
export function referenceProbability(c) {
    const id = c.id;
    let n = 1, d, source = '';
    if (c.family === 'OLL') {
        d = id === 'oll-20' ? 216 : ['oll-1', 'oll-21', 'oll-55', 'oll-56', 'oll-57'].includes(id) ? 108 : 54;
        source = 'CubeDojang';
    }
    else if (c.family === 'PLL') {
        d = ['pll-H', 'pll-Na', 'pll-Nb'].includes(id) ? 72 : ['pll-Z', 'pll-E'].includes(id) ? 36 : 18;
        source = 'CubeDojang';
    }
    else if (c.family === '2-look OLL') {
        if (id.startsWith('2oll-edge-')) {
            d = { '2oll-edge-1': 4, '2oll-edge-2': 2, '2oll-edge-3': 8 }[id];
            source = 'CubeDojo';
        }
        else {
            d = 27;
            n = id === '2oll-21' ? 2 : 4;
            source = 'Speedsolving Wiki (OCLL)';
        }
    }
    return d ? { n, d, source, label: (100 * n / d).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' % · ' + n + '/' + d } : null;
}
const probabilityMarkup = (c) => { const p = referenceProbability(c); return p ? '<small class="case-probability" title="Probabilité théorique de référence, non mesurée · ' + p.source + '">' + p.label + '</small>' : ''; };
export class TrainingUI {
    root;
    hooks;
    planner = setupPlanner(() => this.active && this.run && this.source === 'gan' && this.hooks.state() ? { run: this.run.physical, state: this.hooks.state() } : null, () => { this.run?.markReady(performance.now()); this.render(); });
    slot = 'FR';
    autoNext = 0;
    cases = [];
    family = 'PLL';
    item = null;
    run = null;
    source = 'manual';
    pool = new Set();
    selectionMode = false;
    selectionPress = null;
    suppressSelectionClick = null;
    mode = 'guided';
    reveal = false;
    choice = 'repeat';
    auf = false;
    chosenAlg = '';
    active = false;
    view;
    preview;
    stateView = null;
    gyroFrame = false;
    lastLive = '';
    setupFrame = 'white';
    constructor(root, hooks) {
        this.root = root;
        this.hooks = hooks;
        root.innerHTML = `<div class="training-top"><div><h1 id="training-title">Entraînement</h1></div><div class="button-row"><button id="training-back" class="primary" hidden>← Retour au catalogue</button></div></div><div id="training-catalog"><div id="training-families" class="button-row" role="group" aria-label="Famille CFOP"></div><p class="hint training-selection-help">Ouvre un cas pour t’entraîner. Appui long sur mobile ou Maj + clic sur ordinateur pour sélectionner.</p><div class="training-selection-toolbar"><button id="training-selection-mode" type="button" class="secondary" aria-pressed="false">Mode sélection</button><span id="training-selection-count" role="status" aria-live="polite">0 cas sélectionné</span></div><p id="probability-reference" class="hint" hidden>Probabilités théoriques de référence, sans contrôle de la dernière couche. <a href="https://cubedojang.com/learn/case-frequency/" target="_blank" rel="noopener">OLL / PLL</a> · <a href="https://cubedojo.app/algorithms/oll-2-look" target="_blank" rel="noopener">2-look OLL</a> · <a href="https://www.speedsolving.com/wiki/index.php/Corner_orientation" target="_blank" rel="noopener">Coins</a>.</p><div id="training-slot-picker" hidden><label>Slot F2L <select id="training-slot">${F2L_SLOTS.map(slot => `<option value="${slot}">${slotLabels[slot]}</option>`).join('')}</select></label></div><div class="training-catalog-actions"><button id="training-random" class="primary" disabled>⤨ Entraîner un cas de la sélection (0)</button><div class="training-bulk" role="group" aria-label="Progression des cas sélectionnés"><label>Marquer la sélection comme <select id="training-bulk-status"><option value="mastered">Appris</option><option value="learning">En cours d’apprentissage</option><option value="new">Non appris</option></select></label><button id="training-bulk-apply" class="secondary" disabled>Appliquer (0)</button><button id="training-select-all" class="text-btn">Tout sélectionner</button><button id="training-clear-selection" class="text-btn">Tout désélectionner</button></div></div><div id="training-cards" class="training-cards"></div></div><div id="training-detail" hidden><div class="scramble-block training-setup"><div class="eyebrow">MÉLANGE</div><div class="scramble-line"><p id="training-scramble"></p><button id="training-new-scramble" class="icon-btn" type="button" title="Relancer la mise en position" aria-label="Relancer la mise en position"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 10a8 8 0 1 0-2 8M20 4v6h-6"/></svg></button></div></div><div class="training-layout timer-layout"><div class="training-main timer-center"><div class="stage"><div id="training-cube"></div><div class="view-switch training-view-controls"><button id="training-3d" aria-pressed="true">3D</button><button id="training-2d" aria-pressed="false">2D</button><button id="training-reset" class="text-btn" title="Cube connecté : blanc dessus, vert devant pour recentrer">↺</button></div></div><div class="clock-block"><div id="training-clock" class="clock training-clock">0.00</div><div id="training-status" class="timer-status" role="status" aria-live="polite"></div><div class="timer-actions training-actions"></div><p class="hint" id="training-hint"></p></div><div class="training-case-head training-case-corner" id="training-case-head" hidden><div id="training-case-image"></div><div class="training-case-meta"><strong id="training-case-name"></strong></div></div><div id="training-turns" class="button-row" hidden>${[...FACES, 'M'].flatMap(f => [f, f + "'", f + '2']).map(m => `<button class="secondary" data-training-turn="${m}">${m}</button>`).join('')}</div></div><aside class="training-rail"><section id="training-alg-widget" class="stat-widget training-algorithms training-widget"><div class="rail-head"><span>Algorithmes possibles</span><button id="training-alg-drag" class="drag-handle" aria-label="Déplacer les algorithmes" title="Déplacer les algorithmes">⠿</button><button id="training-alg-toggle" class="icon-btn" aria-label="Replier les algorithmes" aria-expanded="true">−</button></div><div id="training-alg-content"><button id="training-reveal" class="text-btn" hidden>Afficher les algorithmes</button><div id="training-alg-list"></div><div id="training-progress" class="training-progress" role="radiogroup" aria-labelledby="training-progress-heading"><div id="training-progress-heading" class="training-progress-heading">Progression</div><label><span>Non appris</span><input type="radio" name="training-progress" value="new"></label><label><span>En cours d’apprentissage</span><input type="radio" name="training-progress" value="learning"></label><label><span>Appris</span><input type="radio" name="training-progress" value="mastered"></label></div><details class="training-disclosure"><summary>Ajouter mon algorithme</summary><form id="training-custom-form"><label for="training-custom" class="sr-only">Algorithme personnalisé</label><textarea id="training-custom" rows="2" placeholder="R U R’…"></textarea><button class="secondary" type="submit">Vérifier et ajouter</button></form></details></div></section><section id="training-stat-widget" class="stat-widget training-widget"><div class="rail-head"><span>Repères du cas</span><button id="training-stat-drag" class="drag-handle" aria-label="Déplacer les repères" title="Déplacer les repères">⠿</button><button id="training-stat-toggle" class="icon-btn" aria-label="Replier les repères" aria-expanded="true">−</button></div><div id="training-stat-content"><div id="training-stats" class="training-stats"></div><div class="training-stats training-live"><div><small>TPS</small><strong id="training-tps">—</strong></div><div><small>Mouvements</small><strong id="training-count">—</strong></div><div title="Quarts de tour reçus sur les deux dernières secondes"><small>TPS instantané</small><strong id="training-free-tps">—</strong></div></div><details class="training-disclosure training-history-details"><summary>Derniers essais</summary><div id="training-history"></div></details></div></section><div class="training-options"><label id="training-source-label">Mode <select id="training-source"><option value="manual">Manuel</option><option value="virtual">Virtuel</option></select></label><div class="training-exercise"><label>Exercice <select id="training-mode" aria-describedby="training-mode-help"><option value="guided">Guidé</option><option value="memory">Mémoire</option><option value="timed">Chrono</option></select></label><p id="training-mode-help" class="hint">${modeHelp.guided}</p></div><details class="training-extra"><summary>Options</summary><div class="training-extra-body"><label>Enchaînement <select id="training-next-mode"><option value="repeat">Même cas</option><option value="random">Aléatoire (sélection)</option><option value="weighted">Pondéré (sélection)</option></select></label><label class="training-check"><input id="training-auf" type="checkbox"> AUF aléatoire (OLL/PLL)</label><label id="training-frame-label">Orientation du mélange <select id="training-frame"><option value="white">Blanc dessus, vert devant</option><option value="yellow">Jaune dessus, vert devant</option></select></label><p class="hint" id="training-reference-hint">Algorithmes : jaune dessus, vert devant.</p></div></details></div></aside></div></div>`;
        for (const id of ['alg', 'stat']) {
            const toggle = this.$(`training-${id}-toggle`), content = this.$(`training-${id}-content`);
            let collapsed = false;
            const key = `khube.training.${id}.collapsed`;
            try {
                collapsed = localStorage.getItem(key) === 'true';
            }
            catch { }
            const paint = () => { content.hidden = collapsed; toggle.textContent = collapsed ? '+' : '−'; toggle.setAttribute('aria-expanded', String(!collapsed)); toggle.setAttribute('aria-label', `${collapsed ? 'Déployer' : 'Replier'} ${id === 'alg' ? 'les algorithmes' : 'les repères'}`); };
            toggle.onclick = () => { animatePanelToggle(toggle.closest(".training-widget"), content, () => { collapsed = !collapsed; paint(); }); try {
                localStorage.setItem(key, String(collapsed));
            }
            catch { } };
            paint();
        }
        this.preview = new AlgorithmPreview(root);
        this.view = new CubeView(this.$('training-cube'), { baseRx: -25, baseRy: 0 });
        this.view.render(applyMove(solved(), 'z2'));
        this.$('training-families').innerHTML = families.map(f => `<button class="secondary" data-family="${f}">${familyLabel[f]}</button>`).join('');
        root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b)
            return; const d = b.dataset; if (d.family && d.family !== this.family) {
            const direction = families.indexOf(d.family) > families.indexOf(this.family) ? 1 : -1;
            this.family = d.family;
            this.drawCatalog();
            this.animateCatalog(direction);
        } if (d.case) {
            if (this.suppressSelectionClick === b) {
                this.suppressSelectionClick = null;
                e.preventDefault();
                return;
            }
            if (e.shiftKey || this.selectionMode) {
                e.preventDefault();
                this.togglePool(d.case);
                return;
            }
            const c = this.cases.find(x => x.id === d.case);
            if (c)
                this.select(c);
        } if (d.trainingTurn)
            this.virtualMove(d.trainingTurn); if (d.alg !== undefined) {
            const a = this.algorithms()[Number(d.alg)];
            if (a && this.item && !this.running()) {
                this.chosenAlg = a;
                this.pref().preferred = a;
                this.hooks.save();
                this.drawAlgorithms();
                this.preview.show(this.item, a);
            }
        } });
        root.addEventListener('change', e => { const input = e.target; if (input.dataset.pool) {
            input.checked ? this.pool.add(input.dataset.pool) : this.pool.delete(input.dataset.pool);
            this.updateRandom();
        } if (input.name === 'training-progress' && input.checked && this.item && ['new', 'learning', 'mastered'].includes(input.value)) {
            this.pref().status = input.value;
            this.hooks.save();
        } });
        this.installSelectionGestures();
        this.$('training-selection-mode').onclick = () => this.setSelectionMode(!this.selectionMode);
        this.$('training-slot').onchange = e => { this.slot = e.target.value; this.drawCatalog(); this.animateCatalog(1); };
        this.$('training-back').onclick = () => { this.cancel(false); this.item = null; this.run = null; this.drawCatalog(); this.showDetail(false); };
        this.$('training-source').onchange = e => { this.cancel(false); this.source = e.target.value; this.startRun(); };
        this.$('training-frame').onchange = e => { this.setupFrame = e.target.value; this.render(); };
        this.$('training-mode').onchange = e => { this.mode = e.target.value; this.$('training-mode-help').textContent = modeHelp[this.mode]; this.reveal = false; this.drawAlgorithms(); };
        this.$('training-next-mode').onchange = e => { this.choice = e.target.value; };
        this.$('training-auf').onchange = e => { this.auf = e.target.checked; };
        this.$('training-random').onclick = () => { const pool = this.cases.filter(c => this.pool.has(c.id)); if (pool.length && !this.running()) {
            this.choice = 'random';
            this.$('training-next-mode').value = 'random';
            this.select(chooseCase(pool, this.hooks.data().attempts, false));
        } };
        this.$('training-new-scramble').onclick = () => { if (!this.running())
            this.next(); };
        this.$('training-reveal').onclick = () => { this.reveal = !this.reveal; this.drawAlgorithms(); };
        for (const mode of ['3d', '2d'])
            this.$('training-' + mode).onclick = () => { this.view.setView(mode); for (const v of ['3d', '2d'])
                this.$('training-' + v).setAttribute('aria-pressed', String(mode === v)); };
        this.$('training-reset').onclick = () => { if (this.source === 'gan') {
            this.hooks.recenter();
        }
        else
            this.view.resetOrientation(); };
        this.$('training-bulk-apply').onclick = () => { const status = this.$('training-bulk-status').value; if (!['new', 'learning', 'mastered'].includes(status))
            return; for (const c of this.cases)
            if (this.pool.has(c.id))
                this.prefFor(c.id).status = status; this.hooks.save(); this.drawCatalog(); };
        this.$('training-select-all').onclick = () => { for (const c of this.visibleCases())
            this.pool.add(c.id); this.drawCatalog(); };
        this.$('training-clear-selection').onclick = () => { this.pool.clear(); this.setSelectionMode(false); this.drawCatalog(); };
        this.$('training-custom-form').onsubmit = e => { e.preventDefault(); if (this.running()) {
            this.hooks.notice('Termine l’essai avant de modifier les algorithmes.');
            return;
        } const input = this.$('training-custom'); const a = input.value.trim().replace(/’/g, "'"); if (!this.item || !validAlternative(this.item, a)) {
            this.hooks.notice('Algorithme refusé : il ne résout pas ce cas selon le critère choisi.');
            return;
        } const p = this.pref(); if (!this.algorithms().includes(a))
            p.custom.push(a); p.preferred = a; this.chosenAlg = a; this.hooks.save(); input.value = ''; this.drawAlgorithms(); };
    }
    $(id) { return this.root.querySelector('#' + id); }
    pref() { return this.prefFor(this.item.id); }
    prefFor(id) { const p = this.hooks.data().preferences; return p[id] ?? (p[id] = { status: 'new', preferred: '', custom: [] }); }
    algorithms() { return this.item ? [...this.item.algorithms, ...this.pref().custom.filter(a => validAlternative(this.item, a))] : []; }
    visibleCases() { return this.cases.filter(c => c.family === this.family && (c.family !== 'F2L' || c.slot === this.slot)); }
    cancelSelectionPress() { if (this.selectionPress) {
        window.clearTimeout(this.selectionPress.timer);
        this.selectionPress = null;
    } }
    setSelectionMode(on) { this.cancelSelectionPress(); this.selectionMode = on; this.updateRandom(); }
    togglePool(id) { if (this.pool.has(id))
        this.pool.delete(id);
    else
        this.pool.add(id); this.updateRandom(); }
    installSelectionGestures() {
        const cards = this.$('training-cards');
        this.root.addEventListener('pointerdown', () => { this.suppressSelectionClick = null; }, true);
        cards.addEventListener('pointerdown', e => {
            if (!e.isPrimary) {
                this.cancelSelectionPress();
                return;
            }
            if (e.button !== 0 || !['touch', 'pen'].includes(e.pointerType))
                return;
            const button = e.target.closest('button[data-case]');
            if (!button || this.selectionMode)
                return;
            this.cancelSelectionPress();
            const id = e.pointerId, x = e.clientX, y = e.clientY;
            const timer = window.setTimeout(() => {
                if (this.selectionPress?.id !== id || !button.isConnected || !this.active || this.$('training-catalog').hidden)
                    return;
                const caseId = button.dataset.case;
                window.getSelection()?.removeAllRanges();
                this.suppressSelectionClick = button;
                this.setSelectionMode(true);
                if (!this.pool.has(caseId)) {
                    this.pool.add(caseId);
                    this.updateRandom();
                }
            }, 500);
            this.selectionPress = { id, x, y, timer, button };
        });
        cards.addEventListener('pointermove', e => { const p = this.selectionPress; if (p?.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10)
            this.cancelSelectionPress(); });
        const stop = (e) => { if (this.selectionPress?.id === e.pointerId)
            this.cancelSelectionPress(); };
        for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
            cards.addEventListener(name, stop);
        const clearNativeSelection = () => { const selection = window.getSelection(); if (selection && ((selection.anchorNode && cards.contains(selection.anchorNode)) || (selection.focusNode && cards.contains(selection.focusNode))))
            selection.removeAllRanges(); };
        cards.addEventListener('selectstart', e => { e.preventDefault(); clearNativeSelection(); });
        cards.addEventListener('dragstart', e => e.preventDefault());
        cards.addEventListener('contextmenu', e => { if (e.target.closest('.training-card') && (this.selectionMode || this.selectionPress || this.suppressSelectionClick || matchMedia('(any-pointer:coarse)').matches)) {
            e.preventDefault();
            clearNativeSelection();
        } });
        cards.addEventListener('pointerup', clearNativeSelection);
        this.root.addEventListener('keydown', e => { if (e.key === 'Escape' && this.selectionMode) {
            e.preventDefault();
            this.setSelectionMode(false);
        } });
    }
    updateRandom() { const toggle = this.$('training-selection-mode'); toggle.setAttribute('aria-pressed', String(this.selectionMode)); toggle.textContent = this.selectionMode ? 'Terminer la sélection' : 'Mode sélection'; this.$('training-selection-count').textContent = this.pool.size + ' cas sélectionné' + (this.pool.size > 1 ? 's' : ''); const cards = this.$('training-cards'); cards.dataset.selectionMode = String(this.selectionMode); cards.querySelectorAll('button[data-case]').forEach(button => { const selected = this.pool.has(button.dataset.case); const card = button.closest('.training-card'); card.dataset.selected = String(selected); const checkbox = card.querySelector('input[data-pool]'); checkbox.checked = selected; if (this.selectionMode)
        button.setAttribute('aria-pressed', String(selected));
    else
        button.removeAttribute('aria-pressed'); }); const b = this.$('training-random'); b.disabled = !this.pool.size; const apply = this.$('training-bulk-apply'); apply.disabled = !this.pool.size; apply.textContent = 'Appliquer (' + this.pool.size + ')'; b.textContent = `⤨ Entraîner un cas de la sélection (${this.pool.size})`; }
    animateCatalog(direction) { if (!interfaceMotion())
        return; const el = this.$('training-cards'); el.getAnimations().forEach(a => a.cancel()); el.animate([{ opacity: .25, transform: 'translateX(' + direction * 12 + 'px)' }, { opacity: 1, transform: 'translateX(0)' }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    drawCatalog() { this.cancelSelectionPress(); this.$('probability-reference').hidden = !['OLL', 'PLL', '2-look OLL'].includes(this.family); this.updateRandom(); if (!this.cases.length)
        this.cases = catalog(); this.root.querySelectorAll('[data-family]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.family === this.family))); const data = this.hooks.data(); this.$('training-slot-picker').hidden = this.family !== 'F2L'; this.$('training-cards').dataset.catalogFamily = this.family; this.$('training-cards').innerHTML = this.visibleCases().map(c => { const stat = trainingStats(data.attempts.filter(a => a.caseId === c.id)); const status = data.preferences[c.id]?.status ?? 'new'; return `<article class="training-card${status === 'mastered' ? ' learned' : status === 'learning' ? ' learning' : ''}" data-learning-status="${status}"><button data-case="${c.id}" class="training-card-open" aria-label="${esc(c.name)}">${caseDiagram(c)}<strong>${esc(c.name)}</strong><small>${esc(c.group)} · PB ${formatTime(stat.best)}</small>${probabilityMarkup(c)}</button><label class="training-pool"><input type="checkbox" data-pool="${c.id}" ${this.pool.has(c.id) ? 'checked' : ''} aria-label="Inclure ${esc(c.name)}"> Sélection</label><small class="learning-label">${status === 'mastered' ? 'Appris' : status === 'learning' ? 'En apprentissage' : 'Non appris'}</small></article>`; }).join(''); this.updateRandom(); }
    cornerQuery = matchMedia('(min-width:900px)');
    layoutCaseCorner = () => { const image = this.$('training-case-head'); if (this.cornerQuery.matches) {
        if (image.parentElement !== this.root)
            this.root.append(image);
    }
    else if (image.parentElement !== this.$('training-turns').parentElement)
        this.$('training-turns').before(image); };
    showDetail(on) { this.layoutCaseCorner(); const changed = this.root.dataset.detail !== undefined && this.root.dataset.detail !== String(on); this.root.dataset.detail = String(on); this.$('training-title').textContent = on ? familyLabel[this.family] : 'Entraînement'; this.$('training-catalog').hidden = on; this.$('training-detail').hidden = !on; this.$('training-back').hidden = !on; this.$('training-case-head').hidden = !on; if (changed && interfaceMotion()) {
        const direction = on ? 1 : -1;
        const parts = on ? Array.from(this.$('training-detail').querySelectorAll('.training-setup,.training-main,.training-rail>.training-widget,.training-options')) : [this.$('training-catalog')];
        for (const el of parts) {
            el.getAnimations().forEach(a => a.cancel());
            const floating = el.classList.contains('training-widget') || el.classList.contains('training-main');
            el.animate([{ opacity: .25, ...(floating ? {} : { transform: 'translateX(' + direction * 14 + 'px)' }) }, { opacity: 1, ...(floating ? {} : { transform: 'translateX(0)' }) }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
    } }
    enter() { this.active = true; this.cornerQuery.addEventListener('change', this.layoutCaseCorner); this.updateConnect(); this.drawCatalog(); this.showDetail(!!this.item); if (this.item && !this.run)
        this.startRun(); this.updateConnect(); }
    leave() { this.setSelectionMode(false); this.suppressSelectionClick = null; this.cornerQuery.removeEventListener('change', this.layoutCaseCorner); this.preview.close(); window.clearTimeout(this.autoNext); this.active = false; this.cancel(false); this.run = null; }
    running() { return !!this.run && ['running', 'confirming'].includes(this.run.physical.phase); }
    select(c) { if (this.running())
        return; this.setSelectionMode(false); this.item = c; this.family = c.family; if (c.slot)
        this.slot = c.slot; this.$('training-slot').value = this.slot; this.chosenAlg = this.pref().preferred || c.algorithms[0]; if (!this.algorithms().includes(this.chosenAlg))
        this.chosenAlg = c.algorithms[0]; this.reveal = false; this.showDetail(true); this.startRun(); }
    next(trigger) { if (!this.item)
        return; const same = this.run; if (this.choice !== 'repeat') {
        const pool = this.cases.filter(c => (this.pool.size === 0 ? c.family === this.family && (c.family !== 'F2L' || c.slot === this.slot) : this.pool.has(c.id)));
        if (pool.length) {
            this.select(chooseCase(pool, this.hooks.data().attempts, this.choice === 'weighted'));
            return;
        }
    } const path = same?.resetPath(); const current = this.hooks.state(); this.startRun(); if (path && current && same && this.run && this.source === 'gan' && !this.auf) {
        const route = trigger ? [...inverse([trigger]), ...path] : path;
        if (this.run.physical.phase === 'waiting' && signature(applyAlg(current, route)) === signature(this.run.physical.targetState())) {
            this.run.physical.setGuidePath(current, route);
            this.run.markReady(performance.now());
            this.render();
        }
    } }
    startRun() { this.preview.close(); window.clearTimeout(this.autoNext); if (!this.item)
        return; const item = this.item; const setup = [...item.setup]; if (this.auf && item.family !== 'F2L' && Math.random() < .75)
        setup.push(['D', 'D2', "D'"][Math.floor(Math.random() * 3)]); this.run = new TrainingRun(item, this.source, this.hooks.state(), setup); this.run.markReady(performance.now()); this.reveal = false; this.$('training-case-name').textContent = item.name + (item.slot ? ' · ' + slotLabels[item.slot] : '') + (referenceProbability(item) ? ' · ' + referenceProbability(item).label : ''); this.$('training-case-image').setAttribute('aria-label', item.name); this.$('training-case-image').title = item.name; this.$('training-case-image').innerHTML = caseDiagram(item, applyAlg(solved(), setup)); this.$('training-progress').querySelectorAll('input[type=radio]').forEach(r => r.checked = r.value === this.pref().status); this.stateView = null; this.paint(this.run.state); this.drawAlgorithms(); this.drawStats(); this.render(); this.planner.reset(); this.planner.request(); }
    paint(s, move) { const gyro = this.source === 'gan' ? this.hooks.gyro() : null; const rendered = gyro ? s : applyMove(s, 'z2'); if (gyro)
        this.view.setQuaternion(gyro);
    else if (!this.stateView)
        this.view.resetOrientation(); if (move && this.stateView && this.gyroFrame === !!gyro)
        this.view.turn(gyro ? move : displayTurn(move), rendered);
    else
        this.view.render(rendered); this.stateView = s; this.gyroFrame = !!gyro; }
    drawAlgorithms() { if (!this.item)
        return; const hidden = (this.mode !== 'guided' || this.auf) && ['ready', 'running', 'confirming'].includes(this.run?.physical.phase ?? 'waiting') && !this.reveal; this.$('training-reveal').hidden = !((this.mode !== 'guided' || this.auf) && ['ready', 'running', 'confirming'].includes(this.run?.physical.phase ?? 'waiting')); this.$('training-reveal').textContent = this.reveal ? 'Masquer les algorithmes' : 'Afficher les algorithmes'; const aufNote = this.run && this.run.setup.length > this.item.setup.length ? `<p class="hint">AUF de départ : ${esc(displayTurn(this.run.setup.at(-1)))}. Annule cet AUF avant l’algorithme de référence, ou résous librement.</p>` : ''; this.$('training-alg-list').innerHTML = hidden ? '<p class="muted">À toi de retrouver l’algorithme.</p>' : aufNote + this.algorithms().map((a, i) => `<button type="button" class="algorithm-option" data-alg="${i}" aria-pressed="${a === this.chosenAlg}">${i === 0 && this.algorithms().length > 1 ? '<span class="algorithm-star" title="Algorithme de référence, vérifié mathématiquement" aria-label="Recommandé">★</span> ' : ''}<span class="algorithm-notation">${esc(a)}</span><span class="algorithm-play" aria-hidden="true">▷</span></button>`).join(''); }
    drawStats() { if (!this.item)
        return; const list = this.hooks.data().attempts.filter(a => a.caseId === this.item.id), s = trainingStats(list); this.$('training-stats').innerHTML = [['PB', formatTime(s.best)], ['ao5', formatTime(s.ao5)], ['ao12', formatTime(s.ao12)], ['Essais', s.count], ['Réussite', s.rate === null ? '—' : Math.round(s.rate * 100) + ' %']].map(([n, v]) => `<div><small>${n}</small><strong>${v}</strong></div>`).join(''); this.$('training-history').innerHTML = list.slice(-10).reverse().map(a => `<div class="training-attempt"><strong>${a.success ? (a.timeEstimated && a.timeMs !== null ? '≈ ' : '') + formatTime(a.timeMs) : 'Échec'}</strong><small>${a.timeEstimated ? 'Temps estimé · hors PB / moyennes · ' : ''}${a.source === 'gan' ? 'GAN' : a.source === 'manual' ? 'Manuel · non vérifié' : 'Virtuel'}${a.reactionMs !== null ? ' · réaction ' + formatTime(a.reactionMs) : ''}${a.timeMs !== null && a.moves.length ? ' · ' + (turnsPerSecond(a.moves.length, a.timeMs)?.toFixed(2) ?? '—') + ' TPS' : ''}</small></div>`).join('') || '<p class="muted">Aucun essai enregistré.</p>'; }
    updateConnect() { const connected = this.hooks.connected() || !!this.hooks.state(); this.$('training-source-label').hidden = connected; if (this.hooks.state() && this.source !== 'gan') {
        if (this.running())
            this.cancel(false);
        this.source = 'gan';
        if (this.active && this.item)
            this.startRun();
    }
    else if (!connected && this.source === 'gan') {
        this.source = 'manual';
        this.$('training-source').value = 'manual';
        if (this.active && this.item)
            this.startRun();
    } }
    disconnected() { if (this.source === 'gan') {
        this.cancel(false);
        this.run = null;
        this.updateConnect();
    } }
    render() { const r = this.run; if (!r)
        return; const phase = r.physical.phase; this.$('training-detail').dataset.phase = phase; this.$('training-detail').dataset.mode = r.source; this.$('training-detail').dataset.focus = String(r.source === 'gan' && ['ready', 'running', 'confirming'].includes(phase)); this.$('training-status').textContent = r.source === 'gan' && !this.hooks.state() ? 'Connecte ton cube et attends la synchronisation.' : ({ waiting: r.physical.guideDelayUntil && !r.physical.reason.startsWith('Calcul indisponible') ? '' : r.physical.reason || 'Calcul de la mise en position…', guiding: 'Suis le mouvement en surbrillance.', ready: 'Prêt — commence quand tu veux !', running: 'Exécution en cours', confirming: 'Vérification du cas…', finished: r.physical.timeEstimated ? (r.physical.timeMs === 0 ? 'Terminé · temps non mesurable' : 'Terminé · temps estimé (hors PB)') : 'Terminé !', interrupted: r.physical.reason })[phase]; const frame = r.source === 'gan' ? this.setupFrame : 'yellow'; const frameLabel = this.$('training-frame-label'); frameLabel.hidden = r.source !== 'gan' || !['waiting', 'guiding', 'interrupted'].includes(phase); this.$('training-frame').value = this.setupFrame; this.$('training-reference-hint').textContent = r.source === 'gan' && ['waiting', 'guiding'].includes(phase) ? `Mélange : ${frame === 'white' ? 'blanc' : 'jaune'} dessus · vert devant. Algos : jaune dessus.` : 'Algorithmes : jaune dessus, vert devant.'; if (phase === 'guiding' || phase === 'waiting' && r.physical.guideDelayUntil) {
        renderGuide(this.$('training-scramble'), r.physical, m => setupTurn(m, frame));
    }
    else if (r.source !== 'gan' || !['ready', 'running', 'confirming'].includes(phase) || !this.$('training-scramble').dataset.guideKey) {
        delete this.$('training-scramble').dataset.guideKey;
        this.$('training-scramble').textContent = phase === 'waiting' ? 'Calcul du trajet…' : r.setup.map(m => setupTurn(m, frame)).join(' ');
    } ; if (phase === 'ready' && r.source === 'gan' && frame === 'white')
        this.$('training-status').textContent = 'Prêt — commence quand tu veux ! Jaune dessus, vert devant.'; this.$('training-new-scramble').disabled = this.running(); this.$('training-hint').textContent = r.source === 'manual' ? 'Espace pour démarrer / arrêter' : r.source === 'virtual' ? 'U R F D L B M · Maj pour inverse · Alt pour double' : ''; this.$('training-source').disabled = this.running() || this.hooks.connected(); this.$('training-turns').hidden = r.source !== 'virtual'; this.$('training-clock').classList.toggle('training-ready', phase === 'ready'); this.drawAlgorithms(); this.tick(performance.now()); }
    save(success) { const r = this.run; if (!r || r.recorded)
        return; r.recorded = true; const a = { id: crypto.randomUUID?.() ?? String(Date.now()) + Math.random(), caseId: r.item.id, algorithm: this.chosenAlg, date: new Date().toISOString(), timeMs: success && !(r.physical.timeEstimated && r.physical.timeMs === 0) ? r.physical.timeMs : null, reactionMs: r.reactionMs, moves: r.physical.moves.map(m => ({ ...m })), success, source: r.source, verified: success && r.source !== 'manual', ...(r.physical.timeEstimated && success ? { timeEstimated: true } : {}), setup: [...r.setup] }; this.hooks.data().attempts.push(a); this.hooks.save(); this.drawStats(); }
    cancel(record) { this.preview.close(); window.clearTimeout(this.autoNext); if (!this.run)
        return; if (record && ['ready', 'running', 'confirming'].includes(this.run.physical.phase))
        this.save(false); if (this.run.source === 'manual' && this.run.manualStart !== null && this.run.manualEnd === null)
        this.run.manualEnd = performance.now(); this.run.physical.lost('Tentative annulée'); this.render(); }
    canTouch() { return this.active && !this.preview.open && !!this.run && !this.$('training-detail').hidden; }
    touch(at) { if (this.canTouch())
        this.toggleAttempt(at); }
    toggleAttempt(at = performance.now()) { const r = this.run; if (!r)
        return; if (r.source === 'manual') {
        this.manual(at);
        return;
    } if (['finished', 'interrupted'].includes(r.physical.phase)) {
        this.next();
        return;
    } if (['running', 'confirming'].includes(r.physical.phase)) {
        this.cancel(true);
    } }
    manual(at = performance.now()) { if (!this.run || this.source !== 'manual')
        return; if (['finished', 'interrupted'].includes(this.run.physical.phase)) {
        this.next();
        return;
    } if (!['ready', 'running'].includes(this.run.physical.phase))
        return; this.run.manualToggle(at); if (this.run.physical.phase === 'finished')
        this.save(true); this.render(); }
    virtualMove(move) { if (!this.run || this.source !== 'virtual')
        return; if (['finished', 'interrupted'].includes(this.run.physical.phase)) {
        this.next();
        return;
    } if (!['ready', 'running'].includes(this.run.physical.phase))
        return; const m = displayTurn(move); this.run.virtualTurn(m, performance.now()); this.hooks.observe?.(this.run.state, m); this.paint(this.run.state, m); if (this.run.physical.phase === 'finished')
        this.save(true); this.render(); }
    key(e) { if (this.preview.open || !this.active || !this.run || e.repeat || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)
        return; if (e.code === 'Space' && (this.running() || !(e.target instanceof HTMLElement && e.target.closest('button,a,summary,[contenteditable]')))) {
        e.preventDefault();
        this.toggleAttempt();
    }
    else if (this.source === 'virtual' && /^[urfdlbm]$/i.test(e.key)) {
        e.preventDefault();
        this.virtualMove(e.key.toUpperCase() + (e.altKey ? '2' : e.shiftKey ? "'" : ''));
    } }
    state(s) { this.updateConnect(); if (!this.active || !this.run || this.source !== 'gan')
        return; this.run.sync(s, performance.now()); this.paint(s); if (this.run.physical.phase === 'finished')
        this.save(true);
    else if (this.run.physical.phase === 'interrupted')
        this.save(false); this.render(); this.planner.request(); }
    move(m, s, device, arrival) { if (!this.active || !this.run || this.source !== 'gan')
        return; if (['finished', 'interrupted'].includes(this.run.physical.phase)) {
        this.next(m);
        return;
    } this.run.turn(m, s, device, arrival); if (this.running())
        this.preview.close(); this.paint(s, m); if (this.run.physical.phase === 'interrupted')
        this.save(false); this.render(); this.planner.request(); }
    gyro(q) { if (this.active && this.run && this.source === 'gan') {
        if (!this.gyroFrame) {
            this.paint(this.run.state);
            return;
        }
        this.view.setQuaternion(q);
    } }
    lost(reason) { this.updateConnect(); if (!this.active || !this.run || this.source !== 'gan')
        return; if (!this.run.physical.recoverSetup()) {
        this.run.physical.lost(reason);
        if (this.run.physical.phase === 'interrupted')
            this.save(false);
    } this.render(); }
    tick(now) { if (!this.active || !this.run)
        return; const free = this.hooks.freeRate(now); if (this.$('training-free-tps').textContent !== free)
        this.$('training-free-tps').textContent = free; const r = this.run; if (r.physical.phase === 'confirming') {
        r.physical.checkTimeout(now);
        if (r.physical.phase === 'interrupted') {
            this.save(false);
            this.render();
            return;
        }
    } const elapsed = r.elapsed(now), phase = r.physical.phase, count = r.physical.moves.length; const live = r.source !== 'manual' && ['running', 'confirming', 'finished'].includes(phase); const tps = live ? turnsPerSecond(count, elapsed) : null; const values = [tps === null ? '—' : tps.toFixed(2), live ? String(count) : '—']; const key = values.join('|'); if (key !== this.lastLive) {
        this.lastLive = key;
        this.$('training-tps').textContent = values[0];
        this.$('training-count').textContent = values[1];
    } const value = formatTime(elapsed); this.$('training-clock').classList.toggle('estimated-time', r.physical.timeEstimated); updateClock(this.$('training-clock'), value); }
}
//# sourceMappingURL=training-ui.js.map