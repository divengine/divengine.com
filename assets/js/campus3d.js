// Campus v0.2, a vertical slice in 3D: the Science Lab (task 594). An experiment to compare with the SVG
// campus (v0.1, assets/js/campus.js), which stays in the page as the reference and the fallback.
//
// One short sequence: the camera leaves the campus map for the Science Lab, the lab opens (its front walls
// fade, its roof lifts), two students build a simple circuit (battery, switch, lamp), close the switch and
// the lamp lights up; then the lab closes and the camera returns to the map. "Visit the lab" (or a click on
// the lab) and "Back to the map" jump in the sequence; Pause stops it. The caption carries a real link to
// Youth Development.
//
// It loads only when it can help: WebGL available, no prefers-reduced-motion, and the campus on screen.
// Three.js (r187, MIT) is served from this site: assets/vendor/three/, a bundle of only the classes used
// here (_build/three/). Until it loads, and whenever it cannot, the SVG campus is what visitors see. The
// campus data (spaces, people) is the same JSON the SVG campus reads. ?campus=svg keeps the SVG campus.
const root = document.querySelector(".campus");
const params = new URLSearchParams(location.search);
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) {
    return false;
  }
}

if (root && params.get("campus") !== "svg" && !reduced.matches && webgl()) {
  // Wait until the campus is on screen and the browser is idle, then load Three.js
  const io = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    const go = () => start().catch(() => fallBack());
    if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 1500 });
    else setTimeout(go, 200);
  }, { threshold: 0.1 });
  io.observe(root);
}

let fallBack = () => {};

async function start() {
  const THREE = await import("../vendor/three/three-campus.min.js");
  const data = JSON.parse(root.querySelector(".campus-data").textContent);
  const stage = root.querySelector(".campus-stage");
  const small = window.matchMedia("(max-width: 560px)").matches;
  const modest = small || (navigator.hardwareConcurrency || 4) <= 2;

  const C = { navy: 0x142846, black: 0x0c0f16, steel: 0x3d5a87, accent: 0x8fa6cc, slate: 0x5a6a84, grey: 0xc8d0db, mist: 0xe3e7ee, cloud: 0xeef1f6, white: 0xffffff };
  const H = 1 / 22; // SVG heights (px) to scene units
  const lab = data.spaces.find((s) => s.id === "lab");
  const youth = data.scenes.find((s) => s.id === "lab");

  // ---------------------------------------------------------------- renderer, scene, camera
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !modest, alpha: false, powerPreference: "low-power" });
  } catch (e) {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, modest ? 1 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = "campus-3d";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "A three-dimensional concept view of the campus and its Science Lab, where two students build a simple electric circuit");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.cloud);
  const camera = new THREE.PerspectiveCamera(32, 860 / 573, 0.1, 200);
  scene.add(new THREE.HemisphereLight(C.white, 0xb8c2d2, 2.2));
  const sun = new THREE.DirectionalLight(C.white, 1.6);
  sun.position.set(8, 14, 5);
  scene.add(sun);

  const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const block = (w, h, d, m, x, y, z) => { const o = mesh(boxGeo, m, x, y, z); o.scale.set(w, h, d); return o; };

  // ---------------------------------------------------------------- the campus, simplified
  const N = data.grid;
  scene.add(block(N + 0.6, 0.2, N + 0.6, mat(C.white), N / 2, -0.1, N / 2));
  const pathMat = mat(C.mist);
  const node = (name) => data.spots[name] || doorOf(data.spaces.find((s) => s.id === name));
  function doorOf(s) { return [s.at[0] + s.size[0] / 2, s.at[1] + s.size[1] + 0.55]; }
  for (const chain of data.paths) {
    for (let i = 0; i < chain.length - 1; i++) {
      const [a, b] = [node(chain[i]), node(chain[i + 1])];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const p = block(len + 0.4, 0.02, 0.4, pathMat, (a[0] + b[0]) / 2, 0.01, (a[1] + b[1]) / 2);
      p.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      scene.add(p);
    }
  }
  const treeTrunk = mat(C.slate), treeTop = mat(C.accent);
  const cone = new THREE.ConeGeometry(0.32, 0.8, modest ? 6 : 8);
  const tree = (x, z, k = 1) => {
    const g = new THREE.Group();
    g.add(block(0.08, 0.35, 0.08, treeTrunk, 0, 0.17, 0));
    const top = mesh(cone, treeTop, 0, 0.7, 0);
    g.add(top);
    g.position.set(x, 0, z);
    g.scale.setScalar(k);
    scene.add(g);
  };
  [[0.5, 0.6], [11.4, 0.6], [0.4, 11.2], [7.5, 0.4], [0.4, 2.6], [11.6, 3.8], [3.8, 11.7], [9.4, 11.6], [11.6, 9.4]].forEach(([x, z]) => tree(x, z));

  const wallMat = mat(C.white), sideMat = mat(C.mist), winMat = mat(C.slate);
  const pickables = [];
  for (const s of data.spaces) {
    const [x, z] = s.at, [w, d] = s.size, cx = x + w / 2, cz = z + d / 2;
    if (s.id === "lab") continue;
    if (s.kind === "garden") {
      scene.add(block(w, 0.04, d, mat(0xdce4ef), cx, 0.02, cz));
      tree(x + 0.5, z + 0.5, 0.7);
      tree(x + w - 0.4, z + d - 0.4, 0.6);
      continue;
    }
    const h = Math.max(0.25, s.h * H);
    const b = new THREE.Group();
    b.add(block(w, h, d, wallMat, cx, h / 2, cz));
    b.add(block(w + 0.08, 0.12, d + 0.08, mat(new THREE.Color(s.roof).getHex()), cx, h + 0.06, cz));
    if (s.kind !== "forum") {
      for (let r = 0; r < Math.max(1, Math.floor(h / 0.8)); r++) {
        for (const t of [0.25, 0.75]) {
          b.add(block(0.22, 0.26, 0.02, winMat, x + w * t, 0.5 + r * 0.8, z + d + 0.005));
          b.add(block(0.02, 0.26, 0.22, winMat, x + w + 0.005, 0.5 + r * 0.8, z + d * t));
        }
      }
    }
    scene.add(b);
  }

  // ---------------------------------------------------------------- the Science Lab, with an inside
  const [lx, lz] = lab.at, [lw, ld] = lab.size;
  const lh = lab.h * H;
  const L = new THREE.Group();
  L.position.set(lx, 0, lz);
  scene.add(L);
  const floor = block(lw, 0.04, ld, mat(C.mist), lw / 2, 0.02, ld / 2);
  L.add(floor);
  // Back walls stay; front walls (towards the camera: +x and +z) fade to open the lab
  L.add(block(lw, lh, 0.08, wallMat, lw / 2, lh / 2, 0.04));
  L.add(block(0.08, lh, ld, wallMat, 0.04, lh / 2, ld / 2));
  const fade = [];
  const frontZ = block(lw, lh, 0.08, mat(C.white, { transparent: true }), lw / 2, lh / 2, ld - 0.04);
  const frontX = block(0.08, lh, ld, mat(C.mist, { transparent: true }), lw - 0.04, lh / 2, ld / 2);
  fade.push(frontZ, frontX);
  L.add(frontZ, frontX);
  const labWins = new THREE.Group();
  for (const t of [0.25, 0.75]) {
    labWins.add(block(0.24, 0.28, 0.02, mat(C.slate, { transparent: true }), lw * t, 1.2, ld + 0.005));
    labWins.add(block(0.02, 0.28, 0.24, mat(C.slate, { transparent: true }), lw + 0.005, 1.2, ld * t));
  }
  labWins.add(block(0.34, 0.6, 0.02, mat(C.navy, { transparent: true }), lw / 2, 0.3, ld + 0.005));
  labWins.children.forEach((m) => fade.push(m));
  L.add(labWins);
  const roof = block(lw + 0.08, 0.12, ld + 0.08, mat(new THREE.Color(lab.roof).getHex(), { transparent: true }), lw / 2, lh + 0.06, ld / 2);
  L.add(roof);
  const labHit = block(lw, lh, ld, new THREE.MeshBasicMaterial({ visible: false }), lw / 2, lh / 2, ld / 2);
  L.add(labHit);
  pickables.push(labHit);
  // Inside: shelves on the back walls, a bench with the circuit
  const shelf = mat(C.slate);
  L.add(block(1.2, 0.05, 0.22, shelf, lw / 2, 1.0, 0.2), block(1.2, 0.05, 0.22, shelf, lw / 2, 1.4, 0.2));
  for (let i = 0; i < 5; i++) L.add(block(0.07, 0.18, 0.07, mat([C.steel, C.accent, C.navy][i % 3]), 0.5 + i * 0.22, 1.12, 0.2));
  L.add(block(0.22, 1.2, 0.05, mat(C.navy), 0.2, 1.0, 1.0)); // a board on the side wall
  const bench = new THREE.Group();
  bench.position.set(lw / 2, 0, ld / 2 + 0.05);
  L.add(bench);
  bench.add(block(1.1, 0.06, 0.5, mat(C.navy), 0, 0.5, 0));
  for (const [x, z] of [[-0.5, -0.2], [0.5, -0.2], [-0.5, 0.2], [0.5, 0.2]]) bench.add(block(0.05, 0.5, 0.05, mat(C.slate), x, 0.25, z));
  const top = 0.53;
  // The circuit: battery, switch, lamp, and the wires between them
  const battery = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16), mat(C.black), -0.35, top + 0.05, 0);
  battery.rotation.z = Math.PI / 2;
  bench.add(battery);
  bench.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), mat(C.accent), -0.255, top + 0.05, 0).rotateZ(Math.PI / 2));
  const sw = new THREE.Group();
  sw.position.set(0, top, 0.12);
  sw.add(block(0.14, 0.03, 0.08, mat(C.slate), 0, 0.015, 0));
  const lever = new THREE.Group();
  lever.position.set(-0.05, 0.04, 0);
  lever.add(block(0.12, 0.015, 0.02, mat(C.black), 0.06, 0, 0));
  lever.rotation.z = 0.6; // open
  sw.add(lever);
  bench.add(sw);
  const lamp = new THREE.Group();
  lamp.position.set(0.35, top, 0);
  lamp.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.04, 16), mat(C.slate), 0, 0.02, 0));
  lamp.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), mat(C.slate), 0, 0.1, 0));
  const bulbMat = new THREE.MeshLambertMaterial({ color: 0xf2f4f8, emissive: 0x000000 });
  const bulb = mesh(new THREE.SphereGeometry(0.06, 16, 12), bulbMat, 0, 0.2, 0);
  lamp.add(bulb);
  bench.add(lamp);
  const glow = new THREE.PointLight(0xfff6e0, 0, 2.2, 1.6);
  glow.position.set(0.35, top + 0.25, 0);
  bench.add(glow);
  const wireMat = mat(C.steel);
  const wire = (a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const g = new THREE.Group();
    g.position.set(a[0], top + 0.008, a[1]);
    g.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const m = block(len, 0.012, 0.012, wireMat, len / 2, 0, 0);
    g.add(m);
    bench.add(g);
    return g;
  };
  wire([-0.27, 0.02], [-0.06, 0.12]);
  wire([0.07, 0.12], [0.33, 0.03]);
  const lastWire = wire([0.35, -0.05], [-0.42, -0.05]); // the one the students connect
  lastWire.scale.x = 0.001;

  // ---------------------------------------------------------------- two students
  const pick = (age, not) => data.people.find((p) => p.age === age && p.id !== not);
  function student(p) {
    const g = new THREE.Group();
    const skin = mat(new THREE.Color(p.skin).getHex()), shirt = mat(new THREE.Color(p.shirt).getHex()), hair = mat(new THREE.Color(p.hair).getHex());
    const legs = [block(0.06, 0.24, 0.07, mat(C.black), -0.045, 0.12, 0), block(0.06, 0.24, 0.07, mat(C.black), 0.045, 0.12, 0)];
    legs.forEach((l) => g.add(l));
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.3, 10), shirt, 0, 0.39, 0));
    const arm = new THREE.Group();
    arm.position.set(0.12, 0.5, 0);
    arm.add(block(0.05, 0.22, 0.05, shirt, 0, -0.1, 0));
    g.add(arm);
    const arm2 = new THREE.Group();
    arm2.position.set(-0.12, 0.5, 0);
    arm2.add(block(0.05, 0.22, 0.05, shirt, 0, -0.1, 0));
    g.add(arm2);
    g.add(mesh(new THREE.SphereGeometry(0.085, 14, 10), skin, 0, 0.64, 0));
    const cap = mesh(new THREE.SphereGeometry(0.09, 14, 8, 0, Math.PI * 2, 0, p.style === "hijab" ? Math.PI * 0.62 : Math.PI * 0.45), hair, 0, 0.655, -0.005);
    g.add(cap);
    if (p.style === "long" || p.style === "hijab") g.add(block(0.17, 0.16, 0.05, hair, 0, 0.57, -0.06));
    g.userData = { legs, arm, arm2 };
    return g;
  }
  const pa = pick("teen"), pb = pick("teen", pa.id);
  const A = student(pa), B = student(pb);
  L.add(A, B);
  const door = [lw / 2, ld + 0.9];
  const spotA = [lw / 2 - 0.12, ld / 2 + 0.48]; // in front of the switch
  const spotB = [lw / 2 + 0.62, ld / 2 + 0.3]; // beside the lamp
  const place = (who, [x, z], face) => { who.position.set(x, 0.04, z); if (face !== undefined) who.rotation.y = face; };

  // ---------------------------------------------------------------- caption and controls (HTML)
  const ui = document.createElement("div");
  ui.className = "campus3d-ui";
  ui.innerHTML = `
    <div class="campus-bar">
      <button class="campus-toggle" type="button" aria-pressed="false">Pause</button>
      <p class="campus-caption"><strong class="campus-title"></strong> <span class="campus-text"></span> <a href="${youth.href}">Discover ${youth.pageName}</a></p>
    </div>
    <div class="campus-scenes" role="group" aria-label="Campus">
      <button type="button" data-go="lab">Visit the lab</button>
      <button type="button" data-go="map">Back to the map</button>
    </div>`;
  const title = ui.querySelector(".campus-title"), text = ui.querySelector(".campus-text"), toggle = ui.querySelector(".campus-toggle");

  // ---------------------------------------------------------------- the sequence (seconds)
  // Each view: the point looked at, and the camera's offset from it. The map and the lab's outside move
  // back on narrower screens so that they still fit (factors checked with Camera.project in node).
  const CAM = {
    map: { look: [6, 0, 6.3], off: [13.2, 15.8, 15.8], fit: true },
    lab: { look: [lx + 1, 0.9, lz + 1.2], off: [4, 2.9, 4.5], fit: true },
    inside: { look: [lx + 1, 0.6, lz + 1.05], off: [2.47, 1.43, 3.25], fit: false },
  };
  const camPos = (c) => { const k = c.fit ? Math.max(1, Math.pow(1.5 / camera.aspect, 0.8)) : 1; return c.look.map((v, i) => v + c.off[i] * k); };
  const SEQ = [
    // [from, to, phase]
    [0, 4, "map"], [4, 7.5, "fly"], [7.5, 10, "open"], [10, 13, "enter"], [13, 15.5, "wire"],
    [15.5, 17, "switch"], [17, 21, "light"], [21, 23, "off"], [23, 25, "close"], [25, 29, "return"],
  ];
  const END = 29;
  const CAPTIONS = {
    map: ["The campus", "Each building is a part of the institute. This one is the Science Lab."],
    fly: ["The Science Lab", "Where Youth Development turns questions into experiments."],
    open: ["Inside the lab", "Two students and a simple question: what does a lamp need to light up?"],
    enter: ["Inside the lab", "Two students and a simple question: what does a lamp need to light up?"],
    wire: ["Building a circuit", "A battery, a switch, a lamp. One wire is still missing."],
    switch: ["Closing the switch", "The circuit is complete, and the lamp lights up."],
    light: ["It works", "Testing an idea, seeing what happens, and trying again: learning by doing."],
    off: ["It works", "Testing an idea, seeing what happens, and trying again: learning by doing."],
    close: ["Back outside", "The lab closes; the rest of the campus is waiting."],
    return: ["The campus", "Each building is a part of the institute."],
  };
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const lookAt = new THREE.Vector3();
  const setCam = (a, b, k) => {
    const p = mix(camPos(a), camPos(b), ease(k)), l = mix(a.look, b.look, ease(k));
    camera.position.set(...p);
    lookAt.set(...l);
    camera.lookAt(lookAt);
  };
  const setOpen = (k) => {
    fade.forEach((m) => { m.material.opacity = 1 - 0.88 * k; m.material.depthWrite = k < 0.5; });
    roof.position.y = lh + 0.06 + 0.9 * k;
    roof.material.opacity = 1 - k;
    roof.visible = k < 0.99;
  };
  const walkTo = (who, from, to, k, t) => {
    const e = ease(k);
    who.position.set(from[0] + (to[0] - from[0]) * e, 0.04, from[1] + (to[1] - from[1]) * e);
    who.rotation.y = Math.atan2(to[0] - from[0], to[1] - from[1]);
    const swing = k > 0 && k < 1 ? Math.sin(t * 14) * 0.5 : 0;
    who.userData.legs[0].rotation.x = swing;
    who.userData.legs[1].rotation.x = -swing;
  };
  const still = (who) => { who.userData.legs.forEach((l) => (l.rotation.x = 0)); };

  let t = 0, phase = "";
  function apply() {
    const [a, b, ph] = SEQ.find(([x, y]) => t >= x && t < y) || SEQ[0];
    const k = (t - a) / (b - a);
    if (ph !== phase) {
      phase = ph;
      [title.textContent, text.textContent] = CAPTIONS[ph];
    }
    // Defaults, then what this phase changes
    let open = 0, light = 0, wired = 0, leverOn = 0;
    A.visible = B.visible = false;
    if (ph === "map") setCam(CAM.map, CAM.map, 1);
    if (ph === "fly") setCam(CAM.map, CAM.lab, k);
    if (ph === "open") { setCam(CAM.lab, CAM.inside, k); open = k; }
    if (["enter", "wire", "switch", "light", "off"].includes(ph)) { setCam(CAM.inside, CAM.inside, 1); open = 1; }
    if (ph === "close") { setCam(CAM.inside, CAM.lab, k); open = 1 - k; }
    if (ph === "return") setCam(CAM.lab, CAM.map, k);
    if (["open", "enter", "wire", "switch", "light", "off"].includes(ph)) {
      A.visible = B.visible = true;
      if (ph === "open") { place(A, door, Math.PI); place(B, [door[0] + 0.3, door[1] + 0.1], Math.PI); still(A); still(B); }
      if (ph === "enter") {
        walkTo(A, door, spotA, Math.min(1, k * 1.15), t);
        walkTo(B, [door[0] + 0.3, door[1] + 0.1], spotB, k, t);
        if (k >= 1) { A.rotation.y = Math.PI; B.rotation.y = -Math.PI * 0.75; }
      }
      if (["wire", "switch", "light", "off"].includes(ph)) {
        place(A, spotA, Math.PI); place(B, spotB, -Math.PI * 0.75); still(A); still(B);
      }
      if (ph === "wire") { wired = Math.min(1, k * 1.3); A.userData.arm.rotation.x = -0.9 * Math.sin(Math.min(1, k * 1.3) * Math.PI); }
      else A.userData.arm.rotation.x = 0;
      if (["switch", "light", "off"].includes(ph)) wired = 1;
      if (ph === "switch") { leverOn = Math.min(1, k * 1.6); A.userData.arm.rotation.x = -1.1 * Math.sin(Math.min(1, k * 1.6) * Math.PI); light = k > 0.6 ? (k - 0.6) / 0.4 : 0; }
      if (ph === "light") { leverOn = 1; light = 1; B.userData.arm.rotation.x = -2.6 * Math.sin(Math.min(1, k * 2) * Math.PI) ; B.position.y = 0.04 + Math.max(0, Math.sin(k * Math.PI * 4)) * 0.06; }
      else B.userData.arm.rotation.x = 0;
      if (ph === "off") { leverOn = 1 - k; light = 1 - k; wired = 1; }
    }
    lastWire.scale.x = Math.max(0.001, wired);
    lever.rotation.z = 0.6 * (1 - leverOn);
    bulbMat.emissive.setRGB(light, light * 0.93, light * 0.75);
    glow.intensity = 2.4 * light;
    setOpen(open);
  }

  // ---------------------------------------------------------------- the loop, only when it can be seen
  let paused = false, onScreen = true, tabShown = !document.hidden, last = 0, looping = false;
  const playing = () => !paused && onScreen && tabShown;
  function frame(ts) {
    if (!playing()) { renderer.setAnimationLoop(null); looping = false; last = 0; return; }
    const dt = last ? Math.min((ts - last) / 1000, 0.1) : 0;
    last = ts;
    t = (t + dt) % END;
    apply();
    renderer.render(scene, camera);
  }
  const wake = () => { if (playing() && !looping) { looping = true; renderer.setAnimationLoop(frame); } };
  const draw = () => { apply(); renderer.render(scene, camera); };
  function resize() {
    const w = stage.clientWidth || 860, h = stage.clientHeight || 573;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  }
  const jump = (to) => { t = to; last = 0; draw(); wake(); };

  ui.querySelector('[data-go="lab"]').addEventListener("click", () => jump(t >= 7.5 && t < 23 ? t : 4));
  ui.querySelector('[data-go="map"]').addEventListener("click", () => jump(t >= 7.5 && t < 25 ? 23 : 0));
  toggle.addEventListener("click", () => {
    paused = !paused;
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.textContent = paused ? "Play" : "Pause";
    wake();
  });
  // A click (or tap) on the lab in the 3D view visits it
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  canvas.addEventListener("click", (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    if (ray.intersectObjects(pickables, false).length && (t < 7.5 || t >= 23)) jump(4);
  });

  // ---------------------------------------------------------------- swap the SVG campus for this one
  if (typeof root.campusStop === "function") root.campusStop();
  root.classList.add("is-3d");
  stage.append(canvas);
  stage.after(ui);
  fallBack = () => {
    renderer.setAnimationLoop(null);
    canvas.remove();
    ui.remove();
    root.classList.remove("is-3d");
  };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); fallBack(); });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver((entries) => { onScreen = entries[0].isIntersecting; wake(); }, { threshold: 0.1 }).observe(root);
  document.addEventListener("visibilitychange", () => { tabShown = !document.hidden; wake(); });
  resize();
  wake();
}
