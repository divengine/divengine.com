// The demo's 3D view: the campus (assets/js/campus-scene.js) under a strategic camera the visitor controls
// (camera.js). The camera never moves on its own: camera moves are short eased transitions, instant under
// reduced motion.
//
// Since task 597 the campus's people go about their academic life (campus-people.js). The scene is drawn
// only when something changes: a gesture, a key, a button, a selection, the lab opening, or the people
// moving. The people move only while all of this holds: the campus is shown (not inside the lab), the tab
// is visible, the visitor has not paused them, the system does not ask for reduced motion, and the visitor
// did something in the last two minutes; then they stop where they are, and come back to life with the
// next interaction. Their frames are drawn at most about 30 times a second. Under reduced motion they keep
// one still frame.
//
// A view has the same interface in 3D and 2D (view2d.js), so that the app does not care which one runs:
//   select(id | null)        highlights a space (footprint, pin and name) and frames it; null: overview
//   show(view)               "welcome" | "campus" | "lab" | "activity": outside, or inside the lab
//   setLab({ dark, presence, operatorChosen, light })   the lab's scene follows the activity
//   rotate(deg), zoom(factor), pan(right, forward), panTo(x, z), resetView()   camera (hasCamera = true)
//   setInset({ right, bottom })   pixels of the stage covered by the HUD: the scene is framed in the rest
//   hasLife, setLifePaused(bool)  the people's life (hasLife is false under reduced motion)
//   dispose()                frees the renderer, its context and the GPU memory
// Picks on the scene call onPick(spaceId); every drawn camera calls onCamera(rig) (the minimap).
import { clampRig, panRig, bindGestures } from "./camera.js";

export async function createView3D(stage, raw, { reduced, names, seed = 1, onPick, onCamera = () => {} }) {
  const THREE = await import("../../vendor/three/three-campus.min.js");
  const { buildCampus, rigPosition, mixRig } = await import("../campus-scene.js");
  const { POSES } = await import("../campus-people.js");
  const small = window.matchMedia("(max-width: 760px)").matches;
  const modest = small || (navigator.hardwareConcurrency || 4) <= 2;

  const renderer = new THREE.WebGLRenderer({ antialias: !modest, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, modest ? 1 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.className = "demo-canvas";
  canvas.setAttribute("aria-hidden", "true"); // the same choices are in the HTML list, panel and keys
  canvas.tabIndex = -1;

  const world = buildCampus(THREE, raw.campus, { modest, seed });
  const { scene, pickables, centers, lab } = world;
  const camera = new THREE.PerspectiveCamera(32, 1.5, 0.1, 200);
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  const sun = world.sun;
  const day = { hemi: hemi.intensity, sun: sun.intensity, sky: scene.background.clone() };
  const spaces = Object.fromEntries(raw.campus.spaces.map((s) => [s.id, s]));

  // The selection: a navy footprint on the ground, a pin over the roof, and the name in HTML
  const pin = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 12), new THREE.MeshLambertMaterial({ color: 0x142846 }));
  cone.rotation.x = Math.PI;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshLambertMaterial({ color: 0x8fa6cc }));
  ball.position.y = 0.42;
  pin.add(cone, ball);
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x142846, transparent: true, opacity: 0.32, depthWrite: false }));
  foot.rotation.x = -Math.PI / 2;
  pin.visible = foot.visible = false;
  scene.add(pin, foot);
  const tag = (cls) => { const d = document.createElement("div"); d.className = "demo-tag " + cls; d.hidden = true; d.setAttribute("aria-hidden", "true"); return d; };
  const selTag = tag("demo-tag--selected"), hoverTag = tag("demo-tag--hover");

  const g = raw.campus.grid;
  const OVERVIEW = { t: [g / 2, 0.3, g / 2 + 0.2], r: 26, az: 40, el: 40 };
  const labSpace = spaces.lab;
  const INSIDE = { t: [labSpace.at[0] + 1, 0.6, labSpace.at[1] + 1.05], r: 4.33, az: 34, el: 19.3, wide: false };
  let cur = { ...OVERVIEW }, user = { ...OVERVIEW };
  let view = "welcome", selected = null, hovered = null;
  let W = 860, H = 573, inset = { right: 0, bottom: 0 };
  const outside = () => view === "campus" || view === "welcome";
  const freeAspect = () => Math.max(0.3, (W - inset.right) / Math.max(1, H - inset.bottom));
  const fit = () => Math.max(1, Math.pow(1.5 / freeAspect(), 0.8));
  const look = new THREE.Vector3();
  const aim = (gg) => { camera.position.set(...rigPosition(gg, fit())); look.set(...gg.t); camera.lookAt(look); cur = gg; };

  // Drawing on demand, and short tweens on requestAnimationFrame (browsers pause it in hidden tabs)
  let frame = 0, tween = null, openNow = 0, dirty = false;
  // The people's life: its own clock, which advances only while they may move (see the top of this file)
  const IDLE_MS = 120000, LIFE_MS = 33;
  const life = { clock: 6, paused: false, last: 0, drawn: 0, active: performance.now() };
  const lifeRuns = () => !reduced && !life.paused && outside() && !document.hidden && performance.now() - life.active < IDLE_MS;
  world.life.update(life.clock);
  const v3 = new THREE.Vector3();
  function place(el, id, lift) {
    if (!id || !outside()) { el.hidden = true; return; }
    const c = centers[id], s = spaces[id];
    v3.set(c[0], (s.h && !s.kind ? s.h / 22 : 0.4) + lift, c[2]).project(camera);
    if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) { el.hidden = true; return; }
    el.hidden = false;
    el.style.transform = `translate(${(((v3.x + 1) / 2) * W).toFixed(1)}px, ${(((1 - v3.y) / 2) * H).toFixed(1)}px) translate(-50%, -100%)`;
  }
  // notify: tell the minimap where the camera is (not when only the people moved)
  const draw = (notify = true) => {
    world.flush();
    renderer.render(scene, camera);
    place(selTag, selected, 1.3);
    place(hoverTag, hovered !== selected ? hovered : null, 0.35);
    if (notify) onCamera(cur);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(step); };
  const request = () => { dirty = true; schedule(); };
  function step(ts) {
    frame = 0;
    if (tween) {
      if (!tween.start) tween.start = ts;
      const k = Math.min(1, (ts - tween.start) / tween.ms);
      tween.fn(k);
      if (k >= 1) tween = null;
      dirty = true;
    }
    const moved = dirty; // anything but the people
    if (lifeRuns()) {
      if (!life.last) life.last = ts;
      if (ts - life.drawn >= LIFE_MS) {
        life.clock += Math.min(ts - life.last, 100) / 1000;
        life.last = life.drawn = ts;
        world.life.update(life.clock);
        dirty = true;
      }
    } else life.last = 0;
    if (dirty) { dirty = false; draw(moved); }
    if (tween || lifeRuns()) schedule();
  }
  // Any interaction keeps the people alive (or wakes them); a hidden tab stops them, a shown one resumes
  const poke = () => { life.active = performance.now(); if (lifeRuns()) schedule(); };
  const onVisible = () => { if (!document.hidden) poke(); };
  const pokeEvents = ["pointerdown", "pointermove", "keydown", "wheel"];
  pokeEvents.forEach((ev) => window.addEventListener(ev, poke, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", onVisible);
  const animate = (ms, fn) => {
    if (reduced || ms <= 0) { fn(1); tween = null; request(); return; }
    tween = { ms, fn, start: 0 };
    request();
  };
  const moveTo = (target, ms = 1100, lift = true) => {
    const from = { ...cur };
    animate(ms, (k) => aim(mixRig(from, target, k, lift)));
  };
  // A gesture: straight there, inside the limits
  const setUser = (rig) => { tween = null; user = clampRig(rig, g); aim(user); request(); };
  const setOpen = (target, ms = 900) => {
    const from = openNow;
    animate(ms, (k) => {
      openNow = from + (target - from) * k;
      if (lab.setOpen(openNow)) renderer.shadowMap.needsUpdate = true;
    });
  };

  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function pickAt(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData.space : null;
  }
  function setHover(id) {
    if (id === hovered) return;
    hovered = id;
    hoverTag.textContent = id ? names[id] : "";
    canvas.style.cursor = id ? "pointer" : outside() ? "grab" : "default";
    request();
  }
  const unbind = bindGestures(canvas, {
    getRig: () => ({ ...cur }),
    setRig: setUser,
    enabled: outside,
    height: () => H,
    onTap: (e) => { const id = pickAt(e); if (id) onPick(id); },
    onHover: (e) => setHover(pickAt(e)),
  });
  const leave = () => setHover(null);
  canvas.addEventListener("pointerleave", leave);

  function resize() {
    W = stage.clientWidth || 860;
    H = stage.clientHeight || 573;
    renderer.setSize(W, H, false);
    // the HUD covers part of the stage: frame the scene in the part that stays free
    const fw = W + inset.right, fh = H + inset.bottom;
    camera.aspect = fw / fh;
    camera.setViewOffset(fw, fh, inset.right, inset.bottom, W, H);
    camera.updateProjectionMatrix();
    aim(cur);
    draw();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  stage.append(canvas, hoverTag, selTag);
  aim(OVERVIEW);
  renderer.shadowMap.needsUpdate = true;
  resize();
  poke();

  const setDaylight = (dark) => {
    hemi.intensity = dark ? day.hemi * 0.35 : day.hemi;
    sun.intensity = dark ? day.sun * 0.15 : day.sun;
    scene.background.copy(day.sky).multiplyScalar(dark ? 0.45 : 1);
    scene.fog.color.copy(scene.background);
  };
  const showMarks = () => { pin.visible = foot.visible = outside() && !!selected; };
  // Inside the lab the two students hold still poses (nothing loops while the visitor works): one at the
  // bench, hands on the circuit; the other watching, who raises an arm when the lamp lights
  function studentsPose(lit) {
    lab.A.pose = POSES.computer(0); lab.A.pose.nod = 0.45; lab.A.pose.turn = 0;
    lab.B.pose = POSES.talk(0, false); lab.B.pose.turn = -0.2;
    if (lit) { lab.B.pose.shR = -2.6; lab.B.pose.elR = -0.2; lab.B.pose.nod = -0.15; }
  }

  return {
    hasCamera: true,
    select(id) {
      selected = id;
      if (!id) { showMarks(); user = { ...OVERVIEW }; moveTo(OVERVIEW); return; }
      const c = centers[id], s = spaces[id];
      const top = s.h && !s.kind ? s.h / 22 + 0.6 : 1.6;
      pin.position.set(c[0], top + (id === "lab" ? 0.2 : 0), c[2]);
      foot.scale.set(s.size[0] + 0.6, s.size[1] + 0.6, 1);
      foot.position.set(c[0], 0.03, c[2]);
      selTag.textContent = names[id];
      showMarks();
      user = clampRig({ t: [c[0], 0.6, c[2]], r: Math.min(cur.r, 13), az: cur.az, el: Math.max(cur.el, 32) }, g);
      moveTo(user);
    },
    show(v) {
      const wasInside = view === "lab" || view === "activity";
      view = v;
      const inside = !outside();
      showMarks();
      if (inside) setHover(null);
      lab.A.visible = lab.B.visible = inside;
      if (inside && !wasInside) {
        lab.put(lab.A, lab.spotA, Math.PI);
        lab.put(lab.B, lab.spotB, -Math.PI * 0.75);
        studentsPose(false);
        setOpen(1);
        moveTo(INSIDE, 1300, false);
      }
      if (!inside && wasInside) {
        setDaylight(false);
        lab.setCircuit({});
        setOpen(0);
        moveTo(user, 1300);
        poke(); // the people take up their life where they left it
      }
      canvas.style.cursor = inside ? "default" : "grab";
      request();
    },
    setLab({ dark = false, presence = true, operatorChosen = false, light = false }) {
      if (outside()) return;
      setDaylight(view === "activity" && dark);
      lab.A.visible = view === "lab" || presence;
      lab.B.visible = view === "lab" || presence;
      lab.setCircuit({ wired: operatorChosen ? 1 : 0, leverOn: light ? 1 : 0, light: light ? 1 : 0 });
      studentsPose(light);
      request();
    },
    hasLife: !reduced,
    setLifePaused(on) { life.paused = !!on; if (!on) poke(); },
    rotate(deg) { if (outside()) { user = clampRig({ ...cur, az: cur.az + deg }, g); moveTo(user, 450, false); } },
    zoom(f) { if (outside()) { user = clampRig({ ...cur, r: cur.r * f }, g); moveTo(user, 400, false); } },
    pan(right, forward) { if (outside()) { user = clampRig(panRig(cur, right * cur.r, forward * cur.r), g); moveTo(user, 300, false); } },
    panTo(x, z) { if (outside()) { user = clampRig({ ...cur, t: [x, cur.t[1], z] }, g); moveTo(user, 600, false); } },
    resetView() { user = { ...OVERVIEW }; moveTo(OVERVIEW); },
    setInset(next) {
      const n = { right: Math.max(0, Math.round(next.right)), bottom: Math.max(0, Math.round(next.bottom)) };
      if (n.right === inset.right && n.bottom === inset.bottom) return;
      inset = n;
      resize();
    },
    dispose() {
      if (frame) cancelAnimationFrame(frame);
      pokeEvents.forEach((ev) => window.removeEventListener(ev, poke, { capture: true }));
      document.removeEventListener("visibilitychange", onVisible);
      ro.disconnect();
      unbind();
      canvas.removeEventListener("pointerleave", leave);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const m = o.material;
        (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { if (x.map) x.map.dispose(); x.dispose(); });
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      selTag.remove();
      hoverTag.remove();
    },
  };
}
