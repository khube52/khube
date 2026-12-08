/** Float individual widgets on desktop; keep their original flow on narrow screens. */
export function movablePanels(panels, reset) {
    const positions = new Map();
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
    }
    catch { } };
    const clamp = (n, min, max) => Math.min(Math.max(min, max), Math.max(min, n));
    const place = (panel, p) => { panel.classList.add('floating-widget'); const r = panel.getBoundingClientRect(); const x = clamp(p.x, 8, innerWidth - r.width - 8), y = clamp(p.y, 54, innerHeight - r.height - 8); panel.style.left = `${x}px`; panel.style.top = `${y}px`; return { x, y }; };
    const refresh = () => { for (const { id, panel } of panels) {
        const p = positions.get(id);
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
    reset.onclick = () => { positions.clear(); save(); refresh(); };
    window.addEventListener('resize', refresh);
    refresh();
    return () => { observer.disconnect(); window.removeEventListener('resize', refresh); };
}
//# sourceMappingURL=panels.js.map