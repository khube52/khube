import { interfaceMotion } from './panels.js';
/** Celebration and completion feedback, isolated from the solve state machine. */
export function recordFeedback(_root, toast, message, dismiss) {
    let audio = null, timeout = 0, pbTimeout = 0, custom = '', buffer = null, decode = null, source = null;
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
    const hide = () => { window.clearTimeout(timeout); toast.getAnimations().forEach(a => a.cancel()); toast.hidden = true; message.textContent = ''; };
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
    } notes([880, 1174.66], .045); };
    const mobile = _root.querySelector('#pb-inline-mobile'), web = _root.querySelector('#pb-inline-web');
    let wave = null, waveFilter = null, waveTimer = 0;
    const clearMobile = () => { clearTimeout(pbTimeout); mobile.hidden = true; mobile.textContent = ''; };
    const setLastRecord = (_ms) => { web.hidden = true; web.textContent = ''; };
    const clearWave = () => { clearTimeout(waveTimer); wave?.remove(); waveFilter?.remove(); wave = null; waveFilter = null; };
    const ripple = (origin) => { clearWave(); if (!interfaceMotion())
        return; const c = _root.querySelector('#clock').getBoundingClientRect(), x = Math.max(0, Math.min(innerWidth, origin?.x ?? (c.width ? c.left + c.width / 2 : innerWidth / 2))), y = Math.max(0, Math.min(innerHeight, origin?.y ?? (c.height ? c.top + c.height / 2 : innerHeight / 2))); const el = document.createElement('span'); el.className = 'pb-ripple'; el.setAttribute('aria-hidden', 'true'); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.setProperty('--ripple-diameter', Math.ceil(2 * Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 'px'); const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'fixed'; svg.innerHTML = '<defs><filter id="tracube-water-distortion" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.045" numOctaves="1" seed="4" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="12" xChannelSelector="R" yChannelSelector="G"/></filter></defs>'; document.body.append(svg, el); waveFilter = svg; wave = el; const animation = el.animate([{ opacity: .85, transform: 'translate(-50%, -50%) scale(.035)', offset: 0 }, { opacity: 1, transform: 'translate(-50%, -50%) scale(.24)', offset: .18 }, { opacity: .7, transform: 'translate(-50%, -50%) scale(.68)', offset: .62 }, { opacity: 0, transform: 'translate(-50%, -50%) scale(1.12)', offset: 1 }], { duration: 1700, easing: 'linear', fill: 'both' }); animation.onfinish = () => { if (wave === el)
        clearWave(); }; waveTimer = window.setTimeout(() => { if (wave === el)
        clearWave(); }, 1900); };
    const complete = () => { hide(); clearMobile(); if (audio?.state === 'suspended')
        void audio.resume().catch(() => { }); playCompletion(); };
    const celebrate = (text, title = 'Nouveau record personnel !', withSound = true, duration = 5500) => { hide(); toast.querySelector('strong').textContent = title; const kicker = toast.querySelector('.pb-copy small'); if (kicker)
        kicker.textContent = title === 'Nouveau record personnel !' ? 'RECORD PERSONNEL' : 'DÉCOUVERTE'; message.textContent = text; toast.hidden = false; try {
        animateNotice(toast, duration);
    }
    catch { } if (withSound)
        play(); timeout = window.setTimeout(hide, duration); };
    return { clearMobile, clearWave, setLastRecord, getSounds: () => ({ pb: custom, completion: completionCustom }), setSounds(s) { if (custom !== s.pb) {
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
        catch { } custom = ''; buffer = null; decode = null; }, preview() { unlock(); ripple(); play(); }, complete, discover(name) { celebrate(`${name} est disponible dans tes presets.`, 'Easter egg découvert !', false, 4000); }, show(_ms, origin) { hide(); clearMobile(); setLastRecord(); ripple(origin); if (custom)
            play();
        else
            playCompletion(); }, dispose() { hide(); clearMobile(); clearWave(); try {
            source?.stop();
        }
        catch { } window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('click', unlock, true); window.removeEventListener('keydown', unlock, true); dismiss.removeEventListener('click', hide); if (audio)
            void audio.close().catch(() => { }); } };
}
//# sourceMappingURL=pb-feedback.js.map