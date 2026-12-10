import { emptyTraining } from '../../core/src/training.js';
import { parseAlg, normalizeMove } from '../../core/src/cube.js';
export const FONT_CHOICES = ['mono', 'tech', 'racing', 'digital'];
export const BACKGROUND_CHOICES = ['default', 'paper', 'mist', 'sand', 'slate', 'mint', 'aqua', 'lilac', 'peach', 'blush', 'lemon', 'aurora', 'custom'];
export const PALETTE_CHOICES = ['sage', 'ocean', 'lavender', 'terracotta', 'graphite', 'rose', 'emerald', 'cobalt', 'violet', 'coral', 'amber', 'teal', 'custom'];
export const PANEL_MOTION_CHOICES = ['auto', 'on', 'off'];
export const appearanceDefaults = () => ({ cubeMotion: true, panelMotion: 'on', palette: 'custom', customAccent: '#ff0000', font: 'mono', timerFont: 'mono', background: 'paper', customColor: '#f7f6f1', wallpaper: '', wallpaperOpacity: 20, wallpaperBlur: 0, panelColor: "", panelOpacity: 85, cubeScale: 100, timerScale: 100 });
export function validateAppearance(value) {
    if (value !== undefined && (value === null || typeof value !== 'object' || Array.isArray(value)))
        throw Error('Apparence invalide');
    const a = { ...appearanceDefaults(), ...(value ?? {}) };
    // Migrate legacy fonts from existing backups and presets, rejecting unknown values.
    const legacy = { modern: 'tech', classic: 'tech', rounded: 'tech', humanist: 'tech', serif: 'tech', georgia: 'tech', condensed: 'racing', terminal: 'mono', wide: 'racing' };
    a.font = legacy[a.font] ?? a.font;
    a.timerFont = legacy[a.timerFont] ?? a.timerFont;
    if (a.font === 'digital')
        a.font = 'mono';
    // Earlier releases forced panel motion off. Adopt the new default once for legacy saves.
    if (value && typeof value === 'object' && !('panelColor' in value) && !('panelOpacity' in value) && a.panelMotion === 'off')
        a.panelMotion = 'on';
    if (typeof a.cubeMotion !== 'boolean' || !PANEL_MOTION_CHOICES.includes(a.panelMotion) || !PALETTE_CHOICES.includes(a.palette) || typeof a.customAccent !== 'string' || !/^#[0-9a-f]{6}$/i.test(a.customAccent) || !FONT_CHOICES.includes(a.font) || !FONT_CHOICES.includes(a.timerFont) || !BACKGROUND_CHOICES.includes(a.background) || typeof a.customColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(a.customColor) || typeof a.wallpaper !== 'string' || a.wallpaper.length > 2800000 || (a.wallpaper !== '' && !/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(a.wallpaper)) || !Number.isInteger(a.wallpaperOpacity) || a.wallpaperOpacity < 0 || a.wallpaperOpacity > 100 || !Number.isInteger(a.wallpaperBlur) || a.wallpaperBlur < 0 || a.wallpaperBlur > 100 || typeof a.panelColor !== "string" || (a.panelColor !== "" && !/^#[0-9a-f]{6}$/i.test(a.panelColor)) || !Number.isInteger(a.panelOpacity) || a.panelOpacity < 0 || a.panelOpacity > 100 || !Number.isInteger(a.cubeScale) || a.cubeScale < 75 || a.cubeScale > 125 || !Number.isInteger(a.timerScale) || a.timerScale < 75 || a.timerScale > 125)
        throw Error('Apparence invalide');
    return a;
}
export const SECRET_IDS = ['aurora', 'rzizi', 'ad', 'mogbang'];
export const soundDefaults = () => ({ pb: '', completion: '' });
export function validateAudio(value, max = 17000000) { if (value === undefined || value === '')
    return ''; if (typeof value !== 'string' || value.length > max || !/^data:audio\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/]+={0,2}$/i.test(value))
    throw Error('Audio invalide'); return value; }
export function validateSounds(value) { if (value === undefined)
    return soundDefaults(); if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('Sons invalides'); const s = value; return { pb: validateAudio(s.pb), completion: validateAudio(s.completion) }; }
export const defaults = () => ({ version: 1, sessions: [{ id: 'main', name: 'Session principale', createdAt: new Date().toISOString() }], solves: [], training: emptyTraining(), settings: { theme: 'dark', view: '3d', cubeModel: 'classic', cubeGloss: false, sessionId: 'main', inspectionEnabled: false, mobileHoldToStart: false, mobileHideCube: false, sliceScrambles: false, instantTps: false, appearance: appearanceDefaults(), presets: [], unlocked: [] } });
export function validatePresets(value) { if (value === undefined)
    return []; if (!Array.isArray(value) || value.length > 60)
    throw Error('Presets invalides'); const ids = new Set(); return value.map(p => { if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id) || typeof p.name !== 'string' || !p.name.trim() || p.name.length > 60 || !['dark', 'light'].includes(p.theme) || (p.secret !== undefined && !SECRET_IDS.includes(p.secret)))
    throw Error('Preset invalide'); ids.add(p.id); return { id: p.id, name: p.name, theme: p.theme, appearance: validateAppearance(p.appearance), ...(p.secret ? { secret: p.secret } : {}), ...(p.sounds !== undefined ? { sounds: validateSounds(p.sounds) } : {}), ...(p.music !== undefined ? { music: validateAudio(p.music, 17000000) } : {}) }; }); }
export function validateSnapshot(input) { const x = input; if (!x || x.version !== 1 || !Array.isArray(x.sessions) || !Array.isArray(x.solves) || !x.settings)
    throw Error('Format JSON incompatible'); const ids = new Set(); for (const s of x.sessions) {
    if (!s || typeof s.id !== 'string' || !s.id || ids.has(s.id) || typeof s.name !== 'string' || !s.name.trim() || !Number.isFinite(Date.parse(s.createdAt)))
        throw Error('Session invalide');
    ids.add(s.id);
} if (!ids.has(x.settings.sessionId) || !['light', 'dark'].includes(x.settings.theme) || !['3d', '2d'].includes(x.settings.view))
    throw Error('Réglages invalides'); const solveIds = new Set(); for (const s of x.solves) {
    if (!s || typeof s.id !== 'string' || !s.id || solveIds.has(s.id) || !ids.has(s.sessionId) || !Number.isFinite(Date.parse(s.date)) || !Number.isInteger(s.timeMs) || s.timeMs < 0 || !['none', '+2', 'DNF'].includes(s.penalty) || !['manual', 'virtual', 'gan'].includes(s.source) || s.timeSource !== undefined && !['device', 'browser'].includes(s.timeSource) || !['random-state', 'random-turns'].includes(s.scrambleKind) || typeof s.scramble !== 'string' || !Array.isArray(s.moves))
        throw Error('Résolution invalide');
    solveIds.add(s.id);
    parseAlg(s.scramble);
    let prev = -1;
    for (const m of s.moves) {
        if (!m || typeof m.move !== 'string' || normalizeMove(m.move) !== m.move || !Number.isInteger(m.tMs) || m.tMs < prev || m.tMs < 0 || m.tMs > s.timeMs || (m.estimated !== undefined && m.estimated !== true))
            throw Error('Mouvement invalide');
        prev = m.tMs;
    }
} if (x.settings.inspectionEnabled !== undefined && typeof x.settings.inspectionEnabled !== 'boolean')
    throw Error('Inspection invalide'); if (x.settings.cubeModel !== undefined && !['classic', 'transparent', 'white', 'stickerless', 'ceramic', 'frost', 'orbit'].includes(x.settings.cubeModel))
    throw Error('Modèle de cube invalide'); for (const key of ['sliceScrambles', 'instantTps', 'mobileHoldToStart', 'mobileHideCube', 'cubeGloss'])
    if (x.settings[key] !== undefined && typeof x.settings[key] !== 'boolean')
        throw Error('Réglage chrono invalide'); const events = x.settings.achievementEvents; if (events !== undefined && (!events || typeof events !== 'object' || ['flower', 'cubeception'].some(key => events[key] !== undefined && (typeof events[key] !== 'string' || !Number.isFinite(Date.parse(events[key]))))))
    throw Error('Événement de succès invalide'); const training = validateTraining(x.training); return structuredClone({ ...x, training, settings: { ...x.settings, cubeModel: x.settings.cubeModel ?? 'classic', cubeGloss: x.settings.cubeGloss ?? false, inspectionEnabled: x.settings.inspectionEnabled ?? false, mobileHoldToStart: x.settings.mobileHoldToStart ?? false, mobileHideCube: x.settings.mobileHideCube ?? false, sliceScrambles: x.settings.sliceScrambles ?? false, instantTps: x.settings.instantTps ?? false, appearance: validateAppearance(x.settings.appearance), presets: validatePresets(x.settings.presets), unlocked: Array.isArray(x.settings.unlocked) ? [...new Set(x.settings.unlocked.filter(v => SECRET_IDS.includes(v)))] : [], ...(x.settings.sounds !== undefined ? { sounds: validateSounds(x.settings.sounds) } : {}) } }); }
export class LocalStore {
    db;
    async open() { this.db = await new Promise((resolve, reject) => { const r = indexedDB.open('khube', 1); r.onupgradeneeded = () => r.result.createObjectStore('state'); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); r.onblocked = () => reject(Error('Fermer les autres onglets Tracube')); }); return new Promise((resolve, reject) => { const r = this.db.transaction('state').objectStore('state').get('snapshot'); r.onsuccess = () => { try {
        resolve(r.result ? validateSnapshot(r.result) : defaults());
    }
    catch (e) {
        reject(e);
    } }; r.onerror = () => reject(r.error); }); }
    async save(snapshot) { const data = validateSnapshot(snapshot); return new Promise((resolve, reject) => { const tx = this.db.transaction('state', 'readwrite'); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error ?? Error('Transaction annulée')); tx.objectStore('state').put(data, 'snapshot'); }); }
}
export function exportCsv(solves) { const quote = (v) => '"' + String(v).replaceAll('"', '""') + '"'; return ['id,session,date,time_ms,penalty,scramble,source,scramble_kind,time_source', ...solves.map(s => [s.id, s.sessionId, s.date, s.timeMs, s.penalty, s.scramble, s.source, s.scrambleKind, s.timeSource ?? ''].map(quote).join(','))].join('\r\n'); }
function validateTraining(input) { if (input === undefined)
    return emptyTraining(); const t = input; if (!t || !Array.isArray(t.attempts) || !t.preferences || typeof t.preferences !== 'object' || Array.isArray(t.preferences))
    throw Error('Entraînement invalide'); const ids = new Set(); const validMs = (n) => n === null || typeof n === 'number' && Number.isInteger(n) && n >= 0; for (const a of t.attempts) {
    if (!a || typeof a.id !== 'string' || !a.id || ids.has(a.id) || typeof a.caseId !== 'string' || typeof a.algorithm !== 'string' || !Number.isFinite(Date.parse(a.date)) || !validMs(a.timeMs) || !validMs(a.reactionMs) || (a.timeEstimated !== undefined && a.timeEstimated !== true) || typeof a.success !== 'boolean' || typeof a.verified !== 'boolean' || !['gan', 'virtual', 'manual'].includes(a.source) || !Array.isArray(a.moves) || !Array.isArray(a.setup) || a.success && a.timeMs === null && !a.timeEstimated || a.verified && a.source === 'manual')
        throw Error('Essai invalide');
    ids.add(a.id);
    parseAlg(a.algorithm);
    a.setup.forEach(normalizeMove);
    let previous = -1;
    for (const m of a.moves) {
        if (!m || typeof m.move !== 'string' || normalizeMove(m.move) !== m.move || !Number.isInteger(m.tMs) || m.tMs < 0 || m.tMs < previous || a.timeMs !== null && m.tMs > a.timeMs || (m.estimated !== undefined && m.estimated !== true))
            throw Error('Mouvement d’essai invalide');
        previous = m.tMs;
    }
} for (const p of Object.values(t.preferences)) {
    if (!p || !['new', 'learning', 'mastered'].includes(p.status) || typeof p.preferred !== 'string' || !Array.isArray(p.custom) || p.custom.some(x => typeof x !== 'string'))
        throw Error('Préférence de cas invalide');
    parseAlg(p.preferred);
    p.custom.forEach(parseAlg);
} return t; }
//# sourceMappingURL=db.js.map