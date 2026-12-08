import { analyzeSolve } from '../../../packages/core/src/solve-analysis.js';
import { formatTime } from '../../../packages/core/src/timer.js';
/** Compact, proportional CFOP breakdown. Never manufacture splits for manual or invalid solves. */
export function mountCompactReport(parent, solve) {
    const result = analyzeSolve(solve);
    parent.replaceChildren();
    parent.hidden = !result.ok;
    if (!result.ok)
        return;
    const a = result.analysis, phases = [a.cross, a.f2l, a.oll, a.pll], colors = ['#84a4ff', '#48bd94', '#f4c652', '#db8aa9'];
    const bar = document.createElement('div');
    bar.className = 'chrono-cfop-bar';
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', 'Répartition du temps CFOP, croix blanche');
    const labels = document.createElement('div');
    labels.className = 'chrono-cfop-labels';
    phases.forEach((phase, i) => { const segment = document.createElement('span'); segment.style.flex = String(phase.timeMs); segment.style.background = colors[i]; segment.title = phase.label + ' · ' + formatTime(phase.timeMs); bar.append(segment); const label = document.createElement('span'); const name = document.createElement('small'); name.textContent = phase.label; name.style.color = colors[i]; const value = document.createElement('strong'); value.textContent = (phase.estimated ? '≈ ' : '') + formatTime(phase.timeMs); label.append(name, value); if (i === 1) {
        label.title = a.pairs.map(p => p.label + ' : ' + formatTime(p.timeMs)).join(' · ');
    } labels.append(label); });
    const note = document.createElement('small');
    note.className = 'chrono-cfop-note';
    note.textContent = 'Croix blanche' + (a.estimated ? ' · limites estimées' : '');
    parent.append(bar, labels, note);
}
//# sourceMappingURL=compact-report.js.map