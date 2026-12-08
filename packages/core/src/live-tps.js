/** Rolling observed turn rate, independent of solve timing and persistence. */
export class LiveTps {
    windowMs;
    samples = [];
    constructor(windowMs = 2000) {
        this.windowMs = windowMs;
    }
    reset() { this.samples = []; }
    record(at, recovered = false) { if (!Number.isFinite(at))
        return; this.samples.push({ at, recovered }); if (this.samples.length > 512)
        this.samples = this.samples.slice(-512); }
    read(now) { this.samples = this.samples.filter(s => s.at > now - this.windowMs && s.at <= now); return { rate: this.samples.length * 1000 / this.windowMs, estimated: this.samples.some(s => s.recovered) }; }
}
//# sourceMappingURL=live-tps.js.map