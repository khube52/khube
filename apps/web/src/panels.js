// An explicit interface-motion setting wins over the platform default. Off is always instant.
export const interfaceMotion = () => document.documentElement.dataset.panelMotion === 'on' || (document.documentElement.dataset.panelMotion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches);
export function resizeWidget(start, dx, dy, axis, maxWidth, maxHeight) {
    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
    if (axis === 'x')
        return { ...start, width: clamp(start.width + dx, 150, maxWidth) };
    if (axis === 'y')
        return { ...start, height: clamp(start.height + dy, 76, maxHeight) };
    // Project the pointer movement onto the original diagonal. Preserve aspect ratio.
    const factor = clamp(1 + (dx * start.width + dy * start.height) / (start.width ** 2 + start.height ** 2), Math.min(1, Math.max(150 / start.width, 76 / start.height)), Math.max(1, Math.min(maxWidth / start.width, maxHeight / start.height)));
    return { width: start.width * factor, height: start.height * factor, scale: clamp(start.scale * factor, .65, 2.4) };
}
/** Fit a grid to both dimensions, not to the path the pointer took. Keep text readable
 * in very small windows; the content area can scroll vertically when necessary. */
export function fitWidget(kind, width, height) {
    const metrics = kind === 'metrics', count = 5, maxColumns = metrics ? 3 : 5;
    const innerWidth = Math.max(1, width - 24), innerHeight = Math.max(1, height - (metrics ? 100 : 60));
    const cellWidth = metrics ? 122 : 72, cellHeight = metrics ? 43 : 25, gap = metrics ? 7 : 5;
    let best = { scale: 0, columns: 1 };
    for (let columns = 1; columns <= maxColumns; columns++) {
        const rows = Math.ceil(count / columns);
        const scale = Math.min(1.8, innerWidth / (columns * cellWidth + (columns - 1) * gap), innerHeight / (rows * cellHeight + (rows - 1) * gap));
        // Prefer fewer columns when their fit is essentially the same; avoid a sparse final row.
        if (scale > best.scale + .035)
            best = { scale, columns };
    }
    return { columns: best.columns, scale: Math.max(.85, best.scale) };
}
/** Float individual widgets on desktop; keep their original flow on narrow screens. */
export function movablePanels(panels, reset) {
    const positions = new Map();
    const sizes = new Map();
    const sizeKey = "khube.panelSizes.v1";
    try {
        const data = JSON.parse(localStorage.getItem(sizeKey) ?? "{}");
        for (const [id, v] of Object.entries(data ?? {})) {
            const d = v;
            if (Number.isFinite(d?.width) && Number.isFinite(d?.height))
                sizes.set(id, { width: d.width, height: d.height, scale: Number.isFinite(d.scale) ? Math.max(.65, Math.min(2.4, d.scale)) : 1 });
        }
    }
    catch { }
    const key = 'khube.panelPositions.v1';
    const desktop = () => matchMedia('(min-width:900px)').matches;
    try {
        const data = JSON.parse(localStorage.getItem(key) ?? '{}');
        for (const { id } of panels) {
            const p = data?.[id];
            if (p && Number.isFinite(p.x) && Number.isFinite(p.y))
                positions.set(id, p);
        }
    }
    catch { }
    const save = () => { try {
        localStorage.setItem(key, JSON.stringify(Object.fromEntries(positions)));
        localStorage.setItem(sizeKey, JSON.stringify(Object.fromEntries(sizes)));
    }
    catch { } };
    const clamp = (n, min, max) => Math.min(Math.max(min, max), Math.max(min, n));
    const place = (panel, p) => { panel.classList.add('floating-widget'); const r = panel.getBoundingClientRect(); const x = clamp(p.x, 8, innerWidth - r.width - 8), y = clamp(p.y, 54, innerHeight - r.height - 8); panel.style.left = `${x}px`; panel.style.top = `${y}px`; return { x, y }; };
    const refresh = () => { for (const { id, panel } of panels) {
        const p = positions.get(id), size = sizes.get(id);
        if (desktop() && p && size) {
            panel.style.setProperty("--widget-width", `${clamp(size.width, 150, innerWidth - 16)}px`);
            panel.style.setProperty("--widget-height", `${clamp(size.height, 76, innerHeight - 62)}px`);
            panel.classList.add("sized-widget");
            const fit = fitWidget(id === 'metrics' || id === 'training-stat' ? 'metrics' : 'recent', clamp(size.width, 150, innerWidth - 16), clamp(size.height, 76, innerHeight - 62));
            panel.style.setProperty("--widget-scale", String(id === 'last-solve' ? Math.max(.85, Math.min(1.7, clamp(size.width, 150, innerWidth - 16) / 300)) : id === 'training-alg' ? Math.max(.85, Math.min(1.7, Math.sqrt(clamp(size.width, 150, innerWidth - 16) / 300 * clamp(size.height, 76, innerHeight - 62) / 350))) : fit.scale));
            panel.style.setProperty("--widget-columns", String(fit.columns));
        }
        else {
            panel.classList.remove("sized-widget");
            panel.style.removeProperty("--widget-width");
            panel.style.removeProperty("--widget-height");
            panel.style.removeProperty("--widget-scale");
            panel.style.removeProperty("--widget-columns");
        }
        if (desktop() && p && panel.getClientRects().length) {
            place(panel, p);
        }
        else if (!desktop() || !p) {
            panel.classList.remove('floating-widget');
            panel.style.removeProperty('left');
            panel.style.removeProperty('top');
        }
    } };
    const observer = new ResizeObserver(() => refresh());
    for (const { panel } of panels)
        observer.observe(panel);
    for (const { id, panel, handle } of panels) {
        let drag = null;
        if (id === 'metrics' || id === 'recent' || id === 'training-alg' || id === 'training-stat' || id === 'last-solve') {
            for (const axis of ['x', 'y', 'both']) {
                if (id === 'metrics' && axis === 'y')
                    continue; // Repères follows its content height.
                const grip = document.createElement('button');
                grip.type = 'button';
                grip.className = 'widget-resize' + (axis === 'both' ? '' : ' widget-resize-' + axis);
                grip.textContent = axis === 'both' ? '◢' : '';
                grip.title = axis === 'both' ? 'Redimensionner les deux dimensions proportionnellement (Maj + flèches ou glisser)' : 'Redimensionner ' + (axis === 'x' ? 'la largeur' : 'la hauteur');
                grip.setAttribute('aria-label', grip.title);
                panel.append(grip);
                let resizing = null;
                const initial = (r) => ({ width: r.width, height: r.height, scale: sizes.get(id)?.scale ?? 1 });
                const resize = (r, size, dx, dy, kind) => { positions.set(id, { x: r.left, y: r.top }); sizes.set(id, resizeWidget(size, dx, dy, kind, innerWidth - 16, innerHeight - 62)); refresh(); };
                grip.addEventListener('pointerdown', e => { if (!desktop() || e.button !== 0)
                    return; const rect = panel.getBoundingClientRect(); resizing = { pointer: e.pointerId, x: e.clientX, y: e.clientY, rect, size: initial(rect) }; grip.setPointerCapture(e.pointerId); e.preventDefault(); });
                grip.addEventListener('pointermove', e => { if (resizing?.pointer === e.pointerId)
                    resize(resizing.rect, resizing.size, e.clientX - resizing.x, e.clientY - resizing.y, axis); });
                const stopResize = (e) => { if (resizing?.pointer === e.pointerId) {
                    resizing = null;
                    save();
                } };
                for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
                    grip.addEventListener(event, stopResize);
                grip.addEventListener('keydown', e => { const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }; if (!desktop() || !d[e.key])
                    return; e.preventDefault(); const r = panel.getBoundingClientRect(); resize(r, initial(r), ...d[e.key], axis === 'both' && !e.shiftKey ? (d[e.key][0] ? 'x' : 'y') : axis); save(); });
            }
        }
        const move = (p) => { positions.set(id, place(panel, p)); };
        handle.addEventListener('pointerdown', e => { if (!desktop() || e.button !== 0)
            return; const r = panel.getBoundingClientRect(); drag = { pointer: e.pointerId, startX: e.clientX, startY: e.clientY, left: r.left, top: r.top, moved: false }; handle.setPointerCapture(e.pointerId); e.preventDefault(); });
        handle.addEventListener('pointermove', e => { if (!drag || drag.pointer !== e.pointerId)
            return; const dx = e.clientX - drag.startX, dy = e.clientY - drag.startY; if (!drag.moved && Math.hypot(dx, dy) < 4)
            return; drag.moved = true; panel.classList.add('dragging-widget'); move({ x: drag.left + dx, y: drag.top + dy }); });
        const stop = (e) => { if (!drag || drag.pointer !== e.pointerId)
            return; if (drag.moved)
            save(); drag = null; panel.classList.remove('dragging-widget'); };
        handle.addEventListener('pointerup', stop);
        handle.addEventListener('pointercancel', stop);
        handle.addEventListener('lostpointercapture', stop);
        handle.addEventListener('keydown', e => { const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }; const d = delta[e.key]; if (!desktop() || !d)
            return; e.preventDefault(); const r = panel.getBoundingClientRect(), step = e.shiftKey ? 40 : 10; move({ x: r.left + d[0] * step, y: r.top + d[1] * step }); save(); });
    }
    reset.onclick = () => { positions.clear(); sizes.clear(); save(); refresh(); };
    window.addEventListener('resize', refresh);
    refresh();
    return () => { observer.disconnect(); window.removeEventListener('resize', refresh); };
}
/** Animate actual content height without moving the central stage. Cancel safely on rapid reversals. */
const toggles = new WeakMap();
export function animatePanelToggle(panel, content, paint) {
    const startPanel = panel.getBoundingClientRect().height, start = content.getBoundingClientRect().height;
    for (const a of toggles.get(panel) ?? [])
        a.cancel();
    toggles.delete(panel);
    panel.classList.remove("widget-animating");
    paint();
    if (!content.hidden && content.getBoundingClientRect().height > 0)
        content.inert = false;
    if (!interfaceMotion() || !panel.getClientRects().length)
        return;
    const end = content.getBoundingClientRect().height, endPanel = panel.getBoundingClientRect().height, wasHidden = content.hidden;
    if (Math.abs(start - end) < 1)
        return;
    if (wasHidden) {
        content.hidden = false;
        content.inert = true;
    }
    panel.classList.add("widget-animating");
    const options = { duration: 250, easing: 'cubic-bezier(.22,.7,.25,1)' };
    const a = content.animate([{ height: start + 'px', opacity: start > 0 ? 1 : 0, overflow: 'hidden' }, { height: end + 'px', opacity: end > 0 ? 1 : 0, overflow: 'hidden' }], options);
    const b = panel.animate([{ height: startPanel + 'px', overflow: 'hidden' }, { height: endPanel + 'px', overflow: 'hidden' }], options);
    const group = [a, b];
    toggles.set(panel, group);
    b.onfinish = () => { if (toggles.get(panel) !== group)
        return; toggles.delete(panel); panel.classList.remove("widget-animating"); if (wasHidden) {
        content.hidden = true;
        content.inert = false;
    } };
    // A rapid reversal must measure the current geometry, then apply the new semantic state.
    if (!wasHidden)
        content.inert = false;
}
//# sourceMappingURL=panels.js.map