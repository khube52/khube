import { mountProgress } from './progress-chart.js';
import { discoverGanMac, GAN_MANUFACTURER_IDS, normalizeMac } from '../../../packages/devices/src/gan-discovery.js';
import { secretForName, secretPreset, migrateMogbang, removeAppearancePreset } from './secret-presets.js';
import { achievements, hasFlower, matchesCubeceptionSuffix } from '../../../packages/core/src/achievements.js';
import { playPresetMusic, stopPresetMusic } from './preset-music.js';
import { setFocusMotion } from './focus-motion.js';
import { renderGuide } from './guide-display.js';
import { analyzeSolve } from '../../../packages/core/src/solve-analysis.js';
import { LiveTps } from '../../../packages/core/src/live-tps.js';
import { updateClock } from './clock.js';
import { setupPlanner } from './route-planner.js';
import { mountSolveReport, mountLastSolveSummary } from './solve-report.js';
import { TrainingUI } from './training-ui.js';
import { applyAlg, inverse, isSolved, parseAlg, randomTurns, solved } from '../../../packages/core/src/cube.js';
import { average, effective, formatTime, sessionMoments, singleImprovement, Timer, Inspection } from '../../../packages/core/src/timer.js';
import { VirtualCube } from '../../../packages/devices/src/adapter.js';
import { LocalStore, defaults, validateSnapshot, exportCsv, appearanceDefaults, validateAppearance, soundDefaults, validateAudio } from '../../../packages/storage/src/db.js';
import { ganCipher, ganHistoryCommand, ganBatteryCommand, ganResetCommand, ganStateCommand, decodeGan4, GanOrientation } from '../../../packages/devices/src/gan4.js';
import { GanStream } from '../../../packages/devices/src/gan-stream.js';
import { CubeView } from './cube-view.js';
import { PhysicalSolve, replayStates } from '../../../packages/core/src/physical.js';
import { animatePanelToggle, movablePanels, interfaceMotion } from './panels.js';
import { recordFeedback } from './pb-feedback.js';
export function contrastAccent(hex, theme) { const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); const lum = (c) => c.map(v => { const x = v / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0); const base = theme === 'dark' ? [32, 39, 35] : [247, 246, 241]; const baseLum = lum(base); const contrast = (c) => { const l = lum(c); return (Math.max(l, baseLum) + .05) / (Math.min(l, baseLum) + .05); }; const target = theme === 'dark' ? 255 : 0; let color = rgb; for (let i = 1; i <= 20 && contrast(color) < 4.5; i++)
    color = rgb.map(v => Math.round(v + (target - v) * i / 20)); return '#' + color.map(v => v.toString(16).padStart(2, '0')).join(''); }
// WebP animation is signaled by bit 1 in the VP8X feature byte. GIF may contain multiple frames.
function isAnimatedWallpaper(data) { if (data.startsWith('data:image/gif;'))
    return true; if (!data.startsWith('data:image/webp;'))
    return false; try {
    const head = atob(data.split(',')[1].slice(0, 40));
    return head.slice(12, 16) === 'VP8X' && (head.charCodeAt(20) & 2) !== 0;
}
catch {
    return false;
} }
const glyphs = { timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>', training: '<path d="M3 9 12 4l9 5-9 5zM6 11v6l6 3 6-3v-6"/>', history: '<path d="M3 12a9 9 0 1 1 3 7M3 5v7h7M12 7v5l4 2"/>', stats: '<path d="M4 20V4m0 16h16M8 16v-4m5 4V7m5 9V4"/>', cube: '<path d="m12 3 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5m-9 5v8"/>', achievements: '<path d="M7 3h10v7a5 5 0 0 1-10 0V3zM7 5H3v3a5 5 0 0 0 5 5m9-8h4v3a5 5 0 0 1-5 5M12 15v5m-5 1h10"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>', bluetooth: '<path d="M7 6l10 12-5 4V2l5 4L7 18"/>', refresh: '<path d="M20 10a8 8 0 1 0-2 8M20 4v6h-6"/>', moon: '<path d="M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z"/>' };
const icon = (key) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[key] ?? ''}</svg>`;
const nav = [['timer', 'Chrono'], ['training', 'Entraînement'], ['history', 'Historique'], ['stats', 'Stats'], ['cube', 'Cube'], ['achievements', 'Succès'], ['settings', 'Réglages']];
const escape = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uuid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export async function mount(root, randomState) {
    root.innerHTML = `<div class="shell"><main><header><nav class="header-nav" aria-label="Navigation">${nav.map(([key, label]) => `<button data-nav="${key}" title="${label}" aria-label="${label}">${icon(key)}</button>`).join('')}</nav><div class="head-session"><label for="session">Session</label><select id="session" aria-label="Session"></select></div><div class="head-right"><button id="focus-toggle" class="icon-btn" type="button" aria-pressed="true" title="Mode focus : activé" aria-label="Mode focus"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="3"/></svg></button><button id="restore-windows" class="icon-btn" type="button" aria-label="Rétablir les fenêtres masquées" title="Rétablir les fenêtres masquées" hidden>▦</button><button id="theme" class="icon-btn" aria-label="Changer de thème">${icon('moon')}</button><span id="cube-battery" class="cube-battery" hidden role="status" aria-label="Batterie du cube inconnue"><svg viewBox="0 0 28 16" width="26" height="16" aria-hidden="true"><rect x="1" y="2" width="23" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="25" y="6" width="2" height="4" rx="1" fill="currentColor"/><rect id="cube-battery-fill" x="4" y="5" width="0" height="6" rx="1" fill="currentColor"/></svg><span id="cube-battery-level">—</span></span><button id="mark-solved" class="icon-btn" type="button" title="Marquer le cube comme résolu" aria-label="Marquer le cube comme résolu" hidden>${icon('refresh')}</button><button id="device" class="device" aria-label="Connexion Bluetooth" title="Connexion Bluetooth">${icon('bluetooth')}</button></div></header><div id="notice" role="status" aria-live="polite"></div><div id="pb-feedback" class="pb-feedback" role="status" aria-live="polite" hidden><span class="pb-star" aria-hidden="true">✦</span><div class="pb-copy"><small>RECORD PERSONNEL</small><strong>Nouveau record personnel !</strong><p id="pb-message"></p></div><button id="pb-dismiss" type="button" class="icon-btn" aria-label="Fermer la notification">×</button></div><section id="page-timer" class="page timer-page"><div class="scramble-block"><div class="eyebrow scramble-caption"><span id="scramble-kind" hidden></span><label class="chrono-inspection" title="Inspection de 15 secondes"><input id="chrono-inspection" type="checkbox" aria-label="Inspection de 15 secondes"><span class="inspection-chip" aria-hidden="true">${icon('timer')}<span>15s</span></span></label></div><div class="scramble-line"><p id="scramble">Chargement…</p><button id="new-scramble" class="icon-btn" title="Nouveau mélange" aria-label="Nouveau mélange">${icon('refresh')}</button></div></div><div class="timer-layout"><div class="timer-center"><div class="stage"><div id="cube-main"></div><div class="view-switch"><button type="button" data-cube-mode="3d" aria-pressed="true">3D</button><button type="button" data-cube-mode="2d" aria-pressed="false">2D</button><button id="reset-view" title="Recentrer" aria-label="Recentrer le cube">↺</button></div></div><div class="clock-block"><div id="pb-inline-mobile" class="inline-pb" role="status" hidden></div><div id="clock" class="clock" aria-live="off">0.00</div><div id="hold-indicator" class="hold-indicator" role="status" hidden></div><div id="timer-status" class="timer-status">Prêt à résoudre</div><div class="timer-actions"><button id="virtual-mode" class="secondary" aria-pressed="false">Mode virtuel</button><button id="connected-recenter" class="text-btn" title="Blanc dessus, vert devant : recentrer le gyroscope" aria-label="Recentrer le cube connecté" hidden disabled>↺ Recentrer</button><button id="last-solve-mobile" type="button" class="text-btn" disabled>Dernière résolution ↗</button></div><p class="hint" id="timer-hint">Espace pour démarrer / arrêter</p></div><div class="move-panel" id="move-panel" hidden><div id="move-buttons"></div><p class="hint">U R F D L B M · Maj pour inverse · Alt pour double</p></div></div><aside class="timer-rail" aria-label="Repères du chrono"><div id="metrics-widget" class="rail-shell stat-widget"><div class="rail-head"><span>Repères</span><button id="metrics-drag" class="drag-handle" type="button" title="Déplacer les repères (ou flèches du clavier)" aria-label="Déplacer les repères">⠿</button><button id="rail-toggle" class="icon-btn" aria-expanded="true" aria-label="Réduire les repères">−</button></div><div id="rail-content"><div class="rail-content-inner"><div class="rail-metrics"><article class="metric-card"><span>ao5</span><strong id="metric-ao5">—</strong></article><article class="metric-card"><span>ao12</span><strong id="metric-ao12">—</strong></article><article class="metric-card"><span>PB single</span><strong id="metric-pb">—</strong></article><article class="metric-card"><span>Moyenne</span><strong id="metric-mean">—</strong></article><article class="metric-card"><span>Écart-type</span><strong id="metric-sd">—</strong></article></div><div class="last-line" id="last-line"></div></div></div></div><section id="recent-widget" class="stat-widget recent-widget" aria-label="Cinq dernières résolutions de la session"><div class="rail-head"><span>5 derniers temps</span><button id="recent-drag" class="drag-handle" type="button" title="Déplacer les temps (ou flèches du clavier)" aria-label="Déplacer les cinq derniers temps">⠿</button><button id="recent-toggle" class="icon-btn" type="button" aria-expanded="true" aria-label="Réduire les derniers temps">−</button></div><div id="recent-content" class="recent-content"><ol id="recent-times" class="recent-times"></ol></div></section></aside></div><aside id="last-solve-widget" class="stat-widget last-solve-widget" aria-label="Dernière résolution"><div class="rail-head"><span>Dernière résolution</span><button id="last-solve-drag" class="drag-handle" type="button" aria-label="Déplacer la dernière résolution" title="Déplacer la fenêtre (ou flèches du clavier)">⠿</button><button id="last-solve-toggle" class="icon-btn" type="button" aria-expanded="true" aria-controls="last-solve-content" aria-label="Réduire la dernière résolution">−</button></div><div id="last-solve-content"><div id="pb-inline-web" class="inline-pb" role="status" hidden></div><div id="last-solve-summary"></div><div class="last-solve-actions"><button id="last-solve-delete" type="button" class="text-btn danger" title="Supprimer le dernier temps" aria-label="Supprimer le dernier temps" disabled>⌫ Supprimer</button><button id="last-solve-open" type="button" class="text-btn" disabled>Détails ↗</button></div></div></aside><div id="instant-tps" class="instant-tps" hidden aria-label="TPS instantané sur deux secondes"><strong id="free-tps">—</strong><span> TPS</span></div></section><section id="page-training" class="page content-page" hidden></section><section id="page-history" class="page content-page" hidden><div class="section-top"><div><p class="eyebrow">TES RÉSOLUTIONS</p><h1>Historique</h1></div><button id="history-export" class="secondary">CSV</button></div><div class="table-scroll"><table><thead><tr><th>Date</th><th>Temps</th><th>Mélange</th><th>Actions</th></tr></thead><tbody id="history-body"></tbody></table></div><div id="history-detail" class="panel" hidden></div></section><section id="page-stats" class="page content-page" hidden><p class="eyebrow">PROGRESSION</p><div class="section-top stats-heading"><h1>Statistiques</h1><button id="stats-import" type="button" class="secondary">Importer mes données (JSON)</button></div><div id="all-stats" class="category-grid"></div><div class="panel graph progress-card"><h2>Évolution des résolutions</h2><div id="chart"></div></div><div class="panel graph distribution-card"><h2>Répartition des temps</h2><div id="histogram"></div></div></section><section id="page-cube" class="page content-page" hidden><p class="eyebrow">PÉRIPHÉRIQUES</p><h1>Cube</h1><div class="panel device-panel"><h2>GAN i4 Maglev UV</h2><p class="muted">Connexion expérimentale Gen4 : visualisation des états et du gyroscope, avec chronométrage physique expérimental.</p><label for="gan-mac">Adresse MAC (facultative, stockée localement)</label><p class="hint">Détection automatique à la connexion si le système le permet. Sinon, indique la MAC du cube ici.</p><input id="gan-mac" placeholder="AA:BB:CC:DD:EE:FF" autocomplete="off" spellcheck="false"><button id="ble-scan" class="primary">Connecter / tester BLE</button><button id="ble-disconnect" class="secondary">Déconnecter</button><label class="cube-model-setting" for="cube-model">Modèle 3D <select id="cube-model"><option value="classic">Classique · noir</option><option value="transparent">Cristal · transparent</option><option value="white">Blanc</option><option value="stickerless">Stickerless · speedcube arrondi</option><option value="ceramic">Céramique</option><option value="frost">Frost</option><option value="orbit">Orbit</option></select></label><label class="cube-gloss-setting"><input id="cube-gloss" type="checkbox"> Finition UV brillante</label><p class="hint">Reflets brillants sur les pièces, indépendamment du modèle choisi.</p><div class="gan-live-column"><div id="gan-preview"></div><div class="view-switch gan-view-switch" aria-label="Vue du GAN"><button type="button" data-cube-mode="3d" aria-pressed="true">3D</button><button type="button" data-cube-mode="2d" aria-pressed="false">2D</button></div><p id="gan-status" role="status">En attente de connexion.</p><p id="gan-moves" class="muted"></p><button id="gan-recenter" class="secondary">Recentrer orientation</button><p class="hint">Tiens le cube immobile, blanc dessus, vert devant, puis recentre. La rotation se fait ensuite dans ce référentiel.</p></div><div class="gan-log-column"><pre id="ble-log" aria-live="polite">En attente.</pre><button id="copy-log" class="secondary">Copier le journal</button></div></div><div class="panel"><h2>Orientation 3D</h2><p class="muted">Simulation du flux gyroscope (quaternion normalisé). Le référentiel matériel sera calibré en phase 2.</p><label for="gyro">Rotation simulée autour de Y</label><input id="gyro" type="range" min="-180" max="180" value="0"><button id="gyro-test" class="secondary">Envoyer au cube 3D</button></div></section><section id="page-achievements" class="page content-page" hidden><p class="eyebrow">OBJECTIFS PERSONNELS</p><h1>Succès</h1><p class="muted">Les étapes franchies au fil de tes résolutions.</p><div id="achievement-progress" class="achievement-progress"></div><div id="achievement-list" class="achievement-grid"></div></section><section id="page-settings" class="page content-page" hidden><p class="eyebrow">PERSONNALISATION</p><h1>Réglages</h1><div class="panel"><h2>Chronomètre</h2><label class="inspection-setting"><input id="inspection-enabled" type="checkbox"> Inspection de 15 secondes</label><p class="hint">+2 à partir de 15 s, DNF à partir de 17 s. En manuel, le premier appui lance l’inspection, le deuxième lance le chrono. En virtuel ou connecté, l’inspection débute quand le mélange est prêt.</p><div class="mobile-hold-setting"><label class="inspection-setting"><input id="mobile-hold-to-start" type="checkbox"> Appui prolongé pour démarrer</label><p class="hint">Chrono manuel : maintiens l’écran 0,5 s, puis relâche lorsque le temps devient vert. L’arrêt reste immédiat.</p><label class="inspection-setting"><input id="mobile-hide-cube" type="checkbox"> Masquer le cube sur le chrono mobile</label><p class="hint">Le temps reste centré, le suivi du cube connecté continue.</p></div><label class="inspection-setting"><input id="slice-scrambles" type="checkbox"> Mélanges d’entraînement avec M (non WCA)</label><p class="hint">Option pour le chrono manuel et virtuel. Le GAN utilise des mélanges de faces compatibles avec son suivi.</p><label class="inspection-setting"><input id="instant-tps-enabled" type="checkbox"> Compteur TPS instantané en bas à droite</label><button id="restore-windows-settings" type="button" class="secondary">Rétablir toutes les fenêtres</button></div><div class="panel appearance-panel"><h2>Apparence</h2><p class="muted">Personnalise le chrono sans modifier tes résolutions. Les choix sont enregistrés sur cet appareil.</p><div class="palette-picker"><label for="palette">Palette de l’interface</label><select id="palette"><option value="sage">Sauge</option><option value="ocean">Océan</option><option value="lavender">Lavande</option><option value="terracotta">Terracotta</option><option value="graphite">Graphite</option><option value="rose">Rose poudré</option><option value="emerald">Émeraude</option><option value="cobalt">Cobalt</option><option value="violet">Violet</option><option value="coral">Corail</option><option value="amber">Ambre</option><option value="teal">Turquoise</option><option value="custom">Personnalisée</option></select><div class="palette-swatches" aria-label="Palettes"><button type="button" class="palette-swatch" data-palette="sage" aria-label="Sauge" title="Sauge" aria-pressed="false" style="--swatch:#21a76a"></button><button type="button" class="palette-swatch" data-palette="ocean" aria-label="Océan" title="Océan" aria-pressed="false" style="--swatch:#168ee8"></button><button type="button" class="palette-swatch" data-palette="lavender" aria-label="Lavande" title="Lavande" aria-pressed="false" style="--swatch:#a66cff"></button><button type="button" class="palette-swatch" data-palette="terracotta" aria-label="Terracotta" title="Terracotta" aria-pressed="false" style="--swatch:#ff793d"></button><button type="button" class="palette-swatch" data-palette="graphite" aria-label="Graphite" title="Graphite" aria-pressed="false" style="--swatch:#64748b"></button><button type="button" class="palette-swatch" data-palette="rose" aria-label="Rose poudré" title="Rose poudré" aria-pressed="false" style="--swatch:#f04492"></button><button type="button" class="palette-swatch" data-palette="emerald" aria-label="Émeraude" title="Émeraude" aria-pressed="false" style="--swatch:#00bf83"></button><button type="button" class="palette-swatch" data-palette="cobalt" aria-label="Cobalt" title="Cobalt" aria-pressed="false" style="--swatch:#345dff"></button><button type="button" class="palette-swatch" data-palette="violet" aria-label="Violet" title="Violet" aria-pressed="false" style="--swatch:#9439fa"></button><button type="button" class="palette-swatch" data-palette="coral" aria-label="Corail" title="Corail" aria-pressed="false" style="--swatch:#ff525d"></button><button type="button" class="palette-swatch" data-palette="amber" aria-label="Ambre" title="Ambre" aria-pressed="false" style="--swatch:#ffb000"></button><button type="button" class="palette-swatch" data-palette="teal" aria-label="Turquoise" title="Turquoise" aria-pressed="false" style="--swatch:#00b8c5"></button></div><label class="custom-accent-label" for="custom-accent">Couleur d’accent personnalisée <input id="custom-accent" type="color"></label><p class="hint">Couleur des accents, indépendante du fond et du thème clair/sombre. Le contraste est ajusté automatiquement.</p></div><div class="appearance-grid"><label>Police de l’interface<select id="ui-font"><option value="mono">Monospace</option><option value="tech">Tech — géométrique</option><option value="racing">Racing — condensée</option></select></label><label>Police du chrono<select id="timer-font"><option value="mono">Monospace</option><option value="tech">Tech — géométrique</option><option value="racing">Racing — condensée</option><option value="digital">LCD — segments</option></select></label><label>Fond d’écran<select id="background"><option value="default">Ivoire / charbon</option><option value="paper">Papier</option><option value="mist">Bleu brume</option><option value="sand">Sable doré</option><option value="slate">Ardoise</option><option value="mint">Menthe</option><option value="aqua">Lagon</option><option value="lilac">Lilas</option><option value="peach">Pêche</option><option value="blush">Rose quartz</option><option value="lemon">Citron doux</option><option value="aurora">Aurore animée</option><option value="custom">Couleur personnalisée</option></select></label><label>Couleur personnalisée<input id="custom-color" type="color"></label><div class="pb-audio-settings"><label>Son de record personnel <input id="pb-sound-file" type="file" accept="audio/*"></label><p class="hint" id="pb-sound-status">Son de victoire intégré · importe ton fichier audio (1 Mio max.)</p><div class="button-row"><button id="pb-sound-preview" type="button" class="secondary">Tester la célébration</button><button id="completion-preview" type="button" class="secondary">Tester la fin du solve</button><button id="pb-sound-reset" type="button" class="text-btn">Son PB par défaut</button><label>Son de fin de résolution <input id="completion-sound-file" type="file" accept="audio/*"></label><span id="completion-sound-status" class="hint"></span><button id="completion-sound-reset" type="button" class="text-btn">Son de fin par défaut</button></div></div><label>Couleur des fenêtres<input id="panel-color" type="color"></label><button id="panel-color-reset" class="secondary" type="button">Couleur du thème</button><label>Opacité des fenêtres <output id="panel-opacity-value"></output><input id="panel-opacity" type="range" min="0" max="100" step="1"></label><label>Animations de l’interface<select id="panel-motion"><option value="on">Activées</option><option value="off">Désactivées</option><option value="auto">Automatiques</option></select></label><label>Animations du cube<select id="cube-motion"><option value="on">Activées</option><option value="off">Désactivées</option></select></label><label>Taille du cube <output id="cube-scale-value"></output><input id="cube-scale" type="range" min="75" max="125" step="5"></label><label>Taille du chrono <output id="timer-scale-value"></output><input id="timer-scale" type="range" min="75" max="125" step="5"></label><label>Image de fond (PNG, JPEG, WebP, GIF animé · 2 Mio max)<input id="wallpaper" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label><label>Opacité de l’image / aurore <output id="wallpaper-opacity-value"></output><input id="wallpaper-opacity" type="range" min="0" max="100" step="1"></label><label>Flou du fond d’écran <output id="wallpaper-blur-value"></output><input id="wallpaper-blur" type="range" min="0" max="100" step="1"></label></div><div class="appearance-preview"><span class="muted">Aperçu du chrono</span><div class="clock sample-clock">12.48</div></div><div class="button-row"><button id="remove-wallpaper" class="secondary">Retirer l’image</button><button id="reset-appearance" class="secondary">Réinitialiser l’apparence</button><button id="reset-panel-positions" class="secondary">Réinitialiser la position et la taille des panneaux</button></div></div><div class="panel"><h2>Presets d’apparence</h2><form id="preset-form"><input id="preset-name" maxlength="60" placeholder="Nom du preset" required><button class="primary">Enregistrer le preset</button></form><p class="hint">Enregistre les couleurs, opacités, polices, fond et effets sonores actuels. Pour un preset secret débloqué, tu peux remplacer son apparence et choisir sa musique locale (12 Mio max.).</p><div id="preset-list" class="manage-list"></div><button id="preset-stop-music" class="text-btn">Couper la musique</button></div><div class="panel"><h2>Sessions</h2><form id="session-form"><input id="session-name" maxlength="60" placeholder="Nom de la session" required><button class="primary">Créer</button></form><div id="session-list" class="manage-list"></div></div><div class="panel"><h2>Données locales</h2><p class="muted">Les données restent dans ce navigateur. Fais régulièrement une sauvegarde JSON.</p><div class="button-row"><button id="json-export" class="secondary">Exporter JSON</button><button id="csv-export" class="secondary">Exporter CSV</button><label class="secondary file-label">Importer JSON<input id="json-import" type="file" accept=".json,application/json"></label><button id="persist" class="secondary">Stockage persistant</button></div></div><div class="panel"><h2>À propos</h2><p>Tracube 0.4.24 · MIT · français</p><p class="muted">Phase 4 — Chrono connecté, entraînement CFOP et application installable. Validation matérielle et mobile en cours.</p></div></section></main></div>`;
    const $ = (id) => root.querySelector('#' + id);
    const shell = root.querySelector('.shell');
    shell.insertAdjacentHTML('beforeend', "<dialog id=\"solve-detail-dialog\" aria-labelledby=\"solve-detail-title\"><div class=\"solve-dialog-head\"><h2 id=\"solve-detail-title\">Détails du solve</h2><button id=\"solve-detail-close\" type=\"button\" class=\"text-btn\" aria-label=\"Fermer\">×</button></div><div id=\"solve-dialog-content\"></div></dialog>");
    const toast = document.createElement('button');
    toast.type = 'button';
    toast.id = 'achievement-toast';
    toast.className = 'achievement-toast';
    toast.hidden = true;
    toast.setAttribute('aria-label', 'Fermer la notification de succès');
    toast.innerHTML = '<span class="achievement-toast-icon" aria-hidden="true">★</span><span class="achievement-toast-copy" role="status" aria-live="polite"><span>Succès débloqué</span><strong></strong><small></small></span><span class="achievement-toast-close" aria-hidden="true">×</span>';
    shell.append(toast);
    let railCollapsed = false, recentCollapsed = false, lastSolveCollapsed = false;
    try {
        railCollapsed = localStorage.getItem('khube.railCollapsed') === 'true';
        recentCollapsed = localStorage.getItem('khube.recentCollapsed') === 'true';
        lastSolveCollapsed = localStorage.getItem('tracube.lastSolveCollapsed') === 'true';
    }
    catch { }
    const mobileQuery = matchMedia('(max-width:720px)');
    const header = shell.querySelector('header'), navigation = shell.querySelector('.header-nav');
    const mobileSecondary = document.createElement('nav');
    mobileSecondary.className = 'mobile-secondary';
    mobileSecondary.setAttribute('aria-label', 'Réglages et succès');
    mobileSecondary.hidden = true;
    header.prepend(mobileSecondary);
    const logo = document.createElement('img');
    logo.className = 'tracube-mark';
    logo.src = './tracube-logo.svg?v=0.4.24';
    logo.alt = 'Tracube';
    logo.width = 28;
    logo.height = 28;
    const navButtons = Array.from(navigation.querySelectorAll('[data-nav]'));
    navButtons.forEach(b => b.dataset.label = b.getAttribute('aria-label') ?? '');
    const layoutMobile = () => { if (mobileQuery.matches) {
        shell.append(navigation);
        for (const b of navButtons.slice(5))
            mobileSecondary.append(b);
        navButtons.find(b => b.dataset.nav === 'cube').hidden = true;
        mobileSecondary.prepend(logo);
        mobileSecondary.hidden = false;
    }
    else {
        header.insertBefore(navigation, header.querySelector('.head-session'));
        for (const b of navButtons) {
            b.hidden = false;
            navigation.append(b);
        }
        navigation.prepend(logo);
        mobileSecondary.hidden = true;
    } };
    layoutMobile();
    mobileQuery.addEventListener('change', layoutMobile);
    let touchMarker, touchTimeout = 0;
    const showTouch = (event) => { if (!mobileQuery.matches || event.pointerType !== 'touch' || !event.isPrimary || shell.dataset.page !== 'timer')
        return; touchMarker?.remove(); clearTimeout(touchTimeout); const dot = document.createElement('span'); dot.className = 'chrono-touch'; dot.setAttribute('aria-hidden', 'true'); dot.style.left = event.clientX + 'px'; dot.style.top = event.clientY + 'px'; document.body.append(dot); touchMarker = dot; touchTimeout = window.setTimeout(() => { dot.remove(); if (touchMarker === dot)
        touchMarker = undefined; }, 360); };
    $('page-timer').addEventListener('pointerdown', showTouch, { passive: true });
    let touchGesture = null;
    let holdTimeout = 0;
    const holdDelay = 500;
    const clearHold = () => { clearTimeout(holdTimeout); holdTimeout = 0; delete $('page-timer').dataset.hold; $('hold-indicator').hidden = true; $('hold-indicator').textContent = ''; };
    const cancelGesture = () => { touchGesture = null; clearHold(); };
    let recordOrigin = null;
    const manualReady = () => mode === 'manual' && ['ready', 'finished'].includes(timer.state);
    const gestureStart = (e) => {
        if (e.pointerType !== 'touch' || e.button !== 0 || busy || (page !== 'timer' && page !== 'training') || $('solve-detail-dialog').open || !(e.target instanceof Element))
            return;
        if (page === 'training' && !training?.canTouch())
            return;
        const control = e.target.closest('button,input,select,textarea,a,label,summary,[contenteditable],dialog');
        const stopping = page === 'training' ? !!training?.running() : mode === 'gan' ? ['running', 'confirming'].includes(physical.phase) : timer.state === 'running';
        if (control && !(stopping && page === 'timer' && mode === 'manual' && control.matches('button:disabled,select:disabled')))
            return;
        if (!e.isPrimary && !stopping)
            return;
        cancelGesture();
        const now = performance.now();
        if (stopping) {
            if (page === 'timer') {
                recordOrigin = { x: e.clientX, y: e.clientY };
                toggle(now);
            }
            else
                training?.touch(now);
            return;
        }
        const hold = page === 'timer' && mobileQuery.matches && !!snapshot.settings.mobileHoldToStart && manualReady() && (!snapshot.settings.inspectionEnabled || inspection.active);
        touchGesture = { id: e.pointerId, x: e.clientX, y: e.clientY, at: now, moved: false, page, hold, mode };
        if (hold) {
            const current = touchGesture;
            $('page-timer').dataset.hold = 'waiting';
            $('hold-indicator').hidden = false;
            $('hold-indicator').textContent = 'Maintiens…';
            holdTimeout = window.setTimeout(() => { if (touchGesture !== current || current.moved || page !== 'timer' || !manualReady() || busy)
                return; $('page-timer').dataset.hold = 'ready'; $('hold-indicator').textContent = 'Relâche pour démarrer'; }, holdDelay);
        }
    };
    const gestureMove = (e) => { if (touchGesture?.id === e.pointerId && Math.hypot(e.clientX - touchGesture.x, e.clientY - touchGesture.y) > 12) {
        touchGesture.moved = true;
        clearHold();
    } };
    const gestureEnd = (e) => { const g = touchGesture; if (!g || g.id !== e.pointerId)
        return; cancelGesture(); if (e.type === 'pointercancel' || g.moved || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 12)
        return; if (page !== g.page)
        return; const at = performance.now(); if (page === 'timer' && g.mode !== mode)
        return; if (g.hold && (at - g.at < holdDelay || !manualReady() || busy))
        return; if (page === 'timer')
        toggle(at, true);
    else if (page === 'training')
        training?.touch(at); };
    const suppressTimerMenu = (e) => { if (mobileQuery.matches && e.target instanceof Element && e.target.closest('#page-timer') && !e.target.closest('input,select,textarea,button,a'))
        e.preventDefault(); };
    shell.addEventListener('contextmenu', suppressTimerMenu);
    window.addEventListener('pointermove', gestureMove, true);
    window.addEventListener('pointerup', gestureEnd, true);
    window.addEventListener('pointercancel', gestureEnd, true);
    window.addEventListener('blur', cancelGesture);
    const cancelHiddenGesture = () => { if (document.hidden)
        cancelGesture(); };
    document.addEventListener('visibilitychange', cancelHiddenGesture);
    const railPanel = $('rail-content'), recentPanel = $('recent-content'), lastSolvePanel = $('last-solve-content');
    const layout = () => { shell.classList.toggle('rail-collapsed', railCollapsed); shell.classList.toggle('recent-collapsed', recentCollapsed); for (const [el, id, closed, label] of [[railPanel, 'rail-toggle', railCollapsed, 'les repères'], [recentPanel, 'recent-toggle', recentCollapsed, 'les derniers temps']]) {
        el.inert = closed;
        el.setAttribute('aria-hidden', String(closed));
        $(id).textContent = closed ? '+' : '−';
        $(id).setAttribute('aria-expanded', String(!closed));
        $(id).setAttribute('aria-label', (closed ? 'Développer ' : 'Réduire ') + label);
    } };
    layout();
    const persist = (key, value) => { try {
        localStorage.setItem(key, String(value));
    }
    catch { } };
    const layoutLastSolve = () => { lastSolvePanel.hidden = lastSolveCollapsed; lastSolvePanel.inert = lastSolveCollapsed; lastSolvePanel.setAttribute('aria-hidden', String(lastSolveCollapsed)); $('last-solve-toggle').textContent = lastSolveCollapsed ? '+' : '−'; $('last-solve-toggle').setAttribute('aria-expanded', String(!lastSolveCollapsed)); $('last-solve-toggle').setAttribute('aria-label', (lastSolveCollapsed ? 'Développer ' : 'Réduire ') + 'la dernière résolution'); };
    layoutLastSolve();
    $('last-solve-toggle').onclick = () => { animatePanelToggle($('last-solve-widget'), lastSolvePanel, () => { lastSolveCollapsed = !lastSolveCollapsed; layoutLastSolve(); }); persist('tracube.lastSolveCollapsed', lastSolveCollapsed); };
    $('rail-toggle').onclick = () => { animatePanelToggle($('metrics-widget'), railPanel, () => { railCollapsed = !railCollapsed; layout(); }); persist('khube.railCollapsed', railCollapsed); };
    $('recent-toggle').onclick = () => { animatePanelToggle($('recent-widget'), recentPanel, () => { recentCollapsed = !recentCollapsed; layout(); }); persist('khube.recentCollapsed', recentCollapsed); };
    const timer = new Timer(), inspection = new Inspection(), adapter = new VirtualCube(), view = new CubeView($('cube-main')), monitor = new CubeView($('gan-preview'), { baseRx: -15, baseRy: 0 });
    let snapshot = defaults(), store = new LocalStore();
    let solvePenalty = 'none';
    let nextManual = null, nextGeneration = 0;
    let scramble = [], scrambleKind = 'random-turns', mode = 'manual', page = 'timer', busy = false, frame = 0, activeSession = 'main', writeQueue = Promise.resolve(), disposed = false;
    const freeTps = new LiveTps();
    const freeRate = (now) => { if (mode !== "virtual" && (!connected || !ganState))
        return "—"; const r = freeTps.read(now); return (r.estimated ? "≈ " : "") + r.rate.toFixed(2); };
    let training = null;
    const physical = new PhysicalSolve();
    let connected = false;
    let ganState = null, ganQ = null;
    let replayFrame = 0;
    const stopReplay = () => { cancelAnimationFrame(replayFrame); replayFrame = 0; root.querySelectorAll('.replay-play').forEach(b => b.textContent = 'Lire'); };
    const locked = () => timer.state === 'running' || mode === 'gan' && ['running', 'confirming'].includes(physical.phase) || !!training?.running();
    const notice = (message) => { $('notice').textContent = message; };
    try {
        snapshot = await store.open();
    }
    catch (e) {
        store = null;
        notice('Stockage indisponible : les données de cette session restent en mémoire. ' + String(e));
    }
    // Journal this single toggle synchronously until the IndexedDB transaction commits.
    // An immediate refresh must not discard the user's last explicit choice.
    const holdJournalKey = 'tracube.mobileHoldPending.v1';
    let recoveredHold = false;
    const readHoldJournal = () => { try {
        const raw = localStorage.getItem(holdJournalKey);
        if (!raw)
            return null;
        const p = JSON.parse(raw);
        return typeof p.value === 'boolean' && typeof p.id === 'string' ? { raw, value: p.value } : null;
    }
    catch {
        return null;
    } };
    const pendingHold = readHoldJournal();
    if (pendingHold) {
        snapshot.settings.mobileHoldToStart = pendingHold.value;
        recoveredHold = true;
    }
    const saves = () => { const copy = structuredClone(snapshot), journal = readHoldJournal(); writeQueue = writeQueue.then(async () => { if (!store)
        return; await store.save(copy); if (journal && copy.settings.mobileHoldToStart === journal.value)
        try {
            if (localStorage.getItem(holdJournalKey) === journal.raw)
                localStorage.removeItem(holdJournalKey);
        }
        catch { } }).catch(e => notice('Échec de sauvegarde : ' + String(e))); return writeQueue; };
    if (recoveredHold)
        void saves();
    if (migrateMogbang(snapshot.settings))
        void saves();
    let focusEnabled = true;
    try {
        focusEnabled = localStorage.getItem('khube.focus') !== 'false';
    }
    catch { }
    const focusButton = $('focus-toggle');
    const syncFocus = () => { const tr = $('training-detail'); const tp = $('page-training'); const engaged = page === 'timer' ? (mode === 'gan' ? !!ganState && !busy && ['ready', 'running', 'confirming'].includes(physical.phase) : !busy && (inspection.active || timer.state === 'running' || mode === 'virtual' && timer.state === 'ready')) : page === 'training' && tp.dataset.detail === 'true' && !!tr && (tr.dataset.mode === 'manual' ? tr.dataset.phase === 'running' : ['ready', 'running', 'confirming'].includes(tr.dataset.phase ?? '')); const active = focusEnabled && engaged; setFocusMotion(shell, active); if (navigation.inert !== active)
        navigation.inert = active; if (mobileSecondary.inert !== active)
        mobileSecondary.inert = active; const railHidden = railCollapsed || active; if (railPanel.inert !== railHidden)
        railPanel.inert = railHidden; railPanel.setAttribute('aria-hidden', String(railHidden)); };
    const updateFocusButton = () => { focusButton.setAttribute('aria-pressed', String(focusEnabled)); focusButton.title = 'Mode focus : ' + (focusEnabled ? 'activé' : 'désactivé'); };
    updateFocusButton();
    focusButton.onclick = () => { focusEnabled = !focusEnabled; try {
        localStorage.setItem('khube.focus', String(focusEnabled));
    }
    catch { } updateFocusButton(); syncFocus(); };
    const feedback = recordFeedback(root, $('pb-feedback'), $('pb-message'), $('pb-dismiss'));
    if (!snapshot.settings.sounds)
        snapshot.settings.sounds = feedback.getSounds();
    else
        feedback.setSounds(snapshot.settings.sounds);
    const planner = setupPlanner(() => mode === 'gan' && page !== 'training' && ganState && !busy ? { run: physical, state: ganState } : null, () => renderTimer());
    const soundStatus = () => { $('pb-sound-status').textContent = feedback.hasCustom() ? 'Son personnel enregistré.' : 'Son de victoire intégré · 1 Mio max.'; $('completion-sound-status').textContent = feedback.getSounds().completion ? 'Son personnel enregistré.' : 'Carillon intégré · 1 Mio max.'; };
    soundStatus();
    for (const kind of ['pb', 'completion']) {
        $(kind + '-sound-file').onchange = async (e) => { const input = e.target, file = input.files?.[0]; if (!file)
            return; try {
            await feedback.importSound(file, kind);
            snapshot.settings.sounds = feedback.getSounds();
            soundStatus();
            void saves();
            notice('Effet sonore enregistré.');
        }
        catch (error) {
            notice(String(error));
        } input.value = ''; };
        $(kind + '-sound-reset').onclick = () => { feedback.resetSound(kind); snapshot.settings.sounds = feedback.getSounds(); soundStatus(); void saves(); };
    }
    $('pb-sound-preview').onclick = () => feedback.preview();
    $('completion-preview').onclick = () => feedback.complete();
    const applyPreset = (p) => { stopPresetMusic(); snapshot.settings.appearance = structuredClone(p.appearance); snapshot.settings.theme = p.theme; snapshot.settings.sounds = structuredClone(p.sounds ?? soundDefaults()); applySettings(); if (p.secret || p.music)
        playPresetMusic(p.music, p.secret === 'aurora'); };
    const achievementQueue = [];
    let achievementTimer = 0, achievementPrimed = false;
    const announced = new Set();
    try {
        const saved = JSON.parse(localStorage.getItem('tracube.achievementAnnounced') ?? '[]');
        if (Array.isArray(saved))
            for (const id of saved)
                if (typeof id === 'string')
                    announced.add(id);
    }
    catch { }
    const dismissAchievement = () => { if (toast.hidden)
        return; clearTimeout(achievementTimer); achievementTimer = 0; toast.getAnimations().forEach(a => a.cancel()); toast.hidden = true; showAchievement(); };
    const showAchievement = () => { if (achievementTimer || !achievementQueue.length)
        return; const a = achievementQueue.shift(); toast.querySelector('strong').textContent = a.name; toast.querySelector('small').textContent = a.description; toast.hidden = false; if (interfaceMotion())
        toast.animate([{ transform: 'translateX(110%)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.15,.85,.25,1)' }); achievementTimer = window.setTimeout(dismissAchievement, 4400); };
    toast.onclick = e => { e.stopPropagation(); dismissAchievement(); };
    const renderAchievements = () => { const list = achievements(snapshot.solves, snapshot.training, snapshot.settings.achievementEvents); const unlocked = list.filter(a => a.unlocked).length; const percent = Math.round(100 * unlocked / list.length); $('achievement-progress').innerHTML = `<div><strong>${unlocked} / ${list.length}</strong><span>Succès débloqués · ${percent} %</span></div><progress value="${unlocked}" max="${list.length}" aria-label="Progression des succès"></progress>`; for (const a of list)
        if (a.unlocked && !announced.has(a.id)) {
            announced.add(a.id);
            if (achievementPrimed)
                achievementQueue.push({ name: a.name, description: a.description });
        } achievementPrimed = true; try {
        localStorage.setItem('tracube.achievementAnnounced', JSON.stringify([...announced]));
    }
    catch { } showAchievement(); $('achievement-list').innerHTML = list.map(a => { const hidden = 'hidden' in a && a.hidden && !a.unlocked; const rarity = a.rarity; const rarityName = { common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' }[rarity]; const symbol = hidden ? '?' : a.id.startsWith('sub') || a.id === 'first' ? icon('timer') : a.id.startsWith('solves') ? icon('stats') : a.id === 'majorant' || a.id === 'gan-master' ? icon('training') : icon('achievements'); return `<article class="panel achievement-card ${a.unlocked ? 'earned' : ''}" data-rarity="${rarity}"><span class="achievement-icon" aria-hidden="true">${symbol}</span><div class="achievement-copy"><h2>${escape(hidden ? 'Succès caché' : a.name)}</h2><p>${escape(hidden ? 'Les conditions seront révélées au déblocage.' : a.description)}</p><small>${a.unlocked ? (a.date ? 'Obtenu le ' + escape(new Date(a.date).toLocaleDateString('fr-FR')) : 'Obtenu') : 'Verrouillé'}</small></div><span class="achievement-rarity">${rarityName}</span></article>`; }).join(''); };
    const recentPatternMoves = [];
    const observeMove = (state, move) => { recentPatternMoves.push(move); if (recentPatternMoves.length > 48)
        recentPatternMoves.shift(); const events = snapshot.settings.achievementEvents ?? (snapshot.settings.achievementEvents = {}); let changed = false; const now = new Date().toISOString(); if (!events.flower && hasFlower(state)) {
        events.flower = now;
        changed = true;
    } if (!events.cubeception && matchesCubeceptionSuffix(recentPatternMoves)) {
        events.cubeception = now;
        changed = true;
    } if (changed) {
        renderAchievements();
        void saves();
    } };
    let lastMobileSolveId;
    const mobilePenalties = document.createElement('div');
    mobilePenalties.id = 'mobile-penalties';
    mobilePenalties.hidden = true;
    mobilePenalties.setAttribute('aria-label', 'Pénalité du dernier temps');
    mobilePenalties.innerHTML = '<button type="button" data-mobile-penalty="+2" title="Pénalité +2 secondes" aria-label="Pénalité +2 secondes" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8m-4-4h8"/></svg></button><button type="button" data-mobile-penalty="DNF" title="DNF" aria-label="DNF" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 8 8 8m0-8-8 8"/></svg></button><button type="button" data-mobile-penalty="none" title="Annuler la pénalité" aria-label="Annuler la pénalité" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10a8 8 0 1 1 2 8M5 4v6h6"/></svg></button>';
    $('page-timer').querySelector('.timer-actions').after(mobilePenalties);
    const penaltySolve = () => snapshot.solves.find(s => s.id === lastMobileSolveId && s.sessionId === snapshot.settings.sessionId);
    const syncMobilePenalties = () => { const solve = penaltySolve(); mobilePenalties.hidden = !solve; for (const b of mobilePenalties.querySelectorAll('button'))
        b.setAttribute('aria-pressed', String(!!solve && solve.penalty === b.dataset.mobilePenalty)); };
    mobilePenalties.addEventListener('click', e => { const b = e.target.closest('[data-mobile-penalty]'), solve = penaltySolve(); if (!b || !solve || locked())
        return; const p = b.dataset.mobilePenalty; if (!['none', '+2', 'DNF'].includes(p))
        return; solve.penalty = solve.penalty === p ? 'none' : p; renderStats(); renderTimer(); void saves(); });
    const saveSolve = (s) => { lastMobileSolveId = s.id; syncFocus(); const improvement = singleImprovement(snapshot.solves, s); snapshot.solves.push(s); void saves(); renderStats(); if (s.penalty !== 'DNF') {
        if (improvement !== null)
            feedback.show(improvement, recordOrigin);
        else
            feedback.complete();
    } recordOrigin = null; };
    const current = () => snapshot.solves.filter(s => s.sessionId === snapshot.settings.sessionId).sort((a, b) => a.date.localeCompare(b.date));
    const updatePresets = () => { const presets = snapshot.settings.presets ?? []; $('preset-list').innerHTML = presets.map(p => `<div class="manage-row"><span><strong>${escape(p.name)}</strong>${p.secret ? ' <span class="secret-label">✦ Secret</span>' : ''}<small>${p.music ? 'Musique personnalisée' : 'Sans musique personnalisée'}</small></span><button class="secondary" data-apply-preset="${escape(p.id)}">Appliquer</button><button class="text-btn" data-update-preset="${escape(p.id)}" title="Remplacer par les réglages actuels">Actualiser</button>${p.secret ? `<label class="secondary file-label">Choisir musique<input type="file" accept="audio/*" data-preset-music="${escape(p.id)}"></label>${p.music ? `<button class="text-btn" data-clear-music="${escape(p.id)}">Retirer musique</button>` : ''}` : ''}<button class="text-btn danger" data-remove-preset="${escape(p.id)}">Supprimer</button></div>`).join('') || '<p class="muted">Aucun preset enregistré.</p>'; };
    const updateSessions = () => { updatePresets(); $('session-list').innerHTML = snapshot.sessions.map(s => `<div class="manage-row"><span><strong>${escape(s.name)}</strong><small>${snapshot.solves.filter(x => x.sessionId === s.id).length} solve(s)${s.id === snapshot.settings.sessionId ? ' · active' : ''}</small></span><button class="secondary" data-select-session="${escape(s.id)}" ${s.id === snapshot.settings.sessionId ? 'disabled' : ''}>Ouvrir</button><button class="text-btn danger" data-remove-session="${escape(s.id)}" ${snapshot.sessions.length === 1 ? 'disabled' : ''}>Supprimer</button></div>`).join(''); $('session').innerHTML = snapshot.sessions.map(s => `<option value="${escape(s.id)}">${escape(s.name)}</option>`).join(''); $('session').value = snapshot.settings.sessionId; };
    const applyAppearance = () => { const a = snapshot.settings.appearance; const html = document.documentElement; html.dataset.font = a.font === 'digital' ? 'mono' : a.font; html.dataset.timerFont = a.timerFont; html.dataset.background = a.background; html.dataset.palette = a.palette; html.dataset.panelMotion = a.panelMotion; html.dataset.animatedWallpaper = String(isAnimatedWallpaper(a.wallpaper)); html.style.setProperty('--panel-color', a.panelColor || 'var(--surface)'); html.style.setProperty('--panel-opacity', a.panelOpacity + '%'); $('panel-color').value = a.panelColor || (snapshot.settings.theme === 'dark' ? '#29322c' : '#fffefa'); $('panel-motion').value = a.panelMotion; html.dataset.cubeMotion = a.cubeMotion ? 'on' : 'off'; $('cube-motion').value = html.dataset.cubeMotion; root.querySelectorAll('.palette-swatch[data-palette]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.palette === a.palette))); html.style.setProperty('--custom-bg', a.customColor); html.style.setProperty('--custom-accent', contrastAccent(a.customAccent, snapshot.settings.theme)); html.style.setProperty('--cube-scale', String(a.cubeScale / 100)); html.style.setProperty('--timer-scale', String(a.timerScale / 100)); html.style.setProperty('--wallpaper', a.wallpaper ? `url("${a.wallpaper}")` : 'none'); html.style.setProperty('--wallpaper-opacity', String(a.wallpaperOpacity / 100)); html.style.setProperty('--wallpaper-blur', String(a.wallpaperBlur * .24) + 'px'); for (const [id, value] of Object.entries({ 'palette': a.palette, 'custom-accent': a.customAccent, 'ui-font': a.font === 'digital' ? 'mono' : a.font, 'timer-font': a.timerFont, 'background': a.background, 'custom-color': a.customColor, 'cube-scale': a.cubeScale, 'timer-scale': a.timerScale, 'wallpaper-opacity': a.wallpaperOpacity, 'wallpaper-blur': a.wallpaperBlur, 'panel-opacity': a.panelOpacity })) {
        $(id).value = String(value);
    } for (const [id, value] of Object.entries({ 'cube-scale-value': a.cubeScale, 'timer-scale-value': a.timerScale, 'wallpaper-opacity-value': a.wallpaperOpacity, 'wallpaper-blur-value': a.wallpaperBlur, 'panel-opacity-value': a.panelOpacity }))
        $(id).textContent = value + ' %'; $('remove-wallpaper').disabled = !a.wallpaper; updateClock($('clock'), $('clock').dataset.time || '0.00'); updateClock(root.querySelector('.sample-clock'), '12.48'); };
    const applySettings = () => { $('mobile-hide-cube').checked = !!snapshot.settings.mobileHideCube; $('page-timer').dataset.hideCube = String(!!snapshot.settings.mobileHideCube); $('mobile-hold-to-start').checked = snapshot.settings.mobileHoldToStart ?? false; $('inspection-enabled').checked = snapshot.settings.inspectionEnabled ?? false; $('chrono-inspection').checked = snapshot.settings.inspectionEnabled ?? false; $('slice-scrambles').checked = snapshot.settings.sliceScrambles ?? false; $('instant-tps-enabled').checked = snapshot.settings.instantTps ?? false; $('instant-tps').hidden = !snapshot.settings.instantTps; document.documentElement.dataset.theme = snapshot.settings.theme; document.documentElement.dataset.cubeModel = snapshot.settings.cubeModel ?? 'classic'; $('cube-model').value = snapshot.settings.cubeModel ?? 'classic'; document.documentElement.dataset.cubeGloss = String(!!snapshot.settings.cubeGloss); $('cube-gloss').checked = !!snapshot.settings.cubeGloss; applyAppearance(); feedback.setSounds(snapshot.settings.sounds ?? soundDefaults()); soundStatus(); view.setView(snapshot.settings.view); monitor.setView(snapshot.settings.view); root.querySelectorAll('[data-cube-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cubeMode === snapshot.settings.view))); updateSessions(); };
    const progress = mountProgress($('chart'), $('histogram'));
    const renderStats = () => {
        syncMobilePenalties();
        renderAchievements();
        const list = current(), valid = list.map(effective).filter(Number.isFinite);
        const latest = list.at(-1);
        $('last-solve-delete').disabled = !latest;
        mountLastSolveSummary($('last-solve-summary'), latest, list);
        const pbDelta = latest ? singleImprovement(snapshot.solves.filter(s => s.id !== latest.id && s.date <= latest.date), latest) : null;
        feedback.setLastRecord(pbDelta);
        const moments = sessionMoments(list);
        $('metric-mean').textContent = formatTime(moments.mean);
        $('metric-sd').textContent = formatTime(moments.sd);
        for (const id of ['last-solve-open', 'last-solve-mobile'])
            $(id).disabled = false;
        const items = [['Best', valid.length ? Math.min(...valid) : null], ['mo3', average(list, 3)], ['ao5', average(list, 5)], ['ao12', average(list, 12)], ['ao50', average(list, 50)], ['ao100', average(list, 100)]];
        const all = [...snapshot.solves].sort((a, b) => a.date.localeCompare(b.date));
        const bestAll = all.map(effective).filter(Number.isFinite);
        $('recent-times').innerHTML = Array.from({ length: 5 }, (_, i) => { const solve = list.slice(-5)[i]; return `<li${solve && i === Math.min(list.length, 5) - 1 ? ' class="latest"' : ''}>${solve ? `<button type="button" class="recent-solve-button" data-recent-solve="${escape(solve.id)}" aria-label="Détails : ${formatTime(effective(solve))}">${formatTime(effective(solve))}${solve.penalty === '+2' ? '<small> +2</small>' : ''}</button>` : '—'}</li>`; }).join('');
        $('metric-ao5').textContent = formatTime(average(list, 5));
        $('metric-ao12').textContent = formatTime(average(list, 12));
        $('metric-pb').textContent = formatTime(bestAll.length ? Math.min(...bestAll) : null);
        $('all-stats').innerHTML = items.map(([label, val]) => `<div class="panel stat-card"><span>${label}</span><strong>${formatTime(val)}</strong></div>`).join('');
        $('last-line').textContent = valid.length ? `${valid.length} résolution${valid.length > 1 ? 's' : ''} valide${valid.length > 1 ? 's' : ''}${list.length > valid.length ? ' · ' + (list.length - valid.length) + ' DNF' : ''}` : list.length ? `${list.length} DNF · Aucune résolution valide` : 'Aucune résolution dans cette session';
        progress.update(list);
        const detailPanel = $('history-detail');
        if (detailPanel.closest('tr')) {
            stopReplay();
            detailPanel.hidden = true;
            $('page-history').append(detailPanel);
        }
        $('history-body').innerHTML = list.length ? [...list].reverse().map(s => `<tr><td>${escape(new Date(s.date).toLocaleString('fr-FR'))}</td><td><strong>${formatTime(effective(s))}</strong> ${s.penalty === '+2' ? '<small>+2</small>' : ''}</td><td class="scramble-cell">${escape(s.scramble)}</td><td><button class="text-btn" data-detail="${escape(s.id)}" aria-expanded="false">Détail</button><button class="text-btn" data-penalty="${escape(s.id)}">Pénalité</button><button class="text-btn danger" data-delete="${escape(s.id)}">Suppr.</button></td></tr>`).join('') : '<tr><td colspan="4" class="muted">Aucune résolution enregistrée.</td></tr>';
    };
    const refresh = () => { applySettings(); renderStats(); };
    const route = (name) => { if (name !== 'timer' && $('solve-detail-dialog').open)
        $('solve-detail-dialog').close(); if (name !== 'history')
        stopReplay(); if (!nav.some(([key]) => key === name))
        name = 'timer'; const old = page; if (old !== name)
        cancelGesture(); if (old !== name && (old === 'training' || name === 'training') && mode !== 'gan')
        recentPatternMoves.length = 0; if (old === 'timer' && name !== 'timer' && inspection.active) {
        inspection.clear();
        renderTimer();
    } if (name === 'training' && old !== 'training') {
        if (locked()) {
            notice('Termine ou annule le solve avant de t’entraîner.');
            location.hash = old;
            return;
        }
        if (mode === 'gan' && !(mobileQuery.matches && penaltySolve() && ['finished', 'interrupted'].includes(physical.phase)))
            physical.lost('Chrono suspendu pendant l’entraînement.');
    } if (old === 'training' && name !== 'training') {
        training?.leave();
        if (mode === 'gan') {
            if (mobileQuery.matches && penaltySolve() && ['finished', 'interrupted'].includes(physical.phase)) {
                if (ganState)
                    view.render(ganState);
            }
            else
                void newScramble();
        }
    } page = name; root.querySelector('.shell').dataset.page = name; for (const [key] of nav) {
        $('page-' + key).hidden = key !== name;
        const b = root.querySelector(`[data-nav="${key}"]`);
        b.classList.toggle('active', key === name);
        if (key === name)
            b.setAttribute('aria-current', 'page');
        else
            b.removeAttribute('aria-current');
    } if (name === 'training' && old !== name)
        training?.enter(); syncFocus(); if (name === 'settings')
        updateSessions(); if (old !== name)
        window.scrollTo(0, 0); if (name === 'timer' && old !== name) {
        renderTimer();
        mobileGeometry();
    } if (old !== name) {
        if (interfaceMotion()) {
            const direction = nav.findIndex(([key]) => key === name) > nav.findIndex(([key]) => key === old) ? 1 : -1;
            const activePage = $('page-' + name);
            activePage.getAnimations().forEach(a => a.cancel());
            activePage.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
            for (const section of activePage.querySelectorAll(':scope > .scramble-block,:scope > .training-top,:scope > .section-top,:scope > h1')) {
                section.getAnimations().forEach(a => a.cancel());
                section.animate([{ transform: 'translateX(' + direction * 12 + 'px)' }, { transform: 'translateX(0)' }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)' });
            }
        }
    } };
    const hash = () => route(location.hash.slice(1) || 'timer');
    window.addEventListener('hashchange', hash);
    const mobileGeometry = () => { if (!mobileQuery.matches || page !== 'timer')
        return; const el = $('page-timer'), clock = el.querySelector('.clock-block'), rail = el.querySelector('.timer-rail'), nav = root.querySelector('.shell>.header-nav'); const rect = clock.getBoundingClientRect(); if (!rect.height)
        return; const railVisible = rail.getClientRects().length && $('metrics-widget').getClientRects().length; const navVisible = nav?.getClientRects().length; const railTop = railVisible ? rail.getBoundingClientRect().top : Infinity; const navTop = navVisible ? nav.getBoundingClientRect().top : innerHeight - 68; let end = Math.min(railTop, navTop); if (railVisible && navVisible && !shell.classList.contains('practice-focus') && !shell.classList.contains('focus-entering'))
        el.dataset.stageEnd = String(end);
    else if (el.dataset.stageEnd)
        end = Math.min(end, Number(el.dataset.stageEnd)); el.style.setProperty('--mobile-clock-bottom', Math.ceil(rect.bottom) + 'px'); el.style.setProperty('--mobile-stage-end', Math.floor(end) + 'px'); };
    const geometryObserver = new ResizeObserver(mobileGeometry);
    for (const el of $('page-timer').querySelectorAll('.clock-block,.timer-rail,.scramble-block'))
        geometryObserver.observe(el);
    window.addEventListener('resize', mobileGeometry);
    mobileQuery.addEventListener('change', mobileGeometry);
    const refreshNextViewport = () => { if (mode === 'manual' && timer.state === 'finished') {
        if (mobileQuery.matches) {
            if (nextManual)
                showNextManual();
            else
                prepareNextManual();
        }
        else {
            $('scramble').textContent = scramble.join(' ');
            $('scramble-kind').textContent = scrambleKind === 'random-state' ? '· état aléatoire' : '· entraînement (non WCA)';
            view.render(applyAlg(solved(), scramble));
        }
    } };
    mobileQuery.addEventListener('change', refreshNextViewport);
    const live = () => { const free = freeRate(performance.now()); if ($('free-tps').textContent !== free)
        $('free-tps').textContent = free; };
    const renderTimer = () => { requestAnimationFrame(mobileGeometry); $('page-timer').dataset.inspecting = String(inspection.active); if (!inspection.active)
        delete $('page-timer').dataset.inspectionWarning; $('chrono-inspection').disabled = locked() || busy || inspection.active; $('mark-solved').disabled = busy || locked(); $('page-timer').dataset.mode = mode; $('page-timer').dataset.phase = mode === 'gan' ? physical.phase : ''; $('page-timer').dataset.focus = String(mode === 'gan' && !!ganState && !busy && ['ready', 'running', 'confirming'].includes(physical.phase)); $('page-timer').dataset.synced = String(!!ganState); live(); $('virtual-mode').hidden = mode === 'gan'; $('connected-recenter').hidden = mode !== 'gan'; $('connected-recenter').disabled = !ganQ; if (mode === 'gan') {
        const phase = physical.phase, running = phase === 'running';
        $('clock').classList.toggle('running', running);
        updateClock($('clock'), formatTime((phase === 'finished' || phase === 'interrupted') && penaltySolve() ? effective(penaltySolve()) : physical.elapsed(performance.now())));
        $('timer-status').textContent = busy ? 'Génération du mélange…' : !ganState ? 'GAN · en attente de synchronisation' + (physical.reason ? ' — ' + physical.reason : '') : ({ waiting: physical.guideDelayUntil && !physical.reason.startsWith('Calcul indisponible') ? '' : physical.reason || 'Calcul de la mise en position…', guiding: 'Effectue le mélange guidé', ready: 'Prêt — tu peux commencer !', running: 'Résolution en cours', confirming: 'Vérification de la résolution…', finished: 'Résolution terminée', interrupted: physical.reason })[phase];
        if (phase === 'guiding' || phase === 'waiting' && physical.guideDelayUntil) {
            renderGuide($('scramble'), physical);
        }
        else if (!['ready', 'running', 'confirming'].includes(phase) || !$('scramble').dataset.guideKey) {
            delete $('scramble').dataset.guideKey;
            $('scramble').textContent = phase === 'waiting' ? 'Calcul du trajet…' : scramble.join(' ');
        }
        ;
        $('new-scramble').disabled = busy || locked() || !ganState;
        $('virtual-mode').disabled = true;
        $('session').disabled = locked();
        $('move-panel').hidden = true;
        $('timer-hint').textContent = phase === 'ready' ? 'Le chrono démarre au premier mouvement.' : phase === 'guiding' || phase === 'waiting' && physical.guideDelayUntil ? '' : '';
        return;
    } const running = timer.state === 'running'; $('clock').classList.toggle('running', running); updateClock($('clock'), formatTime(timer.state === 'finished' && penaltySolve() ? effective(penaltySolve()) : timer.elapsed(performance.now()))); $('timer-status').textContent = busy ? 'Génération du mélange…' : running ? 'Résolution en cours' : timer.state === 'finished' ? 'Résolution terminée' : timer.state === 'interrupted' ? 'Résolution annulée' : 'Prêt à résoudre'; $('new-scramble').disabled = busy || running; $('virtual-mode').disabled = busy || running; $('session').disabled = running; $('move-panel').hidden = mode !== 'virtual'; $('virtual-mode').setAttribute('aria-pressed', String(mode === 'virtual')); $('timer-hint').textContent = mode === 'virtual' ? 'Tourne une face pour lancer le chrono · le cube résolu l’arrête' : timer.state === 'finished' ? 'Espace · mélange suivant' : 'Espace pour démarrer / arrêter'; };
    function showNextManual() { if (!nextManual || mode !== 'manual' || timer.state !== 'finished' || !mobileQuery.matches)
        return; $('scramble').textContent = nextManual.moves.join(' '); $('scramble-kind').textContent = '· suivant · ' + (nextManual.kind === 'random-state' ? 'état aléatoire' : 'entraînement (non WCA)'); view.render(applyAlg(solved(), nextManual.moves)); }
    function prepareNextManual() { const generation = ++nextGeneration; nextManual = null; if (!mobileQuery.matches || mode !== 'manual')
        return; const install = (moves, kind) => { if (generation !== nextGeneration || mode !== 'manual')
        return; nextManual = { moves, kind }; showNextManual(); }; if (snapshot.settings.sliceScrambles) {
        install(randomTurns(25, true), 'random-turns');
        return;
    } if (!randomState) {
        install(randomTurns(25, false), 'random-turns');
        return;
    } Promise.resolve().then(() => randomState()).then(value => { const moves = parseAlg(value); if (!moves.length)
        throw Error('Mélange vide'); install(moves, 'random-state'); }).catch(() => install(randomTurns(25, false), 'random-turns')); }
    function takeNextManual() { if (!nextManual)
        return false; const next = nextManual; nextManual = null; nextGeneration++; scramble = next.moves; scrambleKind = next.kind; feedback.clearMobile(); inspection.clear(); solvePenalty = 'none'; lastMobileSolveId = undefined; syncMobilePenalties(); recentPatternMoves.length = 0; adapter.setState(applyAlg(solved(), scramble)); timer.arm(); $('scramble').textContent = scramble.join(' '); $('scramble-kind').textContent = scrambleKind === 'random-state' ? '· état aléatoire' : '· entraînement (non WCA)'; return true; }
    async function newScramble() { if (busy || locked())
        return; nextGeneration++; nextManual = null; cancelGesture(); feedback.clearMobile(); if (mode !== 'gan')
        recentPatternMoves.length = 0; inspection.clear(); solvePenalty = 'none'; lastMobileSolveId = undefined; syncMobilePenalties(); busy = true; renderTimer(); try {
        if (snapshot.settings.sliceScrambles && mode !== 'gan') {
            scramble = randomTurns(25, true);
            scrambleKind = 'random-turns';
        }
        else if (randomState) {
            scramble = parseAlg(await randomState());
            scrambleKind = 'random-state';
            if (!scramble.length)
                throw Error('Mélange vide');
        }
        else
            throw Error('Mode autonome');
    }
    catch {
        scramble = randomTurns(25, !!snapshot.settings.sliceScrambles && mode !== 'gan');
        scrambleKind = 'random-turns';
    } delete $('scramble').dataset.guideKey; $('scramble').textContent = scramble.join(' '); $('scramble-kind').textContent = scrambleKind === 'random-state' ? '· état aléatoire' : '· entraînement (non WCA)'; if (mode === 'gan') {
        physical.begin(scramble, ganState);
        if (ganState)
            view.render(ganState);
    }
    else {
        adapter.setState(applyAlg(solved(), scramble));
        timer.arm();
    } busy = false; renderTimer(); planner.reset(); planner.request(); }
    function start(at = performance.now()) { if (busy || timer.state === 'running')
        return; if (timer.state !== 'ready') {
        void newScramble();
        return;
    } activeSession = snapshot.settings.sessionId; if (timer.start(at)) {
        solvePenalty = inspection.consume(at);
        notice('');
        renderTimer();
        prepareNextManual();
    } }
    function finish(at = performance.now()) { if (!timer.stop(at))
        return; const timeMs = Math.max(0, Math.round(timer.elapsed(at))); const s = { id: uuid(), sessionId: activeSession, date: new Date().toISOString(), timeMs, penalty: solvePenalty, scramble: scramble.join(' '), scrambleKind, moves: timer.moves.map(m => ({ ...m, tMs: Math.min(m.tMs, timeMs) })), source: mode, timeSource: 'browser' }; saveSolve(s); renderTimer(); showNextManual(); }
    function toggle(at = performance.now(), touch = false) { if (busy || page !== 'timer')
        return; if (mode === 'gan') {
        if (['running', 'confirming'].includes(physical.phase)) {
            const timeMs = Math.max(0, Math.round(physical.elapsed(at)));
            const s = { id: uuid(), sessionId: activeSession, date: new Date().toISOString(), timeMs, penalty: 'DNF', scramble: scramble.join(' '), scrambleKind, moves: physical.moves.map(m => ({ ...m, tMs: Math.min(m.tMs, timeMs) })), source: 'gan', timeSource: 'browser' };
            physical.lost('Résolution arrêtée · DNF');
            saveSolve(s);
            renderTimer();
            return;
        }
        if (['finished', 'interrupted'].includes(physical.phase) && ganState)
            void newScramble();
        return;
    } if (timer.state === 'finished' || timer.state === 'interrupted') {
        if (!(touch && mobileQuery.matches && mode === 'manual' && timer.state === 'finished')) {
            void newScramble();
            return;
        }
        if (!nextManual) {
            notice('Mélange suivant en préparation…');
            return;
        }
        if (!takeNextManual())
            return;
        notice('');
    } if (timer.state === 'running') {
        if (mode === 'virtual' && !isSolved(adapter.getState()))
            solvePenalty = 'DNF';
        finish(at);
        return;
    } if (mode === 'manual' && timer.state === 'ready') {
        if (snapshot.settings.inspectionEnabled && !inspection.active) {
            inspection.begin(at);
            renderTimer();
            renderInspection(at);
            syncFocus();
        }
        else
            start(at);
    } }
    const renderInspection = (now) => { if (!inspection.active)
        return; const value = inspection.display(now); $('page-timer').dataset.inspecting = 'true'; $('page-timer').dataset.inspectionWarning = value === 'DNF' || value === '+2' ? 'late' : Number(value) <= 3 ? 'soon' : 'none'; updateClock($('clock'), value); const label = value === 'DNF' ? 'Inspection · DNF' : value === '+2' ? 'Inspection · +2' : 'Inspection'; if ($('timer-status').textContent !== label)
        $('timer-status').textContent = label; };
    const autoInspection = (now) => { if (page !== 'timer' || busy || !snapshot.settings.inspectionEnabled || mode === 'manual')
        return; const ready = mode === 'virtual' ? timer.state === 'ready' : !!ganState && physical.phase === 'ready'; if (ready && !inspection.active) {
        inspection.begin(now);
        renderTimer();
    }
    else if (!ready && inspection.active) {
        inspection.clear();
        $('page-timer').dataset.inspecting = 'false';
    } };
    const off = adapter.subscribe(e => { if (mode === 'gan')
        return; if (e.type === 'STATE')
        view.render(e.state); if (e.type === 'MOVE') {
        freeTps.record(e.at, false);
        observeMove(adapter.getState(), e.move);
        if (mode === 'virtual' && timer.state === 'ready')
            start(e.at);
        timer.record(e.move, e.at);
        view.turn(e.move, adapter.getState());
        if (mode === 'virtual' && isSolved(adapter.getState()) && timer.state === 'running')
            finish(e.at);
    } if (e.type === 'GYROSCOPE')
        view.setQuaternion(e.quaternion); if (e.type === 'DISCONNECTED' && timer.state === 'running') {
        timer.interrupt();
        renderTimer();
    } });
    function turn(move) { if (mode !== 'virtual' || busy || !['ready', 'running'].includes(timer.state))
        return; adapter.turn(move); }
    $('move-buttons').innerHTML = ['prime', 'normal', 'double'].map(kind => `<div class="move-side move-${kind}">${['U', 'R', 'F', 'D', 'L', 'B', 'M'].map(f => { const m = f + (kind === 'prime' ? "'" : kind === 'double' ? '2' : ''); return `<button type="button" data-move="${m}" aria-label="${m}">${m}</button>`; }).join('')}</div>`).join('');
    const keys = (e) => { if (e.target instanceof HTMLElement && e.target.closest('#achievement-toast'))
        return; if ($('solve-detail-dialog').open)
        return; if (page === 'training') {
        training?.key(e);
        return;
    } if (page !== 'timer' || e.repeat || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement)
        return; if (e.code === 'Space') {
        if (!locked() && e.target instanceof HTMLElement && e.target.closest('.recent-solve-button,#last-solve-open,#last-solve-delete,#last-solve-mobile,#last-solve-toggle,.split-f2l-toggle,.widget-close,#restore-windows'))
            return;
        e.preventDefault();
        toggle();
    }
    else if (mode === 'virtual' && /^[urfdlbm]$/i.test(e.key) && e.key !== ' ') {
        e.preventDefault();
        turn(e.key.toUpperCase() + (e.altKey ? '2' : e.shiftKey ? "'" : ''));
    } };
    window.addEventListener('keydown', keys);
    root.querySelectorAll('[data-cube-mode]').forEach(button => button.onclick = () => { const mode = button.dataset.cubeMode; if (mode !== '2d' && mode !== '3d')
        return; snapshot.settings.view = mode; applySettings(); void saves(); });
    $('stats-import').onclick = () => $('json-import').click();
    $('clock').onclick = null;
    $('mobile-hide-cube').onchange = () => { snapshot.settings.mobileHideCube = $('mobile-hide-cube').checked; $('page-timer').dataset.hideCube = String(snapshot.settings.mobileHideCube); requestAnimationFrame(mobileGeometry); void saves(); };
    $('mobile-hold-to-start').onchange = () => { cancelGesture(); snapshot.settings.mobileHoldToStart = $('mobile-hold-to-start').checked; try {
        localStorage.setItem(holdJournalKey, JSON.stringify({ id: uuid(), value: snapshot.settings.mobileHoldToStart }));
    }
    catch { } void saves(); };
    $('new-scramble').onclick = () => void newScramble();
    $('slice-scrambles').onchange = () => { snapshot.settings.sliceScrambles = $('slice-scrambles').checked; void saves(); };
    $('instant-tps-enabled').onchange = () => { snapshot.settings.instantTps = $('instant-tps-enabled').checked; $('instant-tps').hidden = !snapshot.settings.instantTps; void saves(); };
    const setInspection = (enabled) => { snapshot.settings.inspectionEnabled = enabled; $('inspection-enabled').checked = enabled; $('chrono-inspection').checked = enabled; inspection.clear(); renderTimer(); syncFocus(); void saves(); };
    $('inspection-enabled').onchange = () => setInspection($('inspection-enabled').checked);
    $('chrono-inspection').onchange = () => { setInspection($('chrono-inspection').checked); $('chrono-inspection').blur(); };
    $('virtual-mode').onclick = () => { if (timer.state === 'running' || busy)
        return; mode = mode === 'manual' ? 'virtual' : 'manual'; recentPatternMoves.length = 0; freeTps.reset(); $('virtual-mode').blur(); void newScramble(); if (interfaceMotion()) {
        for (const id of ['cube-main', 'move-buttons', 'clock']) {
            const el = $(id);
            if (el.getClientRects().length) {
                el.getAnimations().forEach(a => a.cancel());
                el.animate([{ opacity: .3, scale: '.93' }, { opacity: 1, scale: '1' }], { duration: 190, easing: 'cubic-bezier(.2,.8,.2,1)' });
            }
        }
    } };
    $('connected-recenter').onclick = () => $('gan-recenter').click();
    $('reset-view').onclick = () => { if (mode === 'gan')
        $('gan-recenter').click();
    else
        view.resetOrientation(); };
    $('mark-solved').onclick = () => { if (!connected || busy || locked())
        return; if (!confirm('Le cube physique est-il entièrement résolu ? Ne le tourne pas pendant la synchronisation.'))
        return; void diag.markSolved().then(ok => notice(ok ? 'Cube résolu : état confirmé par le GAN.' : 'Réinitialisation non confirmée. Vérifie le cube et réessaie.')); };
    $('device').onclick = () => { if (locked()) {
        notice('Termine ou annule la tentative avant de changer de connexion.');
        return;
    } if (mobileQuery.matches || connected || !$('gan-mac').value.trim()) {
        location.hash = 'cube';
        return;
    } void diag.connect().then(ok => { if (!ok)
        notice('Connexion Bluetooth non établie.'); }); };
    $('theme').onclick = () => { snapshot.settings.theme = snapshot.settings.theme === 'light' ? 'dark' : 'light'; refresh(); void saves(); };
    $('session').onchange = e => { if (locked())
        return; snapshot.settings.sessionId = e.target.value; refresh(); void saves(); };
    $('session-form').onsubmit = e => { e.preventDefault(); if (locked()) {
        notice('Termine le solve avant de changer de session.');
        return;
    } const input = $('session-name'), name = input.value.trim(); if (!name)
        return; const id = uuid(); snapshot.sessions.push({ id, name, createdAt: new Date().toISOString() }); snapshot.settings.sessionId = id; input.value = ''; const secret = secretForName(name); const unlocked = snapshot.settings.unlocked ?? (snapshot.settings.unlocked = []); if (secret) {
        const presets = snapshot.settings.presets ?? (snapshot.settings.presets = []);
        let p = presets.find(p => p.secret === secret);
        const fresh = !p;
        if (!p) {
            p = secretPreset(secret);
            presets.push(p);
        }
        if (!unlocked.includes(secret))
            unlocked.push(secret);
        applyPreset(p);
        notice('');
        if (fresh)
            feedback.discover(p.name);
    }
    else
        notice('Session créée.'); refresh(); void saves(); };
    root.addEventListener('click', e => { const target = e.target.closest('button'); if (!target)
        return; const d = target.dataset; if (target.id === 'last-solve-delete') {
        const latest = current().at(-1);
        if (latest)
            deleteSolve(latest.id);
        return;
    } if (d.progressSolve || d.recentSolve || target.id === 'last-solve-open' || target.id === 'last-solve-mobile') {
        const id = d.progressSolve ?? d.recentSolve;
        const s = id ? snapshot.solves.find(x => x.id === id) : current().at(-1);
        if (!locked()) {
            if (s)
                openSolveDialog(s);
            else {
                stopReplay();
                mountLastSolveSummary($('solve-dialog-content'), undefined);
                const dialog = $('solve-detail-dialog');
                showSolveDialog(dialog);
            }
        }
        return;
    } if (d.selectSession || d.removeSession) {
        if (locked()) {
            notice('Termine la résolution avant de modifier les sessions.');
            return;
        }
        const id = d.selectSession ?? d.removeSession;
        if (d.removeSession) {
            const session = snapshot.sessions.find(s => s.id === id);
            if (!session || snapshot.sessions.length <= 1)
                return;
            const n = snapshot.solves.filter(s => s.sessionId === id).length;
            if (!confirm(`Supprimer « ${session.name} » et ses ${n} résolution(s) ? Cette action est définitive.`))
                return;
            snapshot.sessions = snapshot.sessions.filter(s => s.id !== id);
            snapshot.solves = snapshot.solves.filter(s => s.sessionId !== id);
            if (snapshot.settings.sessionId === id)
                snapshot.settings.sessionId = snapshot.sessions[0].id;
        }
        else if (snapshot.sessions.some(s => s.id === id))
            snapshot.settings.sessionId = id;
        refresh();
        void saves();
        return;
    } if (d.applyPreset || d.removePreset || d.updatePreset || d.clearMusic) {
        const presets = snapshot.settings.presets ?? [];
        const p = presets.find(p => p.id === (d.applyPreset ?? d.removePreset ?? d.updatePreset ?? d.clearMusic));
        if (!p)
            return;
        if (d.removePreset) {
            if (!confirm(p.secret ? 'Supprimer ce preset secret ? Tu pourras le redécouvrir en recréant une session du même nom.' : 'Supprimer ce preset ?'))
                return;
            removeAppearancePreset(snapshot.settings, p.id);
            if (p.secret)
                stopPresetMusic();
            updatePresets();
        }
        else if (d.updatePreset) {
            if (!confirm('Remplacer ce preset par les réglages et sons actuels ?'))
                return;
            p.appearance = structuredClone(snapshot.settings.appearance);
            p.theme = snapshot.settings.theme;
            p.sounds = feedback.getSounds();
            updatePresets();
        }
        else if (d.clearMusic) {
            p.music = '';
            stopPresetMusic();
            updatePresets();
        }
        else
            applyPreset(p);
        void saves();
        return;
    } const { nav, move, penalty, delete: del, detail } = target.dataset; if (nav) {
        cancelGesture();
        if (mobileQuery.matches)
            target.blur();
        if (nav === 'training' && page === 'training') {
            training?.backToCatalog();
            syncFocus();
            window.scrollTo(0, 0);
            return;
        }
        location.hash = nav;
        return;
    } if (move)
        turn(move); if (penalty) {
        const s = snapshot.solves.find(x => x.id === penalty);
        if (s) {
            const values = ['none', '+2', 'DNF'];
            s.penalty = values[(values.indexOf(s.penalty) + 1) % 3];
            renderStats();
            void saves();
        }
    } if (del) {
        deleteSolve(del);
        return;
    } if (detail) {
        const s = snapshot.solves.find(x => x.id === detail);
        if (s) {
            stopReplay();
            const panel = $('history-detail'), oldRow = panel.closest('tr');
            if (!panel.hidden && panel.dataset.solve === detail) {
                panel.hidden = true;
                $('page-history').append(panel);
                oldRow?.remove();
                target.setAttribute('aria-expanded', 'false');
                return;
            }
            if (oldRow) {
                $('page-history').append(panel);
                oldRow.remove();
            }
            root.querySelectorAll('[data-detail]').forEach(b => b.setAttribute('aria-expanded', 'false'));
            const row = document.createElement('tr');
            row.className = 'history-inline-row';
            const cell = row.insertCell();
            cell.colSpan = 4;
            cell.append(panel);
            target.closest('tr').after(row);
            target.setAttribute('aria-expanded', 'true');
            panel.dataset.solve = detail;
            panel.hidden = false;
            renderSolveDetails(panel, s);
            if (interfaceMotion()) {
                panel.animate([{ maxHeight: '0px', opacity: 0, overflow: 'hidden', paddingTop: '0px', paddingBottom: '0px' }, { maxHeight: panel.scrollHeight + 'px', opacity: 1, overflow: 'hidden', paddingTop: getComputedStyle(panel).paddingTop, paddingBottom: getComputedStyle(panel).paddingBottom }], { duration: 280, easing: 'cubic-bezier(.22,.7,.25,1)' });
            }
        }
    } });
    function deleteSolve(id) { if (locked() || !snapshot.solves.some(s => s.id === id) || !confirm('Supprimer définitivement cette résolution ?'))
        return; const wasCurrent = lastMobileSolveId === id; snapshot.solves = snapshot.solves.filter(s => s.id !== id); if (wasCurrent)
        lastMobileSolveId = undefined; stopReplay(); $('history-detail').hidden = true; const dialog = $('solve-detail-dialog'); if (dialog.open)
        dialog.close(); renderStats(); void saves(); if (wasCurrent && page === 'timer')
        void newScramble(); }
    function renderSolveDetails(panel, s) { panel.innerHTML = `<div class="solve-detail-heading"><h2>${formatTime(effective(s))}</h2><button type="button" class="text-btn danger" data-delete="${escape(s.id)}" aria-label="Supprimer cette résolution">Supprimer</button></div><p>${escape(s.scramble)}</p><p>${s.source === 'gan' ? 'GAN i4 · horloge du cube' : s.source === 'virtual' ? 'Cube virtuel' : 'Chronomètre manuel'} · ${s.moves.length} mouvements${s.moves.some(m => m.estimated) ? ' · Horodatages intermédiaires estimés' : ''} · ${s.scrambleKind === 'random-state' ? 'État aléatoire' : 'Mélange d’entraînement'}</p><details class="solve-moves"><summary>Liste des mouvements (${s.moves.length})</summary><p class="muted">${s.moves.map(m => `${escape(m.move)} (${m.estimated ? '≈ ' : ''}${formatTime(m.tMs)})`).join(' · ') || 'Aucun mouvement enregistré.'}</p></details>`; mountSolveReport(panel, s); if (s.moves.length)
        mountReplay(s, panel); }
    function showSolveDialog(dialog) { if (dialog.open)
        return; dialog.showModal(); if (interfaceMotion()) {
        dialog.getAnimations().forEach(a => a.cancel());
        dialog.animate([{ opacity: 0, transform: 'translateY(12px) scale(.975)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 190, easing: 'cubic-bezier(.2,.8,.2,1)' });
    } }
    function openSolveDialog(s) { stopReplay(); const dialog = $('solve-detail-dialog'); renderSolveDetails($('solve-dialog-content'), s); showSolveDialog(dialog); }
    $('solve-detail-close').onclick = () => $('solve-detail-dialog').close();
    $('solve-detail-dialog').addEventListener('close', () => { stopReplay(); $('solve-dialog-content').replaceChildren(); });
    function mountReplay(s, parent) { const el = document.createElement('section'); el.className = 'replay'; el.innerHTML = '<h3>Relecture 3D</h3><div class="replay-cube"></div><p class="replay-info"></p><input class="replay-seek" type="range" min="0" value="0" aria-label="Position de la relecture"><div class="replay-milestones"></div><div class="button-row"><button class="secondary replay-prev">Précédent</button><button class="primary replay-play">Lire</button><button class="secondary replay-next">Suivant</button><select class="replay-speed" aria-label="Vitesse"><option value="0.25">0,25×</option><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></div>'; parent.append(el); const get = (sel) => el.querySelector(sel); const v = new CubeView(get('.replay-cube')), states = replayStates(s.scramble, s.moves), seek = get('.replay-seek'), play = get('.replay-play'); seek.max = String(s.moves.length); let i = 0; const show = (n, animate = false) => { const prev = i; i = Math.max(0, Math.min(s.moves.length, n)); seek.value = String(i); if (animate && i === prev + 1)
        v.turn(s.moves[i - 1].move, states[i]);
    else
        v.render(states[i]); get('.replay-info').textContent = `${i}/${s.moves.length} · ${i ? s.moves[i - 1].move : 'Départ'} · ${i && s.moves[i - 1].estimated ? '≈ ' : ''}${formatTime(i ? s.moves[i - 1].tMs : 0)}`; }; const pause = () => { stopReplay(); play.textContent = 'Lire'; }; seek.oninput = () => { pause(); show(Number(seek.value)); }; get('.replay-prev').onclick = () => { pause(); show(i - 1); }; get('.replay-next').onclick = () => { pause(); show(i + 1, true); }; play.onclick = () => { if (replayFrame) {
        pause();
        return;
    } if (i === s.moves.length)
        show(0); const speed = Number(get('.replay-speed').value), start = performance.now(), offset = i ? s.moves[i - 1].tMs : 0; play.textContent = 'Pause'; const tick = (now) => { let next = i; while (next < s.moves.length && s.moves[next].tMs <= offset + (now - start) * speed)
        next++; if (next !== i)
        show(next, next === i + 1); if (i === s.moves.length) {
        pause();
        return;
    } replayFrame = requestAnimationFrame(tick); }; replayFrame = requestAnimationFrame(tick); }; const milestones = get('.replay-milestones'); const crossSelect = parent.querySelector('.cfop-cross'); const label = document.createElement('span'); label.className = 'muted'; label.textContent = 'Fin des étapes CFOP · temps écoulé'; const marks = document.createElement('div'); marks.className = 'replay-marks'; milestones.append(label, marks); const drawMarks = () => { marks.replaceChildren(); const r = analyzeSolve(s, crossSelect.value); milestones.hidden = !r.ok; if (!r.ok)
        return; const a = r.analysis; for (const split of [a.cross, ...a.pairs, a.f2l, a.oll, a.pll]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'secondary replay-marker';
        b.textContent = split.label + ' · ' + (split.to && s.moves[split.to - 1].estimated ? '≈ ' : '') + formatTime(split.to ? s.moves[split.to - 1].tMs : 0);
        b.title = 'Fin de ' + split.label;
        b.onclick = () => { pause(); show(split.to); };
        marks.append(b);
    } }; crossSelect.addEventListener('change', drawMarks); drawMarks(); show(0); }
    function download(name, data, type) { const url = URL.createObjectURL(new Blob([data], { type })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
    $('json-export').onclick = () => download('tracube-backup.json', JSON.stringify(snapshot, null, 2), 'application/json');
    const csv = () => download('tracube-solves.csv', exportCsv(snapshot.solves), 'text/csv;charset=utf-8');
    $('csv-export').onclick = csv;
    $('history-export').onclick = csv;
    $('json-import').onchange = async (e) => { const input = e.target; const file = input.files?.[0]; if (!file)
        return; try {
        if (locked())
            throw Error('Termine le solve avant l’import');
        const data = validateSnapshot(JSON.parse(await file.text()));
        migrateMogbang(data.settings);
        if (confirm('Remplacer toutes les données locales par cette sauvegarde ?')) {
            if (!store)
                throw Error('Stockage indisponible');
            await writeQueue;
            await store.save(data);
            try {
                localStorage.removeItem(holdJournalKey);
            }
            catch { }
            snapshot = data;
            refresh();
            notice('Sauvegarde importée.');
        }
    }
    catch (e) {
        notice('Import refusé : ' + String(e));
    }
    finally {
        input.value = '';
    } };
    $('preset-form').onsubmit = e => { e.preventDefault(); const input = $('preset-name'), name = input.value.trim(); if (!name)
        return; const presets = snapshot.settings.presets ?? (snapshot.settings.presets = []); if (presets.length >= 56) {
        notice('Limite de presets atteinte.');
        return;
    } const p = { id: uuid(), name, theme: snapshot.settings.theme, appearance: structuredClone(snapshot.settings.appearance), sounds: feedback.getSounds() }; presets.push(p); input.value = ''; updatePresets(); void saves(); notice('Preset enregistré.'); };
    $('preset-stop-music').onclick = stopPresetMusic;
    root.addEventListener('change', async (e) => { const input = e.target, id = input.dataset.presetMusic, file = input.files?.[0]; if (!id || !file)
        return; try {
        if (!file.type.startsWith('audio/') || !file.size || file.size > 12 * 1024 * 1024)
            throw Error('Choisis un fichier audio de 12 Mio maximum.');
        const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(Error('Lecture impossible')); reader.readAsDataURL(file); });
        const music = validateAudio(data, 17000000);
        const p = snapshot.settings.presets?.find(p => p.id === id);
        if (!p)
            return;
        p.music = music;
        updatePresets();
        void saves();
        notice('Musique enregistrée. Applique le preset pour l’écouter.');
    }
    catch (error) {
        notice(String(error));
    }
    finally {
        input.value = '';
    } });
    const changeAppearance = (patch, save = true) => { try {
        snapshot.settings.appearance = validateAppearance({ ...snapshot.settings.appearance, ...patch });
        applyAppearance();
        if (save)
            void saves();
    }
    catch (e) {
        notice(String(e));
    } };
    $('cube-motion').onchange = e => changeAppearance({ cubeMotion: e.target.value === 'on' });
    for (const [id, key] of [['ui-font', 'font'], ['timer-font', 'timerFont'], ['background', 'background'], ['palette', 'palette']])
        $(id).onchange = e => changeAppearance({ [key]: e.target.value });
    root.querySelectorAll('.palette-swatch[data-palette]').forEach(b => b.onclick = () => changeAppearance({ palette: b.dataset.palette }));
    $('custom-accent').oninput = e => changeAppearance({ customAccent: e.target.value, palette: 'custom' }, false);
    $('custom-accent').onchange = e => changeAppearance({ customAccent: e.target.value, palette: 'custom' });
    $('custom-color').onchange = e => changeAppearance({ customColor: e.target.value, background: 'custom' });
    for (const [id, key] of [['cube-scale', 'cubeScale'], ['timer-scale', 'timerScale'], ['wallpaper-opacity', 'wallpaperOpacity'], ['wallpaper-blur', 'wallpaperBlur'], ['panel-opacity', 'panelOpacity']]) {
        const input = $(id);
        input.oninput = () => changeAppearance({ [key]: Number(input.value) }, false);
        input.onchange = () => void saves();
    }
    $('panel-motion').onchange = e => changeAppearance({ panelMotion: e.target.value });
    $('panel-color').oninput = e => changeAppearance({ panelColor: e.target.value }, false);
    $('panel-color').onchange = () => void saves();
    $('panel-color-reset').onclick = () => changeAppearance({ panelColor: '' });
    $('wallpaper').onchange = async (e) => { const input = e.target; const file = input.files?.[0]; if (!file)
        return; try {
        if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 2 * 1024 * 1024)
            throw Error('Image PNG, JPEG, WebP ou GIF de 2 Mio maximum.');
        const bitmap = await createImageBitmap(file);
        bitmap.close();
        const reader = new FileReader();
        const data = await new Promise((resolve, reject) => { reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
        changeAppearance({ wallpaper: data });
    }
    catch (e) {
        notice('Image refusée : ' + String(e));
    }
    finally {
        input.value = '';
    } };
    $('remove-wallpaper').onclick = () => changeAppearance({ wallpaper: '' });
    $('reset-appearance').onclick = () => changeAppearance(appearanceDefaults());
    $('persist').onclick = async () => { try {
        notice(await navigator.storage.persist() ? 'Stockage persistant accordé.' : 'Stockage persistant non accordé par le navigateur.');
    }
    catch (e) {
        notice(String(e));
    } };
    $('gyro-test').onclick = () => { const angle = Number($('gyro').value) * Math.PI / 180; adapter.orientation([0, Math.sin(angle / 2), 0, Math.cos(angle / 2)]); location.hash = 'timer'; };
    $('cube-model').onchange = () => { const value = $('cube-model').value; if (value === 'classic' || value === 'transparent' || value === 'white' || value === 'stickerless' || value === 'ceramic' || value === 'frost' || value === 'orbit') {
        snapshot.settings.cubeModel = value;
        document.documentElement.dataset.cubeModel = value;
        void saves();
    } };
    $('cube-gloss').onchange = () => { snapshot.settings.cubeGloss = $('cube-gloss').checked; document.documentElement.dataset.cubeGloss = String(snapshot.settings.cubeGloss); void saves(); };
    monitor.render(solved());
    const orientation = new GanOrientation(-15, 0);
    $('gan-recenter').onclick = () => { const q = orientation.reset(); if (q) {
        ganQ = q;
        monitor.setQuaternion(q, true);
        if (mode === 'gan')
            view.setQuaternion(q, true);
        training?.gyro(q);
    }
    else
        monitor.resetOrientation(); };
    const diag = installDiagnostic($('ble-log'), $('ble-scan'), $('ble-disconnect'), $('gan-mac'), monitor, $('gan-status'), $('gan-moves'), orientation, { state(state) { ganState = state; const switched = mode !== 'gan'; if (switched) {
            timer.interrupt();
            mode = 'gan';
            physical.begin(scramble, state);
            if (ganQ)
                view.setQuaternion(ganQ, true);
            view.render(state);
        } if (page === 'training') {
            training?.state(state);
            renderTimer();
            return;
        } if (mode === 'gan' && !busy) {
            const was = physical.phase;
            physical.sync(state);
            view.render(state);
            if (was === 'confirming' && physical.phase === 'finished') {
                const s = { id: uuid(), sessionId: activeSession, date: new Date().toISOString(), timeMs: physical.timeMs, penalty: solvePenalty, scramble: scramble.join(' '), scrambleKind, moves: physical.moves.map(m => ({ ...m })), source: 'gan', timeSource: 'device' };
                saveSolve(s);
            }
        } renderTimer(); planner.request(); }, move(move, state, deviceMs, arrival) { freeTps.record(arrival, deviceMs === null); ganState = state; observeMove(state, move); if (page === 'training') {
            training?.move(move, state, deviceMs, arrival);
            return;
        } if (mode === 'gan' && !busy) {
            if (physical.phase === 'finished') {
                view.render(state);
                void newScramble();
                return;
            }
            if (deviceMs === null) {
                physical.recoveredMove(move, state, arrival);
            }
            else {
                if (physical.phase === 'ready') {
                    activeSession = snapshot.settings.sessionId;
                    solvePenalty = inspection.consume(arrival);
                    notice('');
                }
                physical.move(move, state, deviceMs, arrival);
            }
            view.turn(move, state);
            renderTimer();
            planner.request();
        } }, gyro(q) { ganQ = q; $('connected-recenter').disabled = false; if (page === 'training') {
            training?.gyro(q);
            return;
        } if (mode === 'gan')
            view.setQuaternion(q); }, lost(reason) { freeTps.reset(); ganState = null; if (!connected)
            ganQ = null; if (page === 'training')
            training?.lost(reason); if (mode === 'gan' && !physical.recoverSetup())
            physical.lost(reason); renderTimer(); }, battery(level) { $('cube-battery-level').textContent = level + ' %'; $('cube-battery-fill').setAttribute('width', String(17 * level / 100)); $('cube-battery').setAttribute('aria-label', 'Batterie du cube : ' + level + ' %'); $('cube-battery').classList.toggle('low', level <= 15); }, connection(value) { recentPatternMoves.length = 0; freeTps.reset(); connected = value; $('cube-battery').hidden = !value; $('mark-solved').hidden = !value; $('cube-battery-level').textContent = '—'; $('cube-battery-fill').setAttribute('width', '0'); $('cube-battery').setAttribute('aria-label', 'Batterie du cube inconnue'); $('cube-battery').classList.remove('low'); $('device').classList.toggle('connected', value); $('device').title = value ? 'Cube connecté' : 'Connexion Bluetooth'; $('device').setAttribute('aria-label', value ? 'Cube connecté · gérer la connexion' : 'Connexion Bluetooth'); if (!value && mode === 'gan') {
            ganState = null;
            ganQ = null;
            physical.lost('Connexion interrompue.');
            mode = 'manual';
            view.resetOrientation();
            training?.disconnected();
            void newScramble();
        } } });
    $('copy-log').onclick = async () => { try {
        await navigator.clipboard.writeText($('ble-log').textContent ?? '');
        notice('Journal copié.');
    }
    catch {
        notice('Sélectionne manuellement le journal.');
    } };
    training = new TrainingUI($('page-training'), { observe: observeMove, freeRate, data: () => snapshot.training, save: () => { renderAchievements(); void saves(); }, state: () => ganState, connected: () => connected, gyro: () => ganQ, connect: () => diag.connect(), mac: () => !!$('gan-mac').value.trim(), recenter: () => $('gan-recenter').click(), notice });
    if (page === 'training')
        training.enter();
    const widgetIds = ['metrics-widget', 'recent-widget', 'last-solve-widget', 'training-alg-widget', 'training-stat-widget'];
    const hiddenWidgets = new Set();
    try {
        const saved = JSON.parse(localStorage.getItem('tracube.hiddenWidgets') ?? '[]');
        if (Array.isArray(saved))
            for (const id of widgetIds)
                if (saved.includes(id))
                    hiddenWidgets.add(id);
    }
    catch { }
    const paintWidgets = () => { for (const id of widgetIds)
        $(id).classList.toggle('widget-user-hidden', hiddenWidgets.has(id)); $('restore-windows').hidden = !hiddenWidgets.size; try {
        localStorage.setItem('tracube.hiddenWidgets', JSON.stringify([...hiddenWidgets]));
    }
    catch { } };
    for (const id of widgetIds) {
        const el = $(id), head = el.querySelector('.rail-head');
        if (!head)
            continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'icon-btn widget-close';
        button.textContent = '×';
        button.title = 'Masquer cette fenêtre';
        button.setAttribute('aria-label', 'Masquer cette fenêtre');
        button.onclick = () => { hiddenWidgets.add(id); paintWidgets(); };
        head.append(button);
    }
    const restoreWidgets = () => { hiddenWidgets.clear(); paintWidgets(); };
    $('restore-windows').onclick = restoreWidgets;
    $('restore-windows-settings').onclick = restoreWidgets;
    paintWidgets();
    const disposeMovable = movablePanels([{ id: 'metrics', panel: $('metrics-widget'), handle: $('metrics-drag') }, { id: 'recent', panel: $('recent-widget'), handle: $('recent-drag') }, { id: 'last-solve', panel: $('last-solve-widget'), handle: $('last-solve-drag') }, { id: 'training-alg', panel: $('training-alg-widget'), handle: $('training-alg-drag') }, { id: 'training-stat', panel: $('training-stat-widget'), handle: $('training-stat-drag') }], $('reset-panel-positions'));
    const loop = () => { if (disposed || mobileQuery.matches && document.hidden) {
        frame = 0;
        return;
    } const now = performance.now(); autoInspection(now); if (page === 'timer')
        renderInspection(now); if (page === 'training')
        training?.tick(performance.now());
    else if (page === 'timer')
        live(); if (page !== 'training' && mode === 'gan' && physical.phase === 'confirming') {
        physical.checkTimeout(performance.now());
        if (physical.phase !== 'confirming')
            renderTimer();
    } if (page !== 'training' && mode === 'gan' && physical.phase === 'running') {
        updateClock($('clock'), formatTime(physical.elapsed(performance.now())));
        live();
    }
    else if (page !== 'training' && mode !== 'gan' && timer.state === 'running') {
        updateClock($('clock'), formatTime(timer.elapsed(performance.now())));
        live();
    } syncFocus(); frame = requestAnimationFrame(loop); };
    const resumeMobile = () => { if (!mobileQuery.matches)
        return; document.documentElement.dataset.suspended = String(document.hidden); cancelAnimationFrame(frame); frame = 0; cancelGesture(); feedback.clearWave(); if (document.hidden)
        return; renderTimer(); mobileGeometry(); syncFocus(); frame = requestAnimationFrame(loop); };
    document.addEventListener('visibilitychange', resumeMobile);
    window.addEventListener('pageshow', resumeMobile);
    refresh();
    await adapter.connect();
    await newScramble();
    cancelAnimationFrame(frame);
    loop();
    // The test API is deliberately absent from the production UI.
    hash();
    window.addEventListener('pointerdown', gestureStart, true);
    return () => { window.removeEventListener('pointerdown', gestureStart, true); shell.removeEventListener('contextmenu', suppressTimerMenu); window.removeEventListener('pointermove', gestureMove, true); window.removeEventListener('pointerup', gestureEnd, true); window.removeEventListener('pointercancel', gestureEnd, true); window.removeEventListener('blur', cancelGesture); document.removeEventListener('visibilitychange', cancelHiddenGesture); document.removeEventListener('visibilitychange', resumeMobile); window.removeEventListener('pageshow', resumeMobile); cancelGesture(); mobileQuery.removeEventListener('change', layoutMobile); $('page-timer').removeEventListener('pointerdown', showTouch); clearTimeout(touchTimeout); clearTimeout(achievementTimer); achievementQueue.length = 0; touchMarker?.remove(); feedback.dispose(); geometryObserver.disconnect(); window.removeEventListener('resize', mobileGeometry); mobileQuery.removeEventListener('change', mobileGeometry); mobileQuery.removeEventListener('change', refreshNextViewport); disposeMovable(); stopPresetMusic(); stopReplay(); training?.leave(); disposed = true; cancelAnimationFrame(frame); off(); diag.stop(); window.removeEventListener('hashchange', hash); window.removeEventListener('keydown', keys); };
}
function installDiagnostic(log, scan, disconnect, mac, monitor, status, moves, orientation, events) {
    let resetCube = null;
    let device, epoch = 0, logFrame = 0, tickId = 0, batteryId = 0;
    let lines = [], lastMacValue = '';
    try {
        mac.value = localStorage.getItem('khube.ganMac') ?? '';
        lastMacValue = mac.value;
    }
    catch { }
    const flushLog = () => { logFrame = 0; log.textContent = lines.join('\n'); };
    const write = (msg) => { lines.push(new Date().toISOString().slice(11, 23) + ' ' + msg); if (lines.length > 5000)
        lines.splice(0, lines.length - 5000); if (!logFrame)
        logFrame = requestAnimationFrame(flushLog); };
    const service = '00000010-0000-fff7-fff6-fff5fff4fff0', notify = '0000fff6-0000-1000-8000-00805f9b34fb';
    const stop = () => { resetCube = null; epoch++; window.clearInterval(tickId); window.clearInterval(batteryId); device?.gatt?.disconnect(); status.textContent = 'Déconnecté'; events.connection(false); events.lost('Connexion interrompue.'); };
    const connect = async () => {
        if (scan.disabled)
            return false;
        const bt = window.TracubeBluetooth ?? navigator.bluetooth;
        if (!bt) {
            write('Web Bluetooth indisponible.');
            status.textContent = 'Web Bluetooth indisponible.';
            return false;
        }
        const entered = mac.value.trim();
        if (entered && !normalizeMac(entered)) {
            status.textContent = 'Adresse MAC invalide';
            return false;
        }
        scan.disabled = true;
        stop();
        orientation.clear();
        monitor.resetOrientation();
        const generation = epoch;
        let queue = Promise.resolve(), recent = [], bad = 0;
        lines = ['Nouveau diagnostic Gen4'];
        flushLog();
        moves.textContent = '';
        status.textContent = 'Connexion…';
        try {
            // Request the chooser synchronously from the initiating user gesture, before crypto or GATT awaits.
            const selected = await bt.requestDevice({ acceptAllDevices: true, optionalServices: [service], optionalManufacturerData: GAN_MANUFACTURER_IDS });
            if (generation !== epoch)
                return false;
            device = selected;
            let cached = null;
            try {
                if (selected.id)
                    cached = normalizeMac(localStorage.getItem('tracube.ganMac.' + selected.id) ?? '');
            }
            catch { }
            // Never infer a MAC from Web Bluetooth's opaque device ID. Native Android explicitly supplies its address.
            // A manually changed value is an explicit override; otherwise prefer discovery, then per-device cache.
            const manualOverride = entered && entered !== lastMacValue ? normalizeMac(entered) : null;
            status.textContent = 'Recherche automatique de l’adresse MAC…';
            const discovered = manualOverride ? null : normalizeMac(selected.nativeAddress ?? '') ?? await discoverGanMac(selected, 4000);
            if (generation !== epoch)
                return false;
            const address = manualOverride ?? discovered ?? cached ?? normalizeMac(entered);
            if (address) {
                mac.value = address;
                lastMacValue = address;
                write(discovered ? 'MAC détectée automatiquement' : cached && !manualOverride ? 'MAC mémorisée pour ce cube' : 'MAC renseignée manuellement');
            }
            else
                write('MAC non détectée : renseigne-la manuellement si nécessaire.');
            const cipher = address ? await ganCipher(address) : null;
            const decrypt = cipher?.decrypt;
            selected.addEventListener('gattserverdisconnected', () => { if (generation === epoch) {
                resetCube = null;
                epoch++;
                window.clearInterval(tickId);
                window.clearInterval(batteryId);
                status.textContent = 'Déconnecté';
                write('Déconnecté');
                events.connection(false);
                events.lost('Connexion interrompue.');
            } });
            if (!selected.gatt)
                throw Error('GATT absent');
            const server = await selected.gatt.connect();
            if (generation !== epoch) {
                server.disconnect();
                return false;
            }
            const svc = (await server.getPrimaryServices()).find(s => s.uuid === service);
            if (!svc)
                throw Error('Service Gen4 absent');
            const chars = await svc.getCharacteristics();
            const c = chars.find(c => c.uuid === notify);
            const command = chars.find(c => c.uuid === '0000fff5-0000-1000-8000-00805f9b34fb');
            if (!c)
                throw Error('FFF6 absent');
            write('Service Gen4 · ' + (selected.name ?? 'GAN'));
            const send = command && (command.properties?.write ? command.writeValueWithResponse ?? command.writeValue ?? command.writeValueWithoutResponse : command.writeValueWithoutResponse ?? command.writeValue);
            let commandQueue = Promise.resolve();
            let pendingHistory = 0, batteryQueued = false;
            const pause = (ms) => new Promise(resolve => window.setTimeout(resolve, ms));
            const sendCommand = (payload, label) => { const job = commandQueue.then(async () => { if (!cipher || !command || !send || generation !== epoch)
                return; const data = await cipher.encrypt(payload); for (let attempt = 0; attempt < 3 && generation === epoch; attempt++) {
                try {
                    await send.call(command, data);
                    await pause(45);
                    return true;
                }
                catch (error) {
                    if (generation !== epoch)
                        return;
                    if (!String(error).includes('GATT operation already in progress') || attempt === 2) {
                        write(label + ' indisponible · ' + String(error));
                        return;
                    }
                    await pause(65 * (attempt + 1));
                }
            } }); commandQueue = job.catch(error => { if (generation === epoch)
                write(label + ' indisponible · ' + String(error)); }); return job.catch(() => false); };
            const request = cipher && command && send ? (end, count) => { if (generation !== epoch || pendingHistory >= 2)
                return; pendingHistory++; void sendCommand(ganHistoryCommand(end, count), 'Historique GAN').finally(() => { pendingHistory--; }); } : undefined;
            const batteryRequest = () => { if (!cipher || !command || !send || batteryQueued || pendingHistory || generation !== epoch)
                return; batteryQueued = true; void sendCommand(ganBatteryCommand(), 'Batterie').finally(() => { batteryQueued = false; }); };
            if (request)
                write('Récupération historique Gen4 activée');
            else if (decrypt)
                write('FFF5 indisponible · récupération par état complet uniquement');
            const stream = new GanStream(event => { if (generation !== epoch)
                return; switch (event.type) {
                case 'log':
                    write(event.message);
                    break;
                case 'lost':
                    status.textContent = 'Mouvement manquant · resynchronisation';
                    events.lost(event.reason);
                    break;
                case 'state':
                    if (address)
                        try {
                            localStorage.setItem('khube.ganMac', address);
                            if (selected.id)
                                localStorage.setItem('tracube.ganMac.' + selected.id, address);
                        }
                        catch { }
                    monitor.render(event.state);
                    status.textContent = 'Gen4 synchronisé · ' + (selected.name ?? 'GAN');
                    events.state(event.state);
                    break;
                case 'move':
                    monitor.turn(event.move, event.state);
                    events.move(event.move, event.state, event.deviceMs, event.arrival);
                    recent = [...recent, event.move].slice(-30);
                    moves.textContent = recent.join(' ');
                    write('MOVE ' + event.move + ' · compteur ' + event.serial + ' · cube ' + (event.deviceMs === null ? 'horodatage inconnu' : event.deviceMs + ' ms'));
                    break;
            } }, 220, request);
            let resetting = false, awaitingResetState = false, resetResolve = null;
            resetCube = async () => { if (resetting || !cipher || !command || !send || generation !== epoch)
                return false; resetting = true; awaitingResetState = false; stream.invalidate(); events.lost('Réinitialisation manuelle · attente du GAN'); status.textContent = 'Réinitialisation du cube…'; write('Réinitialisation manuelle demandée'); const finish = (ok) => { resetting = false; awaitingResetState = false; resetResolve = null; return ok; }; if (!await sendCommand(ganResetCommand(), 'Réinitialisation GAN') || generation !== epoch)
                return finish(false); return new Promise(resolve => { let settled = false; const complete = (ok) => { if (settled)
                return; settled = true; clearTimeout(timeout); resolve(finish(ok)); }; const timeout = window.setTimeout(() => complete(false), 4000); resetResolve = complete; awaitingResetState = true; void sendCommand(ganStateCommand(), 'État GAN').then(ok => { if (!ok)
                complete(false); }); }); };
            // Queue both packets and expiry processing to avoid races with asynchronous AES decoding.
            let tickPending = false;
            tickId = window.setInterval(() => { if (generation === epoch && !tickPending) {
                tickPending = true;
                queue = queue.then(() => { if (generation === epoch && !resetting)
                    stream.tick(performance.now()); }).catch(error => write('Erreur suivi · ' + String(error))).finally(() => { tickPending = false; });
            } }, 50);
            c.addEventListener('characteristicvaluechanged', e => { const value = e.target.value; if (!value || generation !== epoch)
                return; const arrival = performance.now(); const data = Uint8Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)); if (!decrypt) {
                write(Array.from(data, n => n.toString(16).padStart(2, '0')).join(' '));
                return;
            } queue = queue.then(async () => { if (generation !== epoch)
                return; const packet = decodeGan4(await decrypt(data)); if (generation !== epoch)
                return; if (packet.type === 'UNKNOWN') {
                if (++bad === 5)
                    status.textContent = 'Trames non reconnues : vérifier la MAC';
                return;
            } bad = 0; if (packet.type === 'BATTERY') {
                events.battery(packet.level);
                write('BATTERY · ' + packet.level + ' %');
                return;
            } if (packet.type === 'GYRO') {
                const q = orientation.update(packet.quaternion);
                monitor.setQuaternion(q);
                events.gyro(q);
                return;
            } if (resetting) {
                if (awaitingResetState && packet.type === 'STATE' && isSolved(packet.state)) {
                    stream.receive(packet, arrival);
                    write('Réinitialisation confirmée par état résolu');
                    resetResolve?.(true);
                }
                return;
            } stream.receive(packet, arrival); }).catch(error => { if (generation !== epoch)
                return; write('Erreur traitement · ' + String(error)); if (++bad === 5)
                status.textContent = 'Décodage invalide : vérifier la MAC / le journal'; }); });
            await c.startNotifications();
            if (generation !== epoch)
                return false;
            events.connection(true);
            batteryRequest();
            batteryId = window.setInterval(batteryRequest, 60000);
            if (!stream.synchronized)
                status.textContent = decrypt ? 'En attente du premier état complet…' : 'Diagnostic brut (MAC non fournie)';
            return true;
        }
        catch (e) {
            if (generation === epoch) {
                write(String(e));
                stop();
                status.textContent = 'Connexion échouée';
            }
            return false;
        }
        finally {
            scan.disabled = false;
        }
    };
    scan.onclick = () => void connect();
    disconnect.onclick = stop;
    return { stop, connect, markSolved: () => resetCube?.() ?? Promise.resolve(false) };
}
// Useful for deterministic integration tests and future guided scrambling.
export function solvePath(scramble, state) { const path = inverse(scramble); if (!isSolved(applyAlg(state, path)))
    throw Error('Unexpected initial state'); return path; }
//# sourceMappingURL=app.js.map