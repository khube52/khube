import { effective } from './timer.js';
/** Milestones reflect existing valid solves, not streaks or repeated engagement. */
export const ACHIEVEMENTS = [
    { id: 'first', name: 'Le cube a perdu', description: 'Terminer une première résolution.', limit: Infinity },
    { id: 'sub60', name: 'Une minute papillon', description: 'Résoudre en moins de 60 s.', limit: 60000 },
    { id: 'sub30', name: 'Trente secondes chrono', description: 'Résoudre en moins de 30 s.', limit: 30000 },
    { id: 'sub20', name: 'Ça tourne rond', description: 'Résoudre en moins de 20 s.', limit: 20000 },
    { id: 'sub15', name: 'Les doigts en Wi-Fi', description: 'Résoudre en moins de 15 s.', limit: 15000 },
    { id: 'sub10', name: 'Cube en PLS', description: 'Résoudre en moins de 10 s.', limit: 10000 },
    { id: 'sub5', name: 'Le temps a laggé', description: 'Résoudre en moins de 5 s.', limit: 5000 },
];
export function achievements(solves, training) { const timed = ACHIEVEMENTS.map(a => { const first = [...solves].filter(s => s.timeMs > 0 && effective(s) < a.limit).sort((a, b) => a.date.localeCompare(b.date))[0]; return { ...a, unlocked: !!first, date: first?.date ?? null }; }); const ids = Array.from({ length: 41 }, (_, i) => ['', '-fl', '-bl', '-br'].map(suffix => 'f2l-' + (i + 1) + suffix)).flat(); const count = ids.filter(id => training?.preferences[id]?.status === 'mastered').length; const valid = solves.filter(s => s.timeMs > 0 && Number.isFinite(effective(s))).sort((a, b) => a.date.localeCompare(b.date)); const usage = [{ n: 10, name: 'Premiers tours' }, { n: 50, name: 'Cube régulier' }, { n: 100, name: 'Centurion' }, { n: 250, name: 'Deux cent cinquante' }, { n: 500, name: 'Demi-millier' }, { n: 1000, name: 'Millénaire' }].map(({ n, name }) => ({ id: 'solves' + n, name, description: 'Enregistrer ' + n + ' résolutions valides (' + Math.min(valid.length, n) + '/' + n + ').', limit: Infinity, unlocked: valid.length >= n, date: valid[n - 1]?.date ?? null })); return [...timed, ...usage, { id: 'majorant', name: 'Majorant', description: 'Maîtriser les 41 cas F2L dans les quatre slots (' + count + '/164).', limit: Infinity, unlocked: count === 164, date: null }]; }
//# sourceMappingURL=achievements.js.map