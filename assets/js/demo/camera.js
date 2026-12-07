// The demo's strategic camera: a rig { t, r, az, el } (target, distance, azimuth and elevation in degrees,
// as in campus-scene.js) kept inside the campus, and the gestures that move it. No Three.js here and no
// drawing: view3d.js owns the renderer and calls these functions.
//
//   clampRig(rig, grid)          the limits: target over the campus, distance and elevation bounded
//   panRig(rig, right, forward)  moves the target along the ground, in the camera's own directions
//   bindGestures(el, options)    mouse, touch and wheel on the canvas:
//     drag (one finger, left button)            pans
//     right button or Shift + drag              turns (azimuth) and tilts (elevation)
//     two fingers                               pinch to zoom, twist to turn, move together to pan
//     wheel (only over the canvas)              zooms; panels keep their own scroll
//     a press without moving (< 6 px, < 600 ms) is a tap: onTap(event); a drag never selects
// The keyboard and the visible buttons are in app.js, and call the same functions through the view.

export const LIMITS = { rMin: 7, rMax: 34, elMin: 22, elMax: 66, margin: 0.5 };
const FOV_TAN = Math.tan((32 / 2) * Math.PI / 180);

export function clampRig(rig, grid) {
  const lo = -LIMITS.margin, hi = grid + LIMITS.margin;
  const c = (v, a, b) => Math.max(a, Math.min(b, v));
  return {
    ...rig,
    t: [c(rig.t[0], lo, hi), rig.t[1], c(rig.t[2], lo, hi)],
    r: c(rig.r, LIMITS.rMin, LIMITS.rMax),
    el: c(rig.el, LIMITS.elMin, LIMITS.elMax),
  };
}

// right and forward are in ground units; forward is away from the camera
export function panRig(rig, right, forward) {
  const a = (rig.az * Math.PI) / 180;
  const rx = Math.cos(a), rz = -Math.sin(a), fx = -Math.sin(a), fz = -Math.cos(a);
  return { ...rig, t: [rig.t[0] + rx * right + fx * forward, rig.t[1], rig.t[2] + rz * right + fz * forward] };
}

// Ground units per screen pixel at the target, for a drawing area `h` pixels high
export const unitsPerPixel = (rig, h) => (2 * rig.r * FOV_TAN) / Math.max(1, h);

export function bindGestures(el, { getRig, setRig, enabled, onTap, onHover, height }) {
  const pts = new Map();
  let start = null, base = null, pinch = null;
  const two = () => [...pts.values()];
  const geometry = () => {
    const [a, b] = two();
    return { d: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };

  function down(e) {
    if (!enabled()) return;
    el.setPointerCapture?.(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    base = getRig();
    if (pts.size === 1) start = { x: e.clientX, y: e.clientY, at: performance.now(), moved: false, turn: e.button === 2 || e.shiftKey };
    else if (pts.size === 2) { pinch = geometry(); if (start) start.moved = true; }
  }
  function move(e) {
    if (!pts.has(e.pointerId)) { if (enabled() && e.pointerType === "mouse") onHover?.(e); return; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size >= 2 && pinch) {
      const g = geometry(), u = unitsPerPixel(base, height());
      let rig = { ...base, r: base.r * (pinch.d / Math.max(20, g.d)), az: base.az - ((g.ang - pinch.ang) * 180) / Math.PI };
      rig = panRig(rig, -(g.mx - pinch.mx) * u, ((g.my - pinch.my) * u) / Math.sin((base.el * Math.PI) / 180));
      setRig(rig);
      return;
    }
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!start.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
    start.moved = true;
    if (start.turn) setRig({ ...base, az: base.az - dx * 0.35, el: base.el + dy * 0.2 });
    else {
      const u = unitsPerPixel(base, height());
      setRig(panRig(base, -dx * u, (dy * u) / Math.sin((base.el * Math.PI) / 180)));
    }
  }
  function up(e) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 0) {
      const tap = start && !start.moved && performance.now() - start.at < 600;
      start = null;
      pinch = null;
      if (tap && enabled()) onTap(e);
    } else {
      // one finger left after a pinch: carry on panning from here, never a tap
      const [p] = two();
      base = getRig();
      pinch = null;
      start = { x: p.x, y: p.y, at: 0, moved: true, turn: false };
    }
  }
  function cancel(e) { pts.delete(e.pointerId); if (!pts.size) { start = null; pinch = null; } }
  function wheel(e) {
    if (!enabled()) return;
    e.preventDefault();
    const rig = getRig();
    setRig({ ...rig, r: rig.r * Math.exp(Math.max(-1, Math.min(1, e.deltaY / 400))) });
  }
  const ctx = (e) => e.preventDefault();
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", cancel);
  el.addEventListener("wheel", wheel, { passive: false });
  el.addEventListener("contextmenu", ctx);
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", cancel);
    el.removeEventListener("wheel", wheel);
    el.removeEventListener("contextmenu", ctx);
  };
}
