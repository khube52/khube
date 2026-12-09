import { analyzeSolve, analyzeAutomatic, faceNames, splitColor } from '../../../packages/core/src/solve-analysis.js';
import { FACES } from '../../../packages/core/src/cube.js';
import { formatTime, effective, sessionMoments } from '../../../packages/core/src/timer.js';
export function mountSolveReport(parent, solve) {
    const section = document.createElement('section');
    section.className = 'cfop-report';
    section.innerHTML = `<div class="cfop-head"><h3>Analyse CFOP</h3><label>Couleur de la croix <select aria-label="Couleur de la croix" class="cfop-cross">${FACES.map(f => `<option value="${f}">${faceNames[f]}</option>`).join('')}</select></label></div><div class="cfop-result"></div>`;
    parent.append(section);
    const select = section.querySelector('select'), result = section.querySelector('.cfop-result');
    const auto = analyzeAutomatic(solve);
    if (auto.ok)
        select.value = auto.analysis.crossFace;
    const row = (p, sub = false) => `<tr class="${sub ? 'cfop-pair' : ''}"><td>${p.label}${p.colors?.map(c => `<span class="cfop-dot" title="${faceNames[c]}" style="background:${splitColor(c)}"></span>`).join('') ?? ''}</td><td>${p.estimated ? '≈ ' : ''}${formatTime(p.timeMs)}</td><td>${p.recognitionMs === null || p.moves === 0 ? '—' : '≈ ' + formatTime(p.recognitionMs)}</td><td>${p.moves}</td><td>${p.tps === null ? '—' : (p.estimated ? '≈ ' : '') + p.tps.toFixed(2)}</td></tr>`;
    const render = () => { const r = analyzeSolve(solve, select.value); if (!r.ok) {
        result.textContent = r.reason;
        return;
    } const a = r.analysis, main = [a.cross, a.f2l, a.oll, a.pll], colors = ['#84a4ff', '#48bd94', '#f4c652', '#db8aa9'], longest = main.reduce((m, p) => p.timeMs > m.timeMs ? p : m); result.innerHTML = `<div class="cfop-time-labels">${main.map((p, i) => `<span><small style="color:${colors[i]}">${p.label}</small><strong>${p.estimated ? '≈ ' : ''}${formatTime(p.timeMs)}</strong></span>`).join('')}</div><div class="cfop-bar" role="img" aria-label="Répartition du temps CFOP">${main.map((p, i) => `<span style="width:${a.totalMs ? 100 * p.timeMs / a.totalMs : 0}%;background:${colors[i]}" title="${p.label} : ${formatTime(p.timeMs)}"></span>`).join('')}</div><div class="cfop-legend">${main.map((p, i) => `<span><i style="background:${colors[i]}"></i>${p.label}</span>`).join('')}</div><div class="table-scroll"><table><thead><tr><th>Étape</th><th>Temps</th><th>Reconn. ≈</th><th>Mouvements</th><th>TPS</th></tr></thead><tbody>${row(a.cross)}${row(a.f2l)}${a.pairs.map(p => row(p, true)).join('')}${row(a.oll)}${row(a.pll)}</tbody></table></div><p class="hint">Phase la plus longue : ${longest.label} (${a.totalMs ? Math.round(100 * longest.timeMs / a.totalMs) : 0} % du temps). ${a.precompleted ? `${a.precompleted} paire(s) déjà en place à la fin de la croix. ` : ''}${a.estimated ? '≈ Limites estimées lorsque des mouvements ont été récupérés sans horodatage. ' : ''}Découpage estimé par états CFOP successifs ; une paire déjà insérée peut avoir un temps nul. Reconnaissance estimée par l’intervalle entre le dernier mouvement de la phase précédente et le premier de cette phase (inclut le premier mouvement ; ne mesure pas directement la réflexion). Non disponible avant le premier mouvement. TPS = mouvements / durée totale de la phase. Temps hors pénalité +2, rotations globales non comptées.</p>`; };
    select.onchange = render;
    render();
}
/** Persistent split panel. Missing movement data is never replaced with fake timing. */
export function mountLastSolveSummary(parent, solve, history = []) {
    const preferenceKey = 'tracube.summaryF2LCollapsed';
    let collapsed = parent.dataset.f2lCollapsed === 'true';
    if (parent.dataset.f2lCollapsed === undefined)
        try {
            collapsed = localStorage.getItem(preferenceKey) === 'true';
        }
        catch { }
    parent.replaceChildren();
    const total = document.createElement('div');
    total.className = 'split-total';
    total.textContent = solve ? formatTime(solve.penalty === 'DNF' ? Infinity : solve.timeMs + (solve.penalty === '+2' ? 2000 : 0)) + (solve.penalty === '+2' ? ' +2' : '') : '—';
    const prior = solve ? history.filter(s => s.id !== solve.id && s.date <= solve.date) : [];
    const { mean } = sessionMoments(prior);
    if (solve && mean !== null && Number.isFinite(effective(solve))) {
        const delta = effective(solve) - mean;
        const label = document.createElement('span');
        label.className = 'split-delta ' + (delta < 0 ? 'faster' : delta > 0 ? 'slower' : 'even');
        label.textContent = (delta < 0 ? '−' : '+') + (Math.abs(delta) / 1000).toFixed(2) + ' s';
        label.title = 'Écart à la moyenne des résolutions précédentes de la session';
        total.append(label);
    }
    parent.append(total);
    const result = solve ? analyzeAutomatic(solve) : undefined;
    const a = result?.ok ? result.analysis : undefined;
    const labels = ['Croix', 'F2L', 'Paire 1', 'Paire 2', 'Paire 3', 'Paire 4', 'OLL', 'PLL'];
    const colors = ['cross', 'f2l', 'pair1', 'pair2', 'pair3', 'pair4', 'oll', 'pll'];
    const phases = a ? [a.cross, a.f2l, ...a.pairs, a.oll, a.pll] : [];
    const table = document.createElement('table');
    table.className = 'split-table';
    const fraction = (p) => a && a.totalMs > 0 ? Math.max(0, Math.min(100, 100 * p.timeMs / a.totalMs)) : 0;
    table.innerHTML = '<thead><tr><th>Étape</th><th>Temps</th><th>Reconn.</th><th>TPS</th></tr></thead><tbody>' + labels.map((label, i) => { const p = phases[i]; return '<tr data-split="' + colors[i] + '"' + (i >= 2 && i <= 5 ? ' class="split-pair"' : '') + '><th scope="row">' + (i === 1 ? '<button type="button" class="split-f2l-toggle" aria-expanded="true" aria-label="Masquer les quatre paires F2L"><span class="split-f2l-chevron" aria-hidden="true">▾</span>F2L</button>' : label) + '</th><td><div class="split-duration"><span>' + (p ? (p.estimated ? '≈ ' : '') + formatTime(p.timeMs) : '—') + '</span><span class="split-track" ' + (p ? 'role="img" aria-label="' + fraction(p).toFixed(1) + ' % du temps" title="' + fraction(p).toFixed(1) + ' % du temps"' : 'aria-hidden="true"') + '><i style="width:' + (p ? fraction(p) : 0) + '%"></i></span></div></td><td>' + (p && p.recognitionMs !== null && p.moves !== 0 ? '≈ ' + formatTime(p.recognitionMs) : '—') + '</td><td>' + (p && p.tps !== null ? (p.estimated ? '≈ ' : '') + p.tps.toFixed(1) : '—') + '</td></tr>'; }).join('') + '</tbody>';
    parent.append(table);
    const button = table.querySelector('.split-f2l-toggle');
    const pairs = Array.from(table.querySelectorAll('.split-pair'));
    const paint = () => { parent.dataset.f2lCollapsed = String(collapsed); for (const row of pairs)
        row.hidden = collapsed; button.setAttribute('aria-expanded', String(!collapsed)); button.setAttribute('aria-label', (collapsed ? 'Afficher' : 'Masquer') + ' les quatre paires F2L'); button.querySelector('span').textContent = collapsed ? '▸' : '▾'; };
    paint();
    button.onclick = () => { collapsed = !collapsed; paint(); try {
        localStorage.setItem(preferenceKey, String(collapsed));
    }
    catch { } };
    // Missing analysis remains available as a tooltip without a permanent footer.
    if (!solve || result && !result.ok)
        table.title = !solve ? 'En attente de la première résolution' : result && !result.ok ? result.reason : '';
}
//# sourceMappingURL=solve-report.js.map