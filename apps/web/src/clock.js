const digitSegments = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' };
const segmentPaths = { a: 'M5 2H25L28 5L25 8H5L2 5Z', b: 'M26 9L29 6V25L26 28L23 25V12Z', c: 'M26 32L29 29V48L26 51L23 48V35Z', d: 'M5 52H25L28 55L25 58H5L2 55Z', e: 'M4 32L7 35V48L4 51L1 48V35Z', f: 'M4 9L7 12V25L4 28L1 25V12Z', g: 'M5 27H25L28 30L25 33H5L2 30Z' };
// Original vector numerals: crisp offline geometry independent of installed fonts.
const techPaths = { '0': 'M8 5H22L27 10V50L22 55H8L3 50V10Z', '1': 'M9 15L17 5V55M8 55H26', '2': 'M3 11L9 5H22L27 11V23L3 47V55H27', '3': 'M3 5H22L27 10V24L21 30L27 36V50L22 55H3', '4': 'M20 5L3 34V38H28M22 5V55', '5': 'M27 5H3V28H22L27 33V50L22 55H3', '6': 'M26 5H9L3 11V50L8 55H22L27 50V34L22 29H3', '7': 'M3 5H27L10 55', '8': 'M8 5H22L27 10V24L21 30L27 36V50L22 55H8L3 50V36L9 30L3 24V10ZM9 30H21', '9': 'M27 30H8L3 25V10L8 5H22L27 10V49L21 55H4' };
const vectorClock = (value, font) => Array.from(value, c => techPaths[c] ? `<svg viewBox="0 0 30 60" aria-hidden="true"><path d="${techPaths[c]}" fill="none" stroke="currentColor" stroke-width="${font === 'racing' ? 4.2 : 3.8}" stroke-linejoin="round" stroke-linecap="round"/></svg>` : c === '.' || c === ':' ? `<svg class="clock-punct" viewBox="0 0 10 60" aria-hidden="true">${c === ':' ? '<circle cx="5" cy="21" r="2.8"/>' : ''}<circle cx="5" cy="53" r="2.8"/></svg>` : c.replace(/[&<>]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]))).join('');
export function updateClock(el, value) { const font = document.documentElement.dataset.timerFont; if (el.dataset.time === value && el.dataset.renderFont === font)
    return; el.dataset.time = value; el.dataset.renderFont = font ?? ''; if (font === 'tech' || font === 'racing') {
    el.setAttribute('aria-label', value);
    el.innerHTML = vectorClock(value, font);
    return;
} if (font !== 'digital') {
    el.textContent = value;
    el.removeAttribute('aria-label');
    return;
} el.setAttribute('aria-label', value); el.innerHTML = Array.from(value, c => digitSegments[c] ? `<svg viewBox="0 0 30 60" aria-hidden="true">${Object.entries(segmentPaths).map(([k, d]) => `<path d="${d}" opacity="${digitSegments[c].includes(k) ? 1 : .075}"/>`).join('')}</svg>` : c === '.' || c === ':' ? `<svg class="clock-punct" viewBox="0 0 10 60" aria-hidden="true">${c === ':' ? '<circle cx="5" cy="21" r="3"/>' : ''}<circle cx="5" cy="53" r="3"/></svg>` : c.replace(/[&<>]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]))).join(''); }
//# sourceMappingURL=clock.js.map