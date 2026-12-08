import { interfaceMotion } from './panels.js';
/** Celebration and completion feedback, isolated from the solve state machine. */
export function recordFeedback(_root, toast, message, dismiss) {
    let audio = null, timeout = 0, confetti = null, custom = '', buffer = null, decode = null, source = null, completion = null, completionTimer = 0;
    const key = 'khube.pbSound';
    let completionCustom = '', completionBuffer = null, soundRevision = 0, completionDecode = null;
    try {
        custom = localStorage.getItem(key) ?? '';
    }
    catch { }
    const prepare = () => { if (!audio || !custom)
        return Promise.resolve(null); if (!decode) {
        const ctx = audio, revision = soundRevision, value = custom;
        decode = Promise.resolve().then(() => { const data = atob(value.split(',')[1] ?? ''); return ctx.decodeAudioData(Uint8Array.from(data, c => c.charCodeAt(0)).buffer); }).then(b => { if (revision === soundRevision)
            buffer = b; return b; }).catch(() => null);
    } return decode; };
    const prepareCompletion = () => { if (!audio || !completionCustom)
        return Promise.resolve(null); if (!completionDecode) {
        const value = completionCustom, ctx = audio;
        completionDecode = Promise.resolve().then(() => ctx.decodeAudioData(Uint8Array.from(atob(value.split(',')[1] ?? ''), c => c.charCodeAt(0)).buffer)).then(b => { if (value === completionCustom)
            completionBuffer = b; return b; }).catch(() => null);
    } return completionDecode; };
    const unlock = () => { try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended')
            void audio.resume().catch(() => { });
        void prepare();
        void prepareCompletion();
    }
    catch { /* Audio unavailable: the visual feedback still works. */ } };
    // Use capture so even an interaction with a child control unlocks audio before its handler runs.
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('click', unlock, true);
    window.addEventListener('keydown', unlock, true);
    const hide = () => { window.clearTimeout(timeout); toast.getAnimations().forEach(a => a.cancel()); confetti?.remove(); confetti = null; toast.hidden = true; message.textContent = ''; };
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
        if (interfaceMotion()) {
            p.style.animation = 'none';
            p.animate([{ transform: 'translate(0,0)', opacity: 0 }, { transform: `translate(${x * .65}px,${y}px) rotate(${rotation * .5}deg)`, opacity: 1, offset: .3 }, { transform: `translate(${x}px,${innerHeight * .48}px) rotate(${rotation}deg)`, opacity: 0 }], { duration: 1200 + Math.random() * 800, delay: Math.random() * 100, fill: 'both' });
        }
    } };
    const clearCompletion = () => { clearTimeout(completionTimer); completion?.remove(); completion = null; };
    const animateNotice = (el, ms) => { if (!interfaceMotion() || typeof el.animate !== 'function')
        return; el.animate([{ opacity: 0, translate: '0 10px', scale: '.96', offset: 0 }, { opacity: 1, translate: '0 0', scale: '1', offset: .15 }, { opacity: 1, translate: '0 0', scale: '1', offset: .8 }, { opacity: 0, translate: '0 -8px', scale: '.98', offset: 1 }], { duration: ms, easing: 'ease-in-out', fill: 'both' }); };
    const playCompletion = () => { if (audio && completionBuffer) {
        try {
            const node = audio.createBufferSource(), gain = audio.createGain();
            node.buffer = completionBuffer;
            gain.gain.value = .65;
            node.connect(gain);
            gain.connect(audio.destination);
            node.onended = () => gain.disconnect();
            node.start();
            return;
        }
        catch { }
    } notes([659.25, 880], .06); };
    const complete = () => { hide(); clearCompletion(); const el = document.createElement('div'); el.className = 'solve-complete-feedback'; el.setAttribute('role', 'status'); el.innerHTML = '<span class="solve-check" aria-hidden="true">✓</span><strong>Cube résolu</strong>'; document.body.append(el); completion = el; animateNotice(el, 1900); completionTimer = window.setTimeout(clearCompletion, 1900); if (audio?.state === 'suspended')
        void audio.resume().catch(() => { }); playCompletion(); };
    const celebrate = (text, title = 'Nouveau record personnel !', withSound = true, duration = 5500) => { clearCompletion(); hide(); toast.querySelector('strong').textContent = title; message.textContent = text; toast.hidden = false; try {
        animateNotice(toast, duration);
    }
    catch { } burst(); if (withSound)
        play(); timeout = window.setTimeout(hide, duration); };
    return { getSounds: () => ({ pb: custom, completion: completionCustom }), setSounds(s) { if (custom !== s.pb) {
            soundRevision++;
            custom = s.pb;
            buffer = null;
            decode = null;
            void prepare();
        } if (completionCustom !== s.completion) {
            completionCustom = s.completion;
            completionBuffer = null;
            completionDecode = null;
            void prepareCompletion();
        } }, hasCustom: () => !!custom, async importSound(file, kind = 'pb') { if (!file.type.startsWith('audio/') || file.size > 1048576 || file.size === 0)
            throw Error('Choisis un fichier audio de 1 Mio maximum.'); unlock(); if (!audio)
            throw Error('Audio indisponible'); const b = await audio.decodeAudioData(await file.arrayBuffer()); if (!Number.isFinite(b.duration) || b.duration > 15)
            throw Error('Effet sonore : 15 secondes maximum.'); const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(Error('Lecture audio impossible')); reader.readAsDataURL(file); }); if (kind === 'completion') {
            completionCustom = data;
            completionBuffer = b;
            completionDecode = Promise.resolve(b);
        }
        else {
            soundRevision++;
            custom = data;
            buffer = b;
            decode = Promise.resolve(b);
        } }, resetSound(kind = 'pb') { if (kind === 'completion') {
            completionCustom = '';
            completionBuffer = null;
            completionDecode = null;
            return;
        } soundRevision++; try {
            localStorage.removeItem(key);
        }
        catch { } custom = ''; buffer = null; decode = null; }, preview() { unlock(); celebrate('Aperçu de la célébration du record personnel.'); }, complete, discover(name) { celebrate(`${name} est disponible dans tes presets.`, 'Easter egg découvert !', false, 4000); }, show(ms) { const seconds = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(ms / 1000); celebrate(`Vous avez battu votre ancien record de ${seconds} seconde${ms >= 2000 ? 's' : ''} !`); }, dispose() { clearCompletion(); hide(); try {
            source?.stop();
        }
        catch { } window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('click', unlock, true); window.removeEventListener('keydown', unlock, true); dismiss.removeEventListener('click', hide); if (audio)
            void audio.close().catch(() => { }); } };
}
//# sourceMappingURL=pb-feedback.js.map