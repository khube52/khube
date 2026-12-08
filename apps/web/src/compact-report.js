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
        const name = document.createElement('small');
        name.textContent = phase.label;
        name.style.color = colors[i];
        const value = document.createElement('strong');
        value.textContent = (phase.estimated ? '≈ ' : '') + formatTime(phase.timeMs);
        const bar = document.createElement('i');
        bar.style.background = colors[i];
        const caption = document.createElement('div');
        caption.className = 'chrono-cfop-caption';
        caption.append(name, value);
        label.append(caption, bar);
        if (i === 1)
            label.title = a.pairs.map(p => p.label + ' : ' + formatTime(p.timeMs)).join(' · ');
        labels.append(label);
    });
    const note = document.createElement('small');
    note.className = 'chrono-cfop-note';
    note.textContent = 'Croix blanche' + (a.estimated ? ' · limites estimées' : '');
    parent.append(labels, skipped, note);
    // Keep each caption centered on its own segment, even when it is narrower than its text.
    // Stagger only colliding captions. Zero-time phases remain separate from the bar.
    const fit = () => { const segments = Array.from(labels.querySelectorAll('.chrono-cfop-segment')); const ends = []; for (const segment of segments) {
        const caption = segment.querySelector('.chrono-cfop-caption');
        const rect = segment.getBoundingClientRect();
        const width = caption.getBoundingClientRect().width;
        const center = rect.left + rect.width / 2;
        let lane = ends.findIndex(right => right + 5 <= center - width / 2);
        if (lane < 0)
            lane = ends.length;
        ends[lane] = center + width / 2;
        caption.style.setProperty('--caption-lane', String(lane));
    } labels.style.setProperty('--caption-lanes', String(Math.max(1, ends.length))); };
    fit();
    if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(() => { if (!labels.isConnected) {
            observer.disconnect();
            return;
        } fit(); });
        observer.observe(labels);
    }
}
//# sourceMappingURL=compact-report.js.map