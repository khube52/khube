import { analyzeSolve, faceNames, splitColor } from '../../../packages/core/src/solve-analysis.js';
import { FACES } from '../../../packages/core/src/cube.js';
import { formatTime } from '../../../packages/core/src/timer.js';
export function mountSolveReport(parent, solve) {
    const section = document.createElement('section');
    section.className = 'cfop-report';
    section.innerHTML = `<div class="cfop-head"><h3>Analyse CFOP</h3><label>Couleur de la croix <select aria-label="Couleur de la croix" class="cfop-cross">${FACES.map(f => `<option value="${f}">${faceNames[f]}</option>`).join('')}</select></label></div><div class="cfop-result"></div>`;
    parent.append(section);
    const select = section.querySelector('select'), result = section.querySelector('.cfop-result');
    const row = (p, sub = false) => `<tr class="${sub ? 'cfop-pair' : ''}"><td>${p.label}${p.colors?.map(c => `<span class="cfop-dot" title="${faceNames[c]}" style="background:${splitColor(c)}"></span>`).join('') ?? ''}</td><td>${p.estimated ? '≈ ' : ''}${formatTime(p.timeMs)}</td><td>${p.recognitionMs === null || p.moves === 0 ? '—' : '≈ ' + formatTime(p.recognitionMs)}</td><td>${p.moves}</td><td>${p.tps === null ? '—' : (p.estimated ? '≈ ' : '') + p.tps.toFixed(2)}</td></tr>`;
    const render = () => { const r = analyzeSolve(solve, select.value); if (!r.ok) {
        result.textContent = r.reason;
        return;
    } const a = r.analysis, main = [a.cross, a.f2l, a.oll, a.pll], colors = ['#84a4ff', '#48bd94', '#f4c652', '#db8aa9'], longest = main.reduce((m, p) => p.timeMs > m.timeMs ? p : m); result.innerHTML = `<div class="cfop-time-labels">${main.map((p, i) => `<span><small style="color:${colors[i]}">${p.label}</small><strong>${p.estimated ? '≈ ' : ''}${formatTime(p.timeMs)}</strong></span>`).join('')}</div><div class="cfop-bar" role="img" aria-label="Répartition du temps CFOP">${main.map((p, i) => `<span style="width:${a.totalMs ? 100 * p.timeMs / a.totalMs : 0}%;background:${colors[i]}" title="${p.label} : ${formatTime(p.timeMs)}"></span>`).join('')}</div><div class="cfop-legend">${main.map((p, i) => `<span><i style="background:${colors[i]}"></i>${p.label}</span>`).join('')}</div><div class="table-scroll"><table><thead><tr><th>Étape</th><th>Temps</th><th>Reconn. ≈</th><th>Mouvements</th><th>TPS</th></tr></thead><tbody>${row(a.cross)}${row(a.f2l)}${a.pairs.map(p => row(p, true)).join('')}${row(a.oll)}${row(a.pll)}</tbody></table></div><p class="hint">Phase la plus longue : ${longest.label} (${a.totalMs ? Math.round(100 * longest.timeMs / a.totalMs) : 0} % du temps). ${a.precompleted ? `${a.precompleted} paire(s) déjà en place à la fin de la croix. ` : ''}${a.estimated ? '≈ Limites estimées lorsque des mouvements ont été récupérés sans horodatage. ' : ''}Découpage estimé par états CFOP successifs ; une paire déjà insérée peut avoir un temps nul. Reconnaissance estimée par l’intervalle entre le dernier mouvement de la phase précédente et le premier de cette phase (inclut le premier mouvement ; ne mesure pas directement la réflexion). Non disponible avant le premier mouvement. TPS = mouvements / durée totale de la phase. Temps hors pénalité +2, rotations globales non comptées.</p>`; };
    select.onchange = render;
    render();
}
/** Persistent compact last-solve panel (same analyzer as history). */
export function mountLastSolveSummary(parent, solve) {
    parent.replaceChildren();
    if (!solve) {
        parent.textContent = 'Aucun solve dans cette session.';
        return;
    }
    const total = document.createElement('div');
    total.className = 'split-total';
    total.textContent = formatTime(solve.penalty === 'DNF' ? Infinity : solve.timeMs + (solve.penalty === '+2' ? 2000 : 0)) + (solve.penalty === '+2' ? ' +2' : '');
    parent.append(total);
    const result = analyzeSolve(solve);
    if (!result.ok) {
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = result.reason;
        parent.append(p);
        return;
    }
    const a = result.analysis, table = document.createElement('table');
    table.className = 'split-table';
    table.innerHTML = '<thead><tr><th>Étape</th><th>Temps</th><th>Reconn.</th><th>TPS</th></tr></thead><tbody>' + [a.cross, a.f2l, ...a.pairs, a.oll, a.pll].map(p => '<tr' + (p.colors ? ' class="split-pair"' : '') + '><th scope="row">' + p.label + '</th><td>' + (p.estimated ? '≈ ' : '') + formatTime(p.timeMs) + '</td><td>' + (p.recognitionMs === null || p.moves === 0 ? '—' : '≈ ' + formatTime(p.recognitionMs)) + '</td><td>' + (p.tps === null ? '—' : (p.estimated ? '≈ ' : '') + p.tps.toFixed(1)) + '</td></tr>').join('') + '</tbody>';
    parent.append(table);
    const note = document.createElement('p');
    note.className = 'split-note';
    note.textContent = 'Croix blanche · reconn. ≈ pause avant le premier mouvement de la phase, mouvement inclus. TPS moyen, hors pénalité.';
    parent.append(note);
}
//# sourceMappingURL=solve-report.js.map