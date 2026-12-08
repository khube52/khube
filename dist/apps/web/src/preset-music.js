// Original, locally synthesized melody. No audio assets or network dependencies.
let playing = null;
let track = null;
export function stopPresetMusic() { if (track) {
    track.pause();
    track.removeAttribute('src');
    track = null;
} const previous = playing; playing = null; if (previous)
    void previous.close().catch(() => { }); }
export function playPresetMusic(music = '', fallback = true) {
    stopPresetMusic();
    if (music) {
        try {
            const player = new Audio(music);
            track = player;
            player.volume = .45;
            void player.play().catch(() => { });
            player.onended = () => { if (track === player)
                stopPresetMusic(); };
        }
        catch { }
        return;
    }
    if (!fallback)
        return;
    try {
        const ctx = new AudioContext();
        playing = ctx;
        void ctx.resume().catch(() => { });
        const start = ctx.currentTime + .05;
        const notes = [60, 64, 67, 71, 69, 67, 64, 62, 65, 69, 72, 76, 74, 72, 69, 67];
        const master = ctx.createGain();
        master.gain.value = .12;
        master.connect(ctx.destination);
        notes.forEach((note, i) => { const t = start + i * .28, osc = ctx.createOscillator(), gain = ctx.createGain(); osc.type = 'sine'; osc.frequency.value = 440 * 2 ** ((note - 69) / 12); gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(.42, t + .025); gain.gain.exponentialRampToValueAtTime(.001, t + .68); osc.connect(gain); gain.connect(master); osc.start(t); osc.stop(t + .7); });
        window.setTimeout(() => { if (playing === ctx)
            stopPresetMusic(); }, 5500);
    }
    catch { /* Audio unavailable; the preset remains usable. */ }
}
//# sourceMappingURL=preset-music.js.map