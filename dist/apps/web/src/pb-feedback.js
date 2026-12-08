/** Celebration and completion feedback, isolated from the solve state machine. */
export function recordFeedback(_root, toast, message, dismiss) {
    let audio = null, timeout = 0, motion = null, confetti = null, custom = '', buffer = null, decode = null, source = null, completion = null, completionTimer = 0;
    const key = 'khube.pbSound';
    try {
        custom = localStorage.getItem(key) ?? '';
    }
    catch { }
    const prepare = () => { if (!audio || !custom)
        return Promise.resolve(null); if (!decode) {
        const ctx = audio;
        decode = Promise.resolve().then(() => { const data = atob(custom.split(',')[1] ?? ''); return ctx.decodeAudioData(Uint8Array.from(data, c => c.charCodeAt(0)).buffer); }).then(b => { buffer = b; return b; }).catch(() => null);
    } return decode; };
    const unlock = () => { try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended')
            void audio.resume().catch(() => { });
        void prepare();
    }
    catch { /* Audio unavailable: the visual feedback still works. */ } };
    // Use capture so even an interaction with a child control unlocks audio before its handler runs.
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('click', unlock, true);
    window.addEventListener('keydown', unlock, true);
    const hide = () => { window.clearTimeout(timeout); motion?.cancel(); motion = null; confetti?.remove(); confetti = null; toast.hidden = true; message.textContent = ''; };
    dismiss.addEventListener('click', hide);
    const notes = (frequencies, volume = .075) => { if (!audio)
        return; try {
        const ctx = audio, at = ctx.currentTime;
        for (const [i, hz] of frequencies.entries()) {
            const note = ctx.createOscillator(), gain = ctx.createGain(), start = at + i * .085;
            note.type = 'sine';
            note.frequency.value = hz;
            gain.gain.setValueAtTime(.001, start);
            gain.gain.exponentialRampToValueAtTime(volume, start + .018);
            gain.gain.exponentialRampToValueAtTime(.001, start + .20);
            note.connect(gain);
            gain.connect(ctx.destination);
            note.onended = () => { note.disconnect(); gain.disconnect(); };
            note.start(start);
            note.stop(start + .21);
        }
    }
    catch { /* Sound is optional; never interrupt the solve. */ } };
    const play = () => { if (!audio)
        return; if (audio.state === 'suspended')
        void audio.resume().catch(() => { }); if (custom && buffer) {
        try {
            source?.stop();
        }
        catch { }
        try {
            source = audio.createBufferSource();
            source.buffer = buffer;
            const gain = audio.createGain();
            gain.gain.value = .65;
            source.connect(gain);
            gain.connect(audio.destination);
            source.onended = () => gain.disconnect();
            source.start();
            return;
        }
        catch { }
    } notes([523.25, 659.25, 783.99]); };
    const burst = () => { const layer = document.createElement('div'); layer.className = 'pb-confetti'; layer.setAttribute('aria-hidden', 'true'); confetti = layer; document.body.append(layer); const colors = ['#ffd83d', '#00c85f', '#2e6bff', '#ff4d4f', '#ff8a2a', '#ffffff']; for (let i = 0; i < 72; i++) {
        const p = document.createElement('i');
        p.style.background = colors[i % colors.length];
        const x = (Math.random() - .5) * Math.min(innerWidth * .92, 1000), y = -100 - Math.random() * innerHeight * .45, rotation = Math.random() * 720 - 360;
        p.style.setProperty('--dx', `${x}px`);
        p.style.setProperty('--mid-x', `${x * .65}px`);
        p.style.setProperty('--dy', `${y}px`);
        p.style.setProperty('--rot', `${rotation}deg`);
        p.style.setProperty('--fall', `${innerHeight * .48}px`);
        p.style.setProperty('--duration', `${1200 + Math.random() * 800}ms`);
        p.style.setProperty('--delay', `${Math.random() * 100}ms`);
        layer.append(p);
    } };
    const clearCompletion = () => { clearTimeout(completionTimer); completion?.remove(); completion = null; };
    const complete = () => { clearCompletion(); const el = document.createElement('div'); el.className = 'solve-complete-feedback'; el.setAttribute('role', 'status'); el.innerHTML = '<span class="solve-check" aria-hidden="true">✓</span><strong>Cube résolu</strong>'; document.body.append(el); completion = el; completionTimer = window.setTimeout(clearCompletion, 1600); if (audio?.state === 'suspended')
        void audio.resume().catch(() => { }); notes([659.25, 880], .06); };
    const celebrate = (text) => { clearCompletion(); hide(); message.textContent = text; toast.hidden = false; try {
        if (typeof toast.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
            motion = toast.animate([{ opacity: 0, transform: 'translate(-50%, 10px) scale(.97)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)' }], { duration: 240, easing: 'ease-out' });
    }
    catch { } burst(); play(); timeout = window.setTimeout(hide, 5500); };
    return { hasCustom: () => !!custom, async importSound(file) { if (!file.type.startsWith('audio/') || file.size > 1048576 || file.size === 0)
            throw Error('Choisis un fichier audio de 1 Mio maximum.'); unlock(); if (!audio)
            throw Error('Audio indisponible'); const b = await audio.decodeAudioData(await file.arrayBuffer()); if (!Number.isFinite(b.duration) || b.duration > 15)
            throw Error('Effet sonore : 15 secondes maximum.'); const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(Error('Lecture audio impossible')); reader.readAsDataURL(file); }); localStorage.setItem(key, data); custom = data; buffer = b; decode = Promise.resolve(b); }, resetSound() { try {
            localStorage.removeItem(key);
        }
        catch { } custom = ''; buffer = null; decode = null; }, preview() { unlock(); celebrate('Aperçu de la célébration du record personnel.'); }, complete, show(ms) { const seconds = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(ms / 1000); celebrate(`Vous avez battu votre ancien record de ${seconds} seconde${ms >= 2000 ? 's' : ''} !`); }, dispose() { clearCompletion(); hide(); try {
            source?.stop();
        }
        catch { } window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('click', unlock, true); window.removeEventListener('keydown', unlock, true); dismiss.removeEventListener('click', hide); if (audio)
            void audio.close().catch(() => { }); } };
}
//# sourceMappingURL=pb-feedback.js.map