// Campus v0.3: the institute's campus in 3D (tasks 594 and 596), in the English home page's hero. The SVG
// campus (v0.1, assets/js/campus.js) stays in the page as the reference and the fallback.
//
// v0.2 was a vertical slice: the Science Lab and one experiment. v0.3 works on the outside: each of the
// eight spaces gets its own architecture (proportions, facades, windows, entrances, roofs, a discreet sign),
// the campus gets an environment (lawns, paths, a central plaza with a fountain, trees and palms, shrubs,
// benches, lamps, people at a human scale), and the light gets a sun with soft shadows. The camera is a
// guided tour: an aerial overview, oblique views from other sides, closer views at eye level, a lateral
// track and a partial orbit, in an order that follows a seed (?campus-seed=42 replays it), and a visit to
// the lab (the v0.2 sequence) on every round. "Campus overview", "Orbit campus" and "Visit the lab" choose
// a view; Pause keeps the current frame.
//
// Costs are kept low on purpose: repeated parts (windows, fins, trees, lamps, benches, path stones) are
// instanced and share geometries and materials; the shadow map is drawn once and again only while the
// lab's roof moves; people moving around get a soft contact shadow instead; no textures besides the small
// signs; pixel ratio and shadow size are limited, more so on phones and modest computers. None of this was
// measured in a browser yet.
//
// v0.4 (task 597) gives the campus its people (assets/js/campus-people.js, shared with the demo): stylized
// figures with human proportions and simple joints, and small scenes of academic life at the places they
// belong to (arriving, a conversation at the plaza, reading, a laptop at the Library, children planting
// with a mentor, a project presented at the Forum, mentoring, a computer at the Workshop, a consultation).
// They move with the tour's own clock, so Pause, leaving the screen or hiding the tab stops them too; the
// seed also chooses who plays each scene.
//
// It loads only when it can help: WebGL available, no prefers-reduced-motion, and the campus on screen.
// Three.js (0.187.0, MIT) is served from this site: assets/vendor/three/, a bundle of only the classes used
// here (_build/three/). Until it loads, and whenever it cannot, the SVG campus is what visitors see. The
// campus data (spaces, paths, people, scenes) is the same JSON the SVG campus reads.

import { buildCampus, rigPosition, mixRig, mulberry32, ease, smooth, lerp } from "./campus-scene.js";
import { POSES } from "./campus-people.js";

export { rigPosition, mixRig, mulberry32 };

// ---------------------------------------------------------------- camera shots (no DOM, testable in node)
// Rigs (where the camera looks, how far, from which azimuth and elevation) are defined in campus-scene.js.
export function shotsFor(data) {
  const lab = data.spaces.find((s) => s.id === "lab");
  const [lx, lz] = lab.at;
  const c = [data.grid / 2, 0.3, data.grid / 2 + 0.2];
  const S = {
    overview: { space: null, title: "The campus", text: "Eight places, one institute: each building is a part of Divengine Virtual Institute.",
      rig: (s) => ({ t: c, r: 27, az: 40 + 5 * Math.sin(s * 0.12), el: 38 }) },
    orbit: { space: null, title: "Around the campus", text: "Libraries, labs, studios and gardens: the places where learning will happen, seen from every side.",
      rig: (s) => ({ t: c, r: 25, az: 40 + 80 * Math.sin((2 * Math.PI * s) / 56) * smooth(s / 5), el: 30 + 6 * Math.sin(s * 0.17) * smooth(s / 5) }) },
    aerial: { space: "library", title: "From above", text: "The Library and the Mentoring Studio, where reading, research and conversations with mentors take place.",
      rig: (s, d) => ({ t: [5.2, 0.3, 5.6], r: 19, az: lerp(-38, -12, ease(s / d)), el: lerp(50, 44, ease(s / d)) }) },
    plaza: { space: "hall", title: "The central plaza", text: "Where the paths meet, between the Welcome Hall, the Skills Workshop and the Project Forum.",
      rig: (s, d) => ({ t: [7.6, 0.8, 7.6], r: 6.8, az: lerp(18, 58, ease(s / d)), el: 15 }) },
    hall: { space: "hall", title: "The Welcome Hall", text: "Where every learner starts: finding a starting point and setting goals.",
      rig: (s, d) => ({ t: [5.5, 1.1, 5.5], r: 8.6, az: lerp(62, 112, ease(s / d)), el: 24 }) },
    garden: { space: "garden", title: "Discovery Garden and Project Forum", text: "Young children explore; older students present what they have built.",
      rig: (s, d) => ({ t: [4.6, 0.4, 9.4], r: 8.4, az: lerp(14, -22, ease(s / d)), el: 21 }) },
    lateral: { space: "lab", title: "Labs and workshops", text: "The Science Lab and the Skills Workshop: programming, electronics and projects, hands on.",
      rig: (s, d) => ({ t: [lerp(2.6, 9.4, ease(s / d)), 0.6, lerp(2.4, 3.4, ease(s / d))], r: 12.5, az: 24, el: 29 }) },
    consult: { space: "consulting", title: "Consulting House", text: "Where organizations will meet experts to talk about their technology and their teams.",
      rig: (s, d) => ({ t: [10.6, 0.9, 6.2], r: 7.4, az: lerp(74, 34, ease(s / d)), el: 17 }) },
  };
  const LAB_OUT = { t: [lx + 1, 0.9, lz + 1.2], r: 6.7, az: 41.6, el: 25.7 };
  const INSIDE = { t: [lx + 1, 0.6, lz + 1.05], r: 4.33, az: 34, el: 19.3, wide: false };
  return { S, TOUR: ["aerial", "plaza", "hall", "garden", "lateral", "consult"], LAB_OUT, INSIDE };
}

// The lab visit (seconds): the camera flies to the lab, it opens, two students wire a circuit and light
// a lamp, it closes, the camera returns to the overview.
export const LAB = [
  [0, 3.6, "fly"], [3.6, 6.1, "open"], [6.1, 9.1, "enter"], [9.1, 11.6, "wire"], [11.6, 13.1, "switch"],
  [13.1, 17.1, "light"], [17.1, 19.1, "off"], [19.1, 21.1, "close"], [21.1, 25.1, "return"],
];
export const LAB_END = 25.1;
export const TRANS = 3.4; // seconds between two shots
export const HOLD = 8; // seconds a tour shot lasts


// The guided tour, round after round: the overview, three shots in a seeded order (all six before any
// repeats), the partial orbit, then the lab.
export function tourRounds(seed) {
  const rnd = mulberry32(seed);
  const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let ring = [], last = null;
  return () => {
    const round = [{ shot: "overview", dur: 6 }];
    for (let i = 0; i < 3; i++) {
      if (!ring.length) { ring = shuffle(["aerial", "plaza", "hall", "garden", "lateral", "consult"]); if (ring[0] === last) ring.push(ring.shift()); }
      last = ring.shift();
      round.push({ shot: last, dur: HOLD });
    }
    round.push({ shot: "orbit", dur: 14 }, { lab: true });
    return round;
  };
}

// ---------------------------------------------------------------- the page
const inPage = typeof document !== "undefined";
const root = inPage ? document.querySelector(".campus") : null;
let fallBack = () => {};

function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) {
    return false;
  }
}

// Every decision is written to the browser's console (prefix "[campus 3D]"), so that a visitor who sees
// the SVG campus can tell why: reduced motion, no WebGL, or an error, with its stack.
const say = (...a) => console.info("[campus 3D]", ...a);
const reducedMotion = inPage && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!root) {
  // not the home page
} else if (reducedMotion) {
  say("not started: the system asks for reduced motion (Windows: Settings > Accessibility > Visual effects > Animation effects; macOS: Reduce motion). The SVG campus is shown.");
} else if (!webgl()) {
  say("not started: WebGL is not available in this browser (in Chrome, see chrome://gpu and Settings > System > Use graphics acceleration). The SVG campus is shown.");
} else {
  say("waiting until the campus is on screen");
  // Wait until the campus is on screen and the browser is idle, then load Three.js
  const io = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    const go = () => {
      say("loading Three.js");
      start().catch((e) => { console.error("[campus 3D] stopped by an error; the SVG campus is shown again.", e); fallBack(); });
    };
    if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 1500 });
    else setTimeout(go, 200);
  }, { threshold: 0.1 });
  io.observe(root);
}

async function start() {
  const THREE = await import("../vendor/three/three-campus.min.js");
  const data = JSON.parse(root.querySelector(".campus-data").textContent);
  const stage = root.querySelector(".campus-stage");
  const small = window.matchMedia("(max-width: 560px)").matches;
  const modest = small || (navigator.hardwareConcurrency || 4) <= 2;
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get("campus-seed")) || Date.now() % 100000;

  const youth = data.scenes.find((s) => s.id === "lab");
  const { S, LAB_OUT, INSIDE } = shotsFor(data);

  // ---------------------------------------------------------------- renderer, scene, light
  let renderer;
  say("Three.js loaded, building the scene");
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !modest, alpha: false, powerPreference: "low-power" });
  } catch (e) {
    console.error("[campus 3D] could not create the WebGL renderer; the SVG campus stays.", e);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, modest ? 1 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // drawn once, and again only while the lab's roof moves
  const world = buildCampus(THREE, data, { modest, seed });
  const { scene, pickables, moveWalkers } = world;
  const { A, B, labDoor, spotA, spotB, put } = world.lab;
  const camera = new THREE.PerspectiveCamera(32, 860 / 573, 0.1, 200);
  const canvas = renderer.domElement;
  canvas.className = "campus-3d";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "A three-dimensional concept view of the institute's campus: eight buildings among gardens and paths, and a Science Lab where two students build a simple electric circuit");



  // ---------------------------------------------------------------- caption and controls (HTML)
  const ui = document.createElement("div");
  ui.className = "campus3d-ui";
  ui.innerHTML = `
    <div class="campus-bar">
      <button class="campus-toggle" type="button" aria-pressed="false">Pause</button>
      <p class="campus-caption" aria-live="off"><strong class="campus-title"></strong> <span class="campus-text"></span> <a href="${youth.href}">Discover ${youth.pageName}</a></p>
    </div>
    <div class="campus-scenes" role="group" aria-label="Campus views">
      <button type="button" data-go="overview" aria-pressed="false">Campus overview</button>
      <button type="button" data-go="orbit" aria-pressed="false">Orbit campus</button>
      <button type="button" data-go="lab" aria-pressed="false">Visit the lab</button>
    </div>`;
  const title = ui.querySelector(".campus-title"), text = ui.querySelector(".campus-text"), toggle = ui.querySelector(".campus-toggle");
  const link = ui.querySelector(".campus-caption a");
  const buttons = [...ui.querySelectorAll("[data-go]")];
  const linkFor = (spaceId) => data.scenes.find((s) => s.space === spaceId) || data.scenes.find((s) => s.space === "hall");
  let captionKey = "";
  const caption = (key, t1, t2, spaceId) => {
    if (key === captionKey) return;
    captionKey = key;
    title.textContent = t1;
    text.textContent = t2;
    const sc = spaceId === "lab" ? youth : linkFor(spaceId);
    link.href = sc.href;
    link.textContent = `Discover ${sc.pageName}`;
  };
  const LAB_CAPTIONS = {
    fly: ["The Science Lab", "Where Youth Development turns questions into experiments."],
    open: ["Inside the lab", "Two students and a simple question: what does a lamp need to light up?"],
    enter: ["Inside the lab", "Two students and a simple question: what does a lamp need to light up?"],
    wire: ["Building a circuit", "A battery, a switch, a lamp. One wire is still missing."],
    switch: ["Closing the switch", "The circuit is complete, and the lamp lights up."],
    light: ["It works", "Testing an idea, seeing what happens, and trying again: learning by doing."],
    off: ["It works", "Testing an idea, seeing what happens, and trying again: learning by doing."],
    close: ["Back outside", "The lab closes; the rest of the campus is waiting."],
    return: ["The campus", "Eight places, one institute."],
  };

  // ---------------------------------------------------------------- the director
  const nextRound = tourRounds(seed);
  let queue = [], mode = "tour", seg = null, segS = 0, clock = 0;
  let cur = S.overview.rig(0);
  const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, 0.8));
  const look = new THREE.Vector3();
  const aim = (g) => {
    camera.position.set(...rigPosition(g, fit()));
    look.set(...g.t);
    camera.lookAt(look);
    cur = g;
  };
  const setMode = (m) => { mode = m; buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.go === m))); };
  function begin(spec) { seg = { ...spec, from: { ...cur } }; segS = 0; }
  function next() {
    if (mode === "overview") return begin({ shot: "overview", dur: Infinity });
    if (mode === "orbit") return begin({ shot: "orbit", dur: Infinity });
    if (!queue.length) queue = nextRound();
    begin(queue.shift());
  }

  function apply(dt) {
    segS += dt;
    clock += dt;
    moveWalkers(clock);
    let o = 0, light = 0, wired = 0, leverOn = 0;
    A.visible = B.visible = false;
    A.pose = POSES.stand(clock); B.pose = POSES.stand(clock, 1.3);
    if (seg.lab) {
      if (segS >= LAB_END) { if (mode === "lab") setMode("tour"); queue = []; begin({ shot: "overview", dur: 6 }); return apply(0); }
      const [a, b, ph] = LAB.find(([x, y]) => segS >= x && segS < y);
      const k = (segS - a) / (b - a);
      caption(`lab-${ph}`, ...LAB_CAPTIONS[ph], "lab");
      if (ph === "fly") aim(mixRig(seg.from, LAB_OUT, k));
      if (ph === "open") { aim(mixRig(LAB_OUT, INSIDE, k, false)); o = k; }
      if (["enter", "wire", "switch", "light", "off"].includes(ph)) { aim(INSIDE); o = 1; }
      if (ph === "close") { aim(mixRig(INSIDE, LAB_OUT, k, false)); o = 1 - k; }
      if (ph === "return") aim(mixRig(LAB_OUT, S.overview.rig(0), k));
      if (["open", "enter", "wire", "switch", "light", "off"].includes(ph)) {
        A.visible = B.visible = true;
        if (ph === "open") { put(A, labDoor, Math.PI); put(B, [labDoor[0] + 0.3, labDoor[1] + 0.1], Math.PI); }
        if (ph === "enter") {
          const ka = ease(Math.min(1, k * 1.15)), kb = ease(k);
          put(A, [lerp(labDoor[0], spotA[0], ka), lerp(labDoor[1], spotA[1], ka)], Math.atan2(spotA[0] - labDoor[0], spotA[1] - labDoor[1]));
          put(B, [lerp(labDoor[0] + 0.3, spotB[0], kb), lerp(labDoor[1] + 0.1, spotB[1], kb)], Math.atan2(spotB[0] - labDoor[0] - 0.3, spotB[1] - labDoor[1] - 0.1));
          if (k * 1.15 < 1) A.pose = POSES.walk(segS * 11);
          if (k < 1) B.pose = POSES.walk(segS * 11 + 1.2);
        }
        if (["wire", "switch", "light", "off"].includes(ph)) { put(A, spotA, Math.PI); put(B, spotB, -Math.PI * 0.75); A.pose = POSES.computer(segS); A.pose.nod = 0.45; }
        if (ph === "wire") { wired = Math.min(1, k * 1.3); A.pose.shL = -0.6 - 0.5 * Math.sin(Math.min(1, k * 1.3) * Math.PI); A.pose.elL = -0.7; }
        if (["switch", "light", "off"].includes(ph)) wired = 1;
        if (ph === "switch") { leverOn = Math.min(1, k * 1.6); A.pose.shR = -0.6 - 0.6 * Math.sin(Math.min(1, k * 1.6) * Math.PI); A.pose.elR = -0.5; light = k > 0.6 ? (k - 0.6) / 0.4 : 0; }
        if (ph === "light") { leverOn = 1; light = 1; B.pose.shR = -2.7 * Math.sin(Math.min(1, k * 2) * Math.PI); B.pose.elR = -0.2; put(B, spotB, -Math.PI * 0.75, 0.1 + Math.max(0, Math.sin(k * Math.PI * 4)) * 0.06); }
        if (ph === "off") { leverOn = 1 - k; light = 1 - k; }
      }
    } else {
      const shot = S[seg.shot];
      if (segS >= TRANS + seg.dur) { next(); return apply(0); }
      const s = Math.max(0, segS - TRANS);
      const target = shot.rig(s, seg.dur);
      aim(segS < TRANS ? mixRig(seg.from, shot.rig(0, seg.dur), segS / TRANS) : target);
      caption(seg.shot, shot.title, shot.text, shot.space);
    }
    world.lab.setCircuit({ wired, leverOn, light });
    if (world.lab.setOpen(o)) renderer.shadowMap.needsUpdate = true;
    world.flush();
  }

  // ---------------------------------------------------------------- the loop, only when it can be seen
  let paused = false, onScreen = true, tabShown = !document.hidden, last = 0, looping = false;
  const playing = () => !paused && onScreen && tabShown;
  function frame(ts) {
    if (!playing()) { renderer.setAnimationLoop(null); looping = false; last = 0; return; }
    const dt = last ? Math.min((ts - last) / 1000, 0.1) : 0;
    last = ts;
    apply(dt);
    renderer.render(scene, camera);
  }
  const wake = () => { if (playing() && !looping) { looping = true; renderer.setAnimationLoop(frame); } };
  const draw = () => { apply(0); renderer.render(scene, camera); };
  function resize() {
    const w = stage.clientWidth || 860, h = stage.clientHeight || 573;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  }
  const choose = (m) => {
    setMode(m);
    queue = [];
    if (m === "lab") { if (!seg.lab) begin({ lab: true }); }
    else next();
    last = 0;
    draw();
    wake();
  };
  buttons.forEach((b) => b.addEventListener("click", () => choose(b.dataset.go)));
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
    if (!seg.lab && ray.intersectObjects(pickables, false).length) choose("lab");
  });

  // ---------------------------------------------------------------- swap the SVG campus for this one
  next();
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
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); console.warn("[campus 3D] the WebGL context was lost; the SVG campus is shown again."); fallBack(); });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver((entries) => { onScreen = entries[0].isIntersecting; wake(); }, { threshold: 0.1 }).observe(root);
  document.addEventListener("visibilitychange", () => { tabShown = !document.hidden; wake(); });
  renderer.shadowMap.needsUpdate = true;
  resize();
  wake();
  say(`running (seed ${seed}, ${modest ? "light" : "full"} quality)`);
}
