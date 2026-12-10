import { interfaceMotion } from './panels.js';
// Animate real elements before applying focus layout. Keep the clock and visible cube geometry fixed; fade the mobile manual stage with the other outgoing controls.
const targets = '.header-nav,.mobile-secondary,.head-session,.scramble-block,.view-switch,.training-view-controls,.timer-status,#training-status,.timer-actions,.training-actions,#timer-hint,.training-top,.training-case-corner,.training-options,#last-solve-widget,#metrics-widget,#recent-widget,#training-alg-widget,#training-stats,.training-history-details,#live-hint,#last-line,.training-live>div:not(:has(#training-tps,#training-free-tps)),#rail-toggle,#training-stat-toggle,#notice';
const states = new WeakMap();
export function setFocusMotion(shell, active) {
    const previous = states.get(shell);
    if (previous?.active === active || !previous && !active)
        return;
    const mobileManual = matchMedia('(max-width:720px)').matches && shell.dataset.page === 'timer' && !!shell.querySelector('#page-timer[data-mode=manual]');
    const stageSelector = '#page-timer[data-mode=manual] .stage';
    const visible = () => Array.from(shell.querySelectorAll(targets + (mobileManual ? ',' + stageSelector : ''))).filter(el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible' && !(mobileManual && el.matches(stageSelector + ' .view-switch')) && !(active && el.matches('#training-detail[data-mode=manual][data-phase=running] .training-actions')));
    const opacity = new Map(visible().map(el => [el, Number(getComputedStyle(el).opacity)]));
    if (previous) {
        clearTimeout(previous.timer);
        previous.animations.forEach(a => a.cancel());
    }
    const state = { active, animations: [], timer: 0 };
    states.set(shell, state);
    shell.classList.remove('focus-entering');
    if (!interfaceMotion()) {
        shell.classList.toggle('practice-focus', active);
        return;
    }
    if (active) {
        shell.classList.add('focus-entering');
        for (const el of visible())
            state.animations.push(el.animate([{ opacity: opacity.get(el) ?? 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' }));
        state.timer = window.setTimeout(() => { if (states.get(shell) !== state)
            return; shell.classList.add('practice-focus'); shell.classList.remove('focus-entering'); state.animations.forEach(a => a.cancel()); state.animations = []; }, 175);
    }
    else {
        shell.classList.remove('practice-focus');
        for (const el of visible()) {
            // Mobile navigation must be tappable immediately when a solve ends.
            if (matchMedia('(max-width:720px)').matches && el.matches('.header-nav,.mobile-secondary'))
                continue;
            if (opacity.has(el) && opacity.get(el) === 1)
                continue;
            const panel = el.matches('#recent-widget,#training-alg-widget,#training-stats,.training-history-details,#metrics-widget .metric-card');
            const slide = el.matches('.header-nav,.head-session,.timer-actions,.training-actions,.training-options,.training-top');
            const start = opacity.get(el) ?? 0;
            state.animations.push(el.animate([{ opacity: start, ...(slide ? { transform: 'translateY(-5px)' } : {}) }, { opacity: 1, ...(slide ? { transform: 'translateY(0)' } : {}) }], { duration: panel ? 280 : 230, easing: 'ease-out' }));
        }
    }
}
//# sourceMappingURL=focus-motion.js.map