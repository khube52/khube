import { applyMove, solved, normalizeMove } from '../../core/src/cube.js';
export class VirtualCube {
    state = solved();
    listeners = new Set();
    capabilities = { gyroscope: true, deviceClock: false };
    async connect() { this.emit({ type: 'STATE', state: this.state }); }
    async disconnect() { this.emit({ type: 'DISCONNECTED' }); }
    getState() { return this.state; }
    setState(state) { this.state = state; this.emit({ type: 'STATE', state }); }
    subscribe(listener) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
    emit(event) { for (const listener of this.listeners)
        listener(event); }
    turn(raw, at = performance.now()) { const move = normalizeMove(raw); this.state = applyMove(this.state, move); this.emit({ type: 'MOVE', move, at }); }
    orientation(quaternion) { this.emit({ type: 'GYROSCOPE', quaternion }); }
}
//# sourceMappingURL=adapter.js.map