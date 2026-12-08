import { applyAlg, signature } from '../../../packages/core/src/cube.js';
let worker = null, sequence = 0;
const pending = new Map();
function failAll(reason) { worker?.terminate(); worker = null; for (const p of pending.values()) {
    clearTimeout(p.timer);
    p.reject(Error(reason));
} pending.clear(); }
export function calculateRoute(current, target) { const from = signature(current), to = signature(target); if (from === to)
    return Promise.resolve([]); try {
    if (!worker) {
        worker = new Worker(new URL('./route-worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = e => { const p = pending.get(e.data.id); if (!p)
            return; pending.delete(e.data.id); clearTimeout(p.timer); if (e.data.error)
            p.reject(Error(e.data.error));
        else
            p.resolve(e.data.path); };
        worker.onerror = () => failAll('Calculateur indisponible');
    }
    const id = ++sequence;
    return new Promise((resolve, reject) => { const timer = window.setTimeout(() => failAll('Calculateur : délai dépassé'), 22000); pending.set(id, { resolve, reject, timer }); worker.postMessage({ id, current: from, target: to }); }).then(path => { if (!Array.isArray(path) || signature(applyAlg(current, path)) !== to)
        throw Error('Trajet non vérifié'); return path; });
}
catch (e) {
    return Promise.reject(e);
} }
/** Schedule at most one plan per consumer. Ignore stale states, cases, or disconnected cubes. */
export function setupPlanner(get, refresh) { let inFlight = false, lastFailed = ''; return { reset() { lastFailed = ''; }, request() { if (inFlight)
        return; const context = get(); if (!context || context.run.phase !== 'waiting')
        return; const { run, state } = context, target = run.targetState(); const key = signature(state) + '/' + signature(target); if (key === lastFailed)
        return; inFlight = true; run.reason = 'Calcul de la mise en position… Garde le cube immobile.'; refresh(); void calculateRoute(state, target).then(path => { const latest = get(); if (latest?.run === run && run.phase === 'waiting' && signature(latest.state) === signature(state) && signature(run.targetState()) === signature(target)) {
        run.setGuidePath(state, path);
        refresh();
    } }).catch(() => { lastFailed = key; const latest = get(); if (latest?.run === run && run.phase === 'waiting') {
        run.reason = 'Calcul indisponible. Réessaie ou résous le cube.';
        refresh();
    } }).finally(() => { inFlight = false; const latest = get(); if (latest?.run.phase === 'waiting' && signature(latest.state) + '/' + signature(latest.run.targetState()) !== lastFailed)
        this.request(); }); } }; }
//# sourceMappingURL=route-planner.js.map