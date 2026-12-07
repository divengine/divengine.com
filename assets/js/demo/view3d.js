// The demo's 3D view: the v0.3 campus (assets/js/campus-scene.js), with a camera the visitor controls.
// Nothing moves on its own: the scene is drawn only when something changes (a drag, a button, a selection,
// the lab opening), and camera moves are short eased transitions, instant under reduced motion.
//
// A view has the same interface in 3D and 2D (view2d.js), so that the app does not care which one runs:
//   select(id | null)        marks a space and turns the camera towards it (null: back to the overview)
//   show(view)               "welcome" | "campus" | "lab" | "activity": outside, or inside the lab
//   setLab({ dark, presence, operatorChosen, light })   the lab's scene follows the activity
//   rotate(deg), zoom(factor), resetView()               camera controls (3D only; hasCamera = true)
//   dispose()                frees the renderer, its context and the GPU memory
// Picks on the scene call onPick(spaceId).

export async function createView3D(stage, raw, { reduced, onPick }) {
  const THREE = await import("../../vendor/three/three-campus.min.js");
  const { buildCampus, rigPosition, mixRig } = await import("../campus-scene.js");
  const small = window.matchMedia("(max-width: 700px)").matches;
  const modest = small || (navigator.hardwareConcurrency || 4) <= 2;

  const renderer = new THREE.WebGLRenderer({ antialias: !modest, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, modest ? 1 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.className = "demo-canvas";
  canvas.setAttribute("aria-hidden", "true"); // the same choices are in the HTML list and panel
  canvas.tabIndex = -1;

  const world = buildCampus(THREE, raw.campus, { modest });
  const { scene, pickables, centers, lab } = world;
  world.moveWalkers(4); // people stand where they are: nothing walks in the demo
  const camera = new THREE.PerspectiveCamera(32, 1.5, 0.1, 200);
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  const sun = world.sun;
  const day = { hemi: hemi.intensity, sun: sun.intensity, sky: scene.background.clone() };

  // A marker over the selected space: a navy pin
  const pin = new THREE.Group();
  const pinMat = new THREE.MeshLambertMaterial({ color: 0x142846 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 12), pinMat);
  cone.rotation.x = Math.PI;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshLambertMaterial({ color: 0x8fa6cc }));
  ball.position.y = 0.42;
  pin.add(cone, ball);
  pin.visible = false;
  scene.add(pin);

  const g = raw.campus.grid;
  const labSpace = raw.campus.spaces.find((s) => s.id === "lab");
  const OVERVIEW = { t: [g / 2, 0.3, g / 2 + 0.2], r: 26, az: 40, el: 38 };
  const INSIDE = { t: [labSpace.at[0] + 1, 0.6, labSpace.at[1] + 1.05], r: 4.33, az: 34, el: 19.3, wide: false };
  let cur = { ...OVERVIEW }, user = { ...OVERVIEW };
  let view = "welcome", selected = null;
  const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, 0.8));
  const look = new THREE.Vector3();
  const aim = (gg) => { camera.position.set(...rigPosition(gg, fit())); look.set(...gg.t); camera.lookAt(look); cur = gg; };

  // Drawing on demand, and short tweens on requestAnimationFrame (browsers pause it in hidden tabs)
  let frame = 0, tween = null, openNow = 0;
  const draw = () => { renderer.render(scene, camera); };
  const request = () => { if (!frame) frame = requestAnimationFrame(step); };
  function step(ts) {
    frame = 0;
    if (tween) {
      if (!tween.start) tween.start = ts;
      const k = Math.min(1, (ts - tween.start) / tween.ms);
      tween.fn(k);
      if (k >= 1) tween = null;
      else request();
    }
    draw();
  }
  const animate = (ms, fn) => {
    if (reduced || ms <= 0) { fn(1); tween = null; request(); return; }
    tween = { ms, fn, start: 0 };
    request();
  };
  const moveTo = (target, ms = 1100, lift = true) => {
    const from = { ...cur };
    animate(ms, (k) => aim(mixRig(from, target, k, lift)));
  };
  const setOpen = (target, ms = 900) => {
    const from = openNow;
    animate(ms, (k) => {
      openNow = from + (target - from) * k;
      if (lab.setOpen(openNow)) renderer.shadowMap.needsUpdate = true;
    });
  };

  function focusOn(id) {
    const c = centers[id];
    const t = [c[0], 0.6, c[2]];
    user = { t, r: 11, az: cur.az, el: 30 };
    moveTo(user);
  }

  // Pointer: drag to turn around the campus, click (without dragging) to select a space
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => { if (view === "activity" || view === "lab") return; drag = { x: e.clientX, y: e.clientY, moved: false, az: cur.az, el: cur.el }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) {
      if (view !== "campus" && view !== "welcome") return;
      const id = pickAt(e);
      canvas.style.cursor = id ? "pointer" : "grab";
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    tween = null;
    user = { ...cur, az: drag.az - dx * 0.35, el: Math.max(16, Math.min(64, drag.el + dy * 0.2)) };
    aim(user);
    request();
  });
  const endDrag = (e) => {
    if (!drag) return;
    const clicked = !drag.moved;
    drag = null;
    if (clicked) { const id = pickAt(e); if (id) onPick(id); }
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", () => (drag = null));
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function pickAt(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData.space : null;
  }

  function resize() {
    const w = stage.clientWidth || 860, h = stage.clientHeight || 573;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    aim(cur);
    draw();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  stage.append(canvas);
  aim(OVERVIEW);
  renderer.shadowMap.needsUpdate = true;
  resize();

  const setDaylight = (dark) => {
    hemi.intensity = dark ? day.hemi * 0.35 : day.hemi;
    sun.intensity = dark ? day.sun * 0.15 : day.sun;
    scene.background.copy(day.sky).multiplyScalar(dark ? 0.45 : 1);
    scene.fog.color.copy(scene.background);
  };

  return {
    hasCamera: true,
    select(id) {
      selected = id;
      if (!id) { pin.visible = false; user = { ...OVERVIEW }; moveTo(OVERVIEW); return; }
      const c = centers[id];
      const s = raw.campus.spaces.find((x) => x.id === id);
      const top = s.h && !s.kind ? s.h / 22 + 0.6 : 1.6;
      pin.position.set(c[0], top + (id === "lab" ? 0.2 : 0), c[2]);
      pin.visible = view === "campus" || view === "welcome";
      focusOn(id);
    },
    show(v) {
      const was = view;
      view = v;
      const inside = v === "lab" || v === "activity";
      pin.visible = !inside && !!selected;
      lab.A.visible = lab.B.visible = inside;
      if (inside && !(was === "lab" || was === "activity")) {
        lab.put(lab.A, lab.spotA, Math.PI);
        lab.put(lab.B, lab.spotB, -Math.PI * 0.75);
        setOpen(1);
        moveTo(INSIDE, 1300, false);
      }
      if (!inside && (was === "lab" || was === "activity")) {
        setDaylight(false);
        lab.setCircuit({});
        setOpen(0);
        moveTo(selected ? user : OVERVIEW, 1300);
      }
      canvas.style.cursor = inside ? "default" : "grab";
      request();
    },
    setLab({ dark = false, presence = true, operatorChosen = false, light = false }) {
      if (view !== "lab" && view !== "activity") return;
      setDaylight(view === "activity" && dark);
      lab.A.visible = view === "lab" || presence;
      lab.B.visible = view === "lab" || presence;
      lab.setCircuit({ wired: operatorChosen ? 1 : 0, leverOn: light ? 1 : 0, light: light ? 1 : 0 });
      request();
    },
    rotate(deg) { user = { ...cur, az: cur.az + deg }; moveTo(user, 500, false); },
    zoom(f) { user = { ...cur, r: Math.max(7, Math.min(34, cur.r * f)) }; moveTo(user, 400, false); },
    resetView() { selected = null; pin.visible = false; user = { ...OVERVIEW }; moveTo(OVERVIEW); },
    dispose() {
      if (frame) cancelAnimationFrame(frame);
      ro.disconnect();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const m = o.material;
        (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { if (x.map) x.map.dispose(); x.dispose(); });
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
