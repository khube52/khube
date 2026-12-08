import { routeBetweenKeys } from '../../../packages/core/src/route-solver.js';
// Module worker: table generation and search never block the UI thread.
self.addEventListener('message', (event) => { const { id, current, target } = event.data; try {
    self.postMessage({ id, path: routeBetweenKeys(current, target) });
}
catch (e) {
    self.postMessage({ id, error: String(e) });
} });
//# sourceMappingURL=route-worker.js.map