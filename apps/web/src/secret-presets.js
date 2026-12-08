import { appearanceDefaults, soundDefaults } from '../../../packages/storage/src/db.js';
import { ad_music, ad_wallpaper, mogbang_music, mogbang_wallpaper, rzizi_music, rzizi_wallpaper } from './secret-assets.js';
export function secretForName(name) { const key = name.trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return key === 'nebula' ? 'aurora' : key === 'rzizi' || key === 'ad' || key === 'mogbang' ? key : undefined; }
export function secretPreset(id) {
    const designs = {
        aurora: { name: 'Nébula', palette: 'violet', panelColor: '#25203e', timerFont: 'terminal' },
        rzizi: { name: 'Rzizi', palette: 'rose', panelColor: '#402039', timerFont: 'rounded', background: 'default', wallpaper: rzizi_wallpaper, music: rzizi_music, wallpaperOpacity: 100, panelOpacity: 76 },
        ad: { name: 'AD', palette: 'cobalt', panelColor: '#182740', timerFont: 'mono', background: 'default', wallpaper: ad_wallpaper, music: ad_music, wallpaperOpacity: 100, panelOpacity: 76 },
        mogbang: { name: 'mogbang', palette: 'violet', panelColor: '#241333', timerFont: 'humanist', background: 'default', wallpaper: mogbang_wallpaper, music: mogbang_music, wallpaperOpacity: 100, panelOpacity: 80 }
    };
    const { name, music = '', wallpaper = '', background = 'aurora', wallpaperOpacity = 55, panelOpacity = 72, ...design } = designs[id];
    return { id: 'secret-' + id, name, secret: id, theme: 'dark', appearance: { ...appearanceDefaults(), ...design, background, wallpaper, wallpaperOpacity, panelOpacity }, sounds: soundDefaults(), music };
}
// Migrate the former default colors, without overwriting user-customized presets.
export function migrateMogbang(settings) {
    const preset = settings.presets?.find(p => p.secret === 'mogbang');
    if (!preset || preset.appearance.palette !== 'amber' || preset.appearance.panelColor !== '#402a19')
        return false;
    const previous = preset.appearance;
    const active = Object.keys(previous).every(k => settings.appearance[k] === previous[k]);
    preset.appearance = { ...previous, palette: 'violet', panelColor: '#241333' };
    if (active)
        settings.appearance = { ...settings.appearance, palette: 'violet', panelColor: '#241333' };
    return true;
}
export function removeAppearancePreset(settings, id) {
    const preset = settings.presets?.find(p => p.id === id);
    if (!preset)
        return false;
    settings.presets = settings.presets.filter(p => p.id !== id);
    if (preset.secret && !settings.presets.some(p => p.secret === preset.secret))
        settings.unlocked = (settings.unlocked ?? []).filter(key => key !== preset.secret);
    return true;
}
//# sourceMappingURL=secret-presets.js.map