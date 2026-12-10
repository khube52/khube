import { average, effective, formatTime, sessionMoments } from '../../../packages/core/src/timer.js';
const definitions = [{ key: 'single', label: 'Temps', color: 'var(--chart-single)' }, { key: 'ao5', label: 'Ao5', color: 'var(--chart-ao5)' }, { key: 'ao12', label: 'Ao12', color: 'var(--chart-ao12)' }, { key: 'ao50', label: 'Ao50', color: 'var(--chart-ao50)' }, { key: 'ao100', label: 'Ao100', color: 'var(--chart-ao100)' }, { key: 'mean', label: 'Moyenne cumulée', color: 'var(--chart-mean)' }, { key: 'best', label: 'Record', color: 'var(--chart-best)' }];
const finite = (n) => n !== null && Number.isFinite(n) ? n : null;
export function progressPoints(solves, range) {
    const start = range > 0 ? Math.max(0, solves.length - range) : 0;
    let best = Infinity, sum = 0, valid = 0;
    const points = [];
    for (let i = 0; i < solves.length; i++) {
        const solve = solves[i], single = finite(effective(solve)), record = single !== null && single < best;
        if (single !== null) {
            sum += single;
            valid++;
        }
        if (record)
            best = single;
        if (i < start)
            continue;
        const window = (n) => i + 1 < n ? null : finite(average(solves.slice(i + 1 - n, i + 1), n));
        points.push({ index: i + 1, solve, single, ao5: window(5), ao12: window(12), ao50: window(50), ao100: window(100), mean: valid ? sum / valid : null, best: finite(best), record });
    }
    return points;
}
const fmt = (n) => formatTime(n);
const niceStep = (span) => { const unit = 10 ** Math.floor(Math.log10(Math.max(100, span / 4))); return ([1, 2, 2.5, 5, 10].find(n => n * unit >= span / 4) ?? 10) * unit; };
export function chartBounds(points, keys) { let min = Infinity, max = -Infinity; for (const p of points)
    for (const k of keys) {
        const v = p[k];
        if (v !== null) {
            min = Math.min(min, v);
            max = Math.max(max, v);
        }
    } if (!Number.isFinite(min))
    return null; const span = Math.max(1000, max - min), step = niceStep(span * 1.1); const lo = Math.max(0, Math.floor((min - span * .06) / step) * step), hi = Math.max(lo + step, Math.ceil((max + span * .06) / step) * step); return { lo, hi, step }; }
export function mountProgress(chart, histogram) {
    let list = [], range = 100, selected = -1, offset = 0;
    const enabled = new Set(['single', 'ao5', 'ao12', 'best']);
    chart.innerHTML = '<div class="progress-toolbar"><label>Résolutions <select aria-label="Période du graphique"><option value="50">50 dernières</option><option value="100" selected>100 dernières</option><option value="500">500 dernières</option><option value="0">Toutes</option><option value="custom" hidden>Zoom personnalisé</option></select></label><div class="progress-legend" aria-label="Courbes affichées"></div></div><div class="chart-window"><button type="button" data-chart-pan="older" aria-label="Résolutions précédentes">‹</button><input id="chart-pan" type="range" min="0" max="0" value="0" aria-label="Position de la période"><button type="button" data-chart-pan="newer" aria-label="Résolutions suivantes">›</button><button type="button" data-chart-zoom="in" aria-label="Zoom avant">+</button><button type="button" data-chart-zoom="out" aria-label="Zoom arrière">−</button><span class="chart-window-label"></span></div><div class="progress-plot"></div><div class="progress-selection" hidden><label class="sr-only" for="progress-point">Résolution sélectionnée</label><input id="progress-point" type="range" min="0" value="0"><div class="progress-point-info" aria-live="polite"></div><button type="button" class="text-btn progress-detail">Détails ↗</button></div>';
    const get = (s) => chart.querySelector(s);
    const legend = get('.progress-legend'), plot = get('.progress-plot'), controls = get('.progress-selection'), slider = get('#progress-point'), info = get('.progress-point-info'), details = get('.progress-detail');
    for (const d of definitions) {
        const label = document.createElement('label'), input = document.createElement('input'), dot = document.createElement('i');
        input.type = 'checkbox';
        input.checked = enabled.has(d.key);
        input.dataset.series = d.key;
        dot.style.background = d.color;
        label.append(input, dot, document.createTextNode(d.label));
        legend.append(label);
        input.onchange = () => { if (input.checked)
            enabled.add(d.key);
        else
            enabled.delete(d.key); render(); };
    }
    get('select').onchange = e => { const value = e.target.value; if (value === 'custom')
        return; range = Number(value); offset = 0; selected = -1; render(); };
    const pan = get('#chart-pan');
    const windowSize = () => range || list.length;
    const moveWindow = (step) => { offset = Math.max(0, Math.min(Math.max(0, list.length - windowSize()), offset + step)); selected = -1; render(); };
    pan.oninput = () => { offset = Number(pan.max) - Number(pan.value); selected = -1; render(); };
    get('[data-chart-pan=older]').onclick = () => moveWindow(Math.max(1, Math.floor(windowSize() / 2)));
    get('[data-chart-pan=newer]').onclick = () => moveWindow(-Math.max(1, Math.floor(windowSize() / 2)));
    const zoom = (factor) => { range = Math.min(Math.max(5, Math.round(windowSize() * factor)), Math.max(5, list.length)); offset = Math.min(offset, Math.max(0, list.length - range)); selected = -1; render(); };
    get('[data-chart-zoom=in]').onclick = () => zoom(.5);
    get('[data-chart-zoom=out]').onclick = () => zoom(2);
    const render = () => {
        get('select').value = [0, 50, 100, 500].includes(range) ? String(range) : 'custom';
        const end = Math.max(0, list.length - offset), begin = Math.max(0, end - windowSize());
        pan.max = String(Math.max(0, list.length - windowSize()));
        pan.value = String(Number(pan.max) - offset);
        pan.disabled = Number(pan.max) === 0;
        get('.chart-window-label').textContent = list.length ? (begin + 1) + '–' + end + ' / ' + list.length : '';
        const points = progressPoints(list.slice(0, end), range), bounds = chartBounds(points, enabled);
        if (!points.length) {
            plot.innerHTML = '<p class="muted">Pas encore de données.</p>';
            controls.hidden = true;
            delete details.dataset.progressSolve;
            renderHistogram([]);
            return;
        }
        const desktop = matchMedia('(min-width:721px)').matches;
        const W = desktop ? 1000 : 640, H = desktop ? 405 : 278, L = 54, R = 17, T = 14, B = 32, inner = W - L - R, height = H - T - B;
        const x = (i) => L + (points.length === 1 ? inner / 2 : i * inner / (points.length - 1));
        const y = (n) => T + height * (1 - (n - bounds.lo) / (bounds.hi - bounds.lo));
        // Large histories remain responsive while preserving local extremes and gaps.
        const sample = (key) => { const stride = Math.max(1, Math.ceil(points.length / 600)), indices = new Set([0, points.length - 1]); for (let i = 0; i < points.length; i += stride) {
            let min = -1, max = -1;
            for (let j = i; j < Math.min(points.length, i + stride); j++) {
                const v = points[j][key];
                if (v === null) {
                    indices.add(j);
                    continue;
                }
                if (min < 0 || v < points[min][key])
                    min = j;
                if (max < 0 || v > points[max][key])
                    max = j;
            }
            if (min >= 0)
                indices.add(min);
            if (max >= 0)
                indices.add(max);
        } return [...indices].sort((a, b) => a - b); };
        let svg = '<svg class="progress-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Évolution des temps de résolution">';
        if (bounds) {
            for (let v = bounds.lo; v <= bounds.hi + bounds.step * .01; v += bounds.step) {
                const yy = y(v);
                svg += '<path d="M' + L + ' ' + yy + 'H' + (W - R) + '" class="progress-grid"/><text x="' + (L - 7) + '" y="' + (yy + 4) + '" text-anchor="end">' + fmt(v) + '</text>';
            }
            for (const d of definitions) {
                if (!enabled.has(d.key))
                    continue;
                let path = '', pen = false;
                for (const i of sample(d.key)) {
                    const v = points[i][d.key];
                    if (v === null) {
                        pen = false;
                        continue;
                    }
                    path += (pen ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(v).toFixed(2) + ' ';
                    pen = true;
                }
                svg += '<path class="progress-series" data-series="' + d.key + '" d="' + path + '" stroke="' + d.color + '" stroke-width="' + (d.key === 'single' ? 1.5 : 2.4) + '" ' + (d.key === 'best' ? 'stroke-dasharray="5 4"' : '') + '/>';
                if (d.key === 'single') {
                    for (const i of sample(d.key)) {
                        const p = points[i];
                        if (p.single !== null)
                            svg += '<circle cx="' + x(i) + '" cy="' + y(p.single) + '" r="' + (p.record ? 3.5 : 2) + '" fill="' + (p.record ? 'var(--chart-best)' : d.color) + '"/>';
                    }
                }
            }
        }
        else
            svg += '<text x="320" y="130" text-anchor="middle">Aucune durée finie pour les courbes sélectionnées</text>';
        const ticks = Math.min(5, points.length);
        for (let n = 0; n < ticks; n++) {
            const i = ticks === 1 ? 0 : Math.round(n * (points.length - 1) / (ticks - 1));
            svg += '<text x="' + x(i) + '" y="' + (H - 10) + '" text-anchor="middle">#' + points[i].index + '</text>';
        }
        svg += '<line class="progress-cursor" x1="0" x2="0" y1="' + T + '" y2="' + (H - B) + '"/><circle class="progress-selected-dot" r="4" fill="var(--chart-single)" stroke="var(--surface)" stroke-width="2"/></svg>';
        plot.innerHTML = svg;
        controls.hidden = false;
        slider.max = String(points.length - 1);
        if (selected < 0 || selected >= points.length)
            selected = points.length - 1;
        slider.value = String(selected);
        const select = (index) => { selected = Math.max(0, Math.min(points.length - 1, index)); slider.value = String(selected); const p = points[selected]; const cursor = plot.querySelector('.progress-cursor'); cursor.setAttribute('x1', String(x(selected))); cursor.setAttribute('x2', String(x(selected))); const dot = plot.querySelector('.progress-selected-dot'); dot.style.display = p.single !== null && bounds && enabled.has('single') ? '' : 'none'; dot.setAttribute('cx', String(x(selected))); dot.setAttribute('cy', String(p.single !== null && bounds ? y(p.single) : 0)); info.replaceChildren(); const strong = document.createElement('strong'); strong.textContent = '#' + p.index + ' · ' + formatTime(effective(p.solve)) + (p.solve.penalty === '+2' ? ' +2' : '') + (p.record ? ' · PB' : ''); const small = document.createElement('span'); small.textContent = 'Ao5 ' + fmt(p.ao5) + ' · Ao12 ' + fmt(p.ao12) + ' · Ao50 ' + fmt(p.ao50) + ' · Ao100 ' + fmt(p.ao100) + ' · ' + new Date(p.solve.date).toLocaleDateString('fr-FR'); info.append(strong, small); details.dataset.progressSolve = p.solve.id; };
        slider.oninput = () => select(Number(slider.value));
        const svgEl = plot.querySelector('svg');
        const fromPointer = (e) => { const rect = svgEl.getBoundingClientRect(); const m = svgEl.getScreenCTM(); const pos = m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()).x : (e.clientX - rect.left) * W / rect.width; select(Math.round((pos - L) / inner * (points.length - 1))); };
        svgEl.onpointerdown = fromPointer;
        svgEl.onpointermove = e => { if (e.pointerType === 'mouse' && e.buttons === 0)
            fromPointer(e); };
        select(selected);
        renderHistogram(points);
    };
    function renderHistogram(points) { const times = points.flatMap(p => p.single === null ? [] : [p.single]); if (!times.length) {
        histogram.innerHTML = '<p class="muted">Pas encore de temps valides.</p>';
        return;
    } const lo = times.reduce((m, n) => Math.min(m, n), Infinity), hi = times.reduce((m, n) => Math.max(m, n), -Infinity), step = niceStep(Math.max(1000, hi - lo)), base = Math.floor(lo / step) * step, count = Math.max(1, Math.ceil((hi - base) / step) + 1), bins = Array.from({ length: count }, () => 0); for (const n of times)
        bins[Math.min(count - 1, Math.floor((n - base) / step))]++; const max = Math.max(...bins); const { mean, sd } = sessionMoments(points.map(p => p.solve)); histogram.innerHTML = '<div class="distribution-bars">' + bins.map((n, i) => '<div class="distribution-bin" title="' + fmt(base + i * step) + ' – ' + fmt(base + (i + 1) * step) + ' : ' + n + '"><span>' + n + '</span><i style="height:' + Math.max(1, n / max * 120) + 'px"></i><small>' + fmt(base + i * step) + '</small></div>').join('') + '</div><p class="distribution-summary">' + times.length + ' valides · ' + (points.length - times.length) + ' DNF · Moyenne ' + fmt(mean) + ' · σ ' + fmt(sd) + '</p>'; }
    return { update(solves) { list = solves; offset = 0; selected = -1; render(); } };
}
//# sourceMappingURL=progress-chart.js.map