// The demo's 2D view, used without WebGL (or if the 3D view fails): the campus map as a picture (the SVG
// campus drawn at build time), and inside the lab a small drawing in HTML and CSS whose lamp, light and
// students follow the activity. Same interface as view3d.js, without camera controls (hasCamera = false);
// spaces are chosen in the HTML list of places, which is the same in both views.

export function createView2D(stage, raw) {
  const wrap = document.createElement("div");
  wrap.className = "demo-2d";
  wrap.innerHTML = `
    <img class="demo-2d-map" src="/assets/img/art/campus-en.svg" alt="Map of the campus with its eight places: ${raw.campus.spaces.map((s) => s.name.en).join(", ")}." width="860" height="573">
    <div class="demo-2d-lab" hidden>
      <div class="lab2d-room">
        <div class="lab2d-window"></div>
        <div class="lab2d-shelf"></div>
        <div class="lab2d-bench">
          <span class="lab2d-battery"></span><span class="lab2d-wire"></span><span class="lab2d-switch"></span><span class="lab2d-wire"></span>
          <span class="lab2d-lamp"></span>
        </div>
        <div class="lab2d-people"><span class="lab2d-person"></span><span class="lab2d-person lab2d-person--b"></span></div>
      </div>
    </div>
    <p class="demo-2d-note">2D view: this browser cannot show the 3D campus, so the map is a picture. Choose a place in Places.</p>`;
  stage.append(wrap);
  const map = wrap.querySelector(".demo-2d-map"), labEl = wrap.querySelector(".demo-2d-lab");
  let view = "welcome";
  return {
    hasCamera: false,
    select() {},
    show(v) {
      view = v;
      const inside = v === "lab" || v === "activity";
      map.hidden = inside;
      labEl.hidden = !inside;
      if (!inside) labEl.className = "demo-2d-lab";
    },
    setLab({ dark = false, presence = true, operatorChosen = false, light = false }) {
      labEl.classList.toggle("is-dark", view === "activity" && dark);
      labEl.classList.toggle("is-empty", view === "activity" && !presence);
      labEl.classList.toggle("is-wired", operatorChosen);
      labEl.classList.toggle("is-lit", light);
    },
    rotate() {}, zoom() {}, pan() {}, panTo() {}, resetView() {},
    // the HUD covers part of the stage: the picture and the lab are drawn in the rest
    setInset({ right = 0, bottom = 0 }) { wrap.style.right = `${Math.max(0, right)}px`; wrap.style.bottom = `${Math.max(0, bottom)}px`; },
    dispose() { wrap.remove(); },
  };
}
