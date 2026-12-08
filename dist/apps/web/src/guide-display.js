import { interfaceMotion } from './panels.js';
/** Keep the current turn visually stable across repeated state notifications. */
export function renderGuide(element, run, notation = m => m) {
    const waiting = run.phase === 'waiting' && run.guideDelayUntil > 0;
    const key = JSON.stringify([run.pending, run.guideFeedback, waiting, run.pending.map(notation), waiting ? run.reason : null]);
    if (element.dataset.guideKey === key)
        return;
    const previous = element.dataset.guideKey;
    element.dataset.guideKey = key;
    element.replaceChildren();
    element.scrollTop = 0;
    if (waiting) {
        element.textContent = run.reason.startsWith('Calcul indisponible') ? 'Calcul indisponible' : '';
        return;
    }
    run.pending.forEach((move, i) => {
        const span = document.createElement(i === 0 ? 'strong' : 'span');
        span.textContent = notation(move);
        if (i === 0) {
            span.className = 'next-turn';
            span.dataset.feedback = run.guideFeedback ?? '';
        }
        element.append(span, document.createTextNode(' '));
        // Place the warning next to the active move, never beyond the visible scramble.
        if (i === 0 && (run.guideFeedback === 'wrong' || run.guideFeedback === 'direction')) {
            const hint = document.createElement('span');
            hint.className = 'guide-warning';
            hint.textContent = run.guideFeedback === 'direction' ? '↺ Mauvais sens' : '! Mauvaise face';
            element.append(hint, document.createTextNode(' '));
        }
    });
    if (previous && interfaceMotion()) {
        const active = element.querySelector('.next-turn');
        const rest = Array.from(element.children).filter(e => e !== active && !e.classList.contains('guide-warning'));
        active?.animate([{ transform: 'translateX(12px) scale(.72)', opacity: .3 }, { transform: 'scale(1.08)', opacity: 1 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: 'ease-out' });
        for (const node of rest)
            node.animate([{ transform: 'translateX(12px)', opacity: .65 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 190, easing: 'ease-out' });
    }
}
//# sourceMappingURL=guide-display.js.map