import { analyzeSolve } from '../../../packages/core/src/solve-analysis.js';
import { formatTime } from '../../../packages/core/src/timer.js';
/** Labels share exactly the same width as the corresponding time segments. */
export function mountCompactReport(parent, solve) {
    const result = analyzeSolve(solve);
    parent.replaceChildren();
    parent.hidden = !result.ok;
    if (!result.ok)
        return;
    const a = result.analysis, phases = [a.cross, a.f2l, a.oll, a.pll], colors = ['#84a4ff', '#48bd94', '#f4c652', '#db8aa9'];
    const labels = document.createElement('div');
    labels.className = 'chrono-cfop-aligned';
    labels.setAttribute('aria-label', 'Répartition du temps CFOP, croix blanche');
    const skipped = document.createElement('div');
    skipped.className = 'chrono-cfop-skips';
    phases.forEach((phase, i) => {
        const text = phase.label + ' · ' + formatTime(phase.timeMs);
        if (phase.timeMs === 0) {
            const badge = document.createElement('span');
            badge.dataset.zero = 'true';
            badge.style.color = colors[i];
            badge.textContent = (i === 2 || i === 3) && phase.from === phase.to ? phase.label.toUpperCase() + ' SKIP' : text;
            skipped.append(badge);
            return;
        }
        const label = document.createElement('div');
        label.className = 'chrono-cfop-segment';
        label.style.flex = `${phase.timeMs} 1 0`;
        label.title = text;
        if (a.totalMs > 0 && phase.timeMs / a.totalMs < .13) {
            const badge = document.createElement('span');
            badge.style.color = colors[i];
            badge.textContent = text;
            skipped.append(badge);
            label.dataset.short = 'true';
        }
        const name = document.createElement('small');
        name.textContent = phase.label;
        name.style.color = colors[i];
        const value = document.createElement('strong');
        value.textContent = (phase.estimated ? '≈ ' : '') + formatTime(phase.timeMs);
        const bar = document.createElement('i');
        bar.style.background = colors[i];
        label.append(name, value, bar);
        if (i === 1)
            label.title = a.pairs.map(p => p.label + ' : ' + formatTime(p.timeMs)).join(' · ');
        labels.append(label);
    });
    const note = document.createElement('small');
    note.className = 'chrono-cfop-note';
    note.textContent = 'Croix blanche' + (a.estimated ? ' · limites estimées' : '');
    parent.append(labels, skipped, note);
}
//# sourceMappingURL=compact-report.js.map