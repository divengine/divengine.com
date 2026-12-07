// The demo's minimap: the campus seen from above, in the same grid coordinates as the 3D scene
// (_build/campus.json: x = at[0], z = at[1]), drawn as a small SVG. No second renderer: it is a few
// rectangles and a marker. It shows where the camera looks, and is a shortcut for the mouse: a click on
// a place selects it, a click on the ground moves the camera there. It is hidden from assistive technology
// because the list of places and the camera keys do the same.
//   createMinimap(box, campus, spaces, { onPick, onPan }) -> { update(rig), select(id), dispose() }

const NS = "http://www.w3.org/2000/svg";

export function createMinimap(box, campus, spaces, { onPick, onPan }) {
  const g = campus.grid, pad = 0.6;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `${-pad} ${-pad} ${g + 2 * pad} ${g + 2 * pad}`);
  svg.setAttribute("class", "demo-minimap-svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const status = Object.fromEntries(spaces.map((s) => [s.id, s.status]));
  const name = Object.fromEntries(spaces.map((s) => [s.id, s.name]));
  svg.innerHTML = `<rect class="mm-ground" x="${-pad}" y="${-pad}" width="${g + 2 * pad}" height="${g + 2 * pad}" rx="0.6"/>
    ${campus.spaces.map((s) => `<rect class="mm-space mm-${s.kind || "building"}${status[s.id] === "available" ? " mm-open" : ""}" data-space="${s.id}"
      x="${s.at[0]}" y="${s.at[1]}" width="${s.size[0]}" height="${s.size[1]}" rx="0.15"><title>${name[s.id]}</title></rect>`).join("")}
    <g class="mm-eye"><path class="mm-cone" d="M0 0 L-1.6 -3.2 L1.6 -3.2 Z"/><circle class="mm-dot" r="0.35"/></g>`;
  box.append(svg);
  const eye = svg.querySelector(".mm-eye");

  svg.addEventListener("click", (e) => {
    const r = e.target.closest?.("[data-space]");
    if (r) { onPick(r.dataset.space); return; }
    const pt = svg.createSVGPoint ? svg.createSVGPoint() : null;
    const m = svg.getScreenCTM?.();
    if (!pt || !m) return;
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(m.inverse());
    onPan(p.x, p.y);
  });

  return {
    update(rig) {
      // the camera looks from its azimuth towards the target: the cone points the way it looks
      eye.setAttribute("transform", `translate(${rig.t[0].toFixed(2)} ${rig.t[2].toFixed(2)}) rotate(${(-rig.az).toFixed(1)})`);
    },
    select(id) {
      svg.querySelectorAll("[data-space]").forEach((r) => r.classList.toggle("is-selected", r.dataset.space === id));
    },
    dispose() { svg.remove(); },
  };
}
