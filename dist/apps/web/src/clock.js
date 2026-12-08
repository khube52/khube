const digitSegments = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' };
const segmentPaths = { a: 'M5 2H25L28 5L25 8H5L2 5Z', b: 'M26 9L29 6V25L26 28L23 25V12Z', c: 'M26 32L29 29V48L26 51L23 48V35Z', d: 'M5 52H25L28 55L25 58H5L2 55Z', e: 'M4 32L7 35V48L4 51L1 48V35Z', f: 'M4 9L7 12V25L4 28L1 25V12Z', g: 'M5 27H25L28 30L25 33H5L2 30Z' };
export function updateClock(el, value) { const font = document.documentElement.dataset.timerFont; if (el.dataset.time === value && el.dataset.renderFont === font)
    return; el.dataset.time = value; el.dataset.renderFont = font ?? ''; if (font !== 'digital') {
    el.textContent = value;
    el.removeAttribute('aria-label');
    return;
} el.setAttribute('aria-label', value); el.innerHTML = Array.from(value, c => digitSegments[c] ? `<svg viewBox="0 0 30 60" aria-hidden="true">${Object.entries(segmentPaths).map(([k, d]) => `<path d="${d}" opacity="${digitSegments[c].includes(k) ? 1 : .075}"/>`).join('')}</svg>` : c === '.' || c === ':' ? `<svg class="clock-punct" viewBox="0 0 10 60" aria-hidden="true">${c === ':' ? '<circle cx="5" cy="21" r="3"/>' : ''}<circle cx="5" cy="53" r="3"/></svg>` : c.replace(/[&<>]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]))).join(''); }
//# sourceMappingURL=clock.js.map