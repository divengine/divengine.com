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
// It loads only when it can help: WebGL available, no prefers-reduced-motion, and the campus on screen.
// Three.js (0.187.0, MIT) is served from this site: assets/vendor/three/, a bundle of only the classes used
// here (_build/three/). Until it loads, and whenever it cannot, the SVG campus is what visitors see. The
// campus data (spaces, paths, people, scenes) is the same JSON the SVG campus reads.

// ---------------------------------------------------------------- camera shots (no DOM, testable in node)
// A rig is where the camera looks (t), how far it is (r), and from where: azimuth (az, degrees, 0 = from
// +z, 90 = from +x) and elevation (el, degrees). Wide rigs move back on narrow screens.
export function rigPosition(g, fit = 1) {
  const r = g.r * (g.wide === false ? 1 : fit);
  const az = (g.az * Math.PI) / 180, el = (g.el * Math.PI) / 180;
  return [g.t[0] + r * Math.cos(el) * Math.sin(az), g.t[1] + r * Math.sin(el), g.t[2] + r * Math.cos(el) * Math.cos(az)];
}

const smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const lerp = (a, b, k) => a + (b - a) * k;

// From one rig to another. With lift, the camera rises a little halfway (a crane move) so that it never
// passes through buildings, and the azimuth takes the short way round.
export function mixRig(a, b, k, lift = true) {
  const e = ease(k);
  let d = (((b.az - a.az) % 360) + 540) % 360 - 180;
  const up = lift ? Math.sin(Math.PI * e) : 0;
  return {
    t: a.t.map((v, i) => lerp(v, b.t[i], e)),
    r: lerp(a.r, b.r, e) * (1 + 0.18 * up),
    az: a.az + d * e,
    el: lerp(a.el, b.el, e) + 14 * up,
    wide: b.wide === false && a.wide === false ? false : undefined,
  };
}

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

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

  const C = { navy: 0x142846, black: 0x0c0f16, steel: 0x3d5a87, accent: 0x8fa6cc, slate: 0x5a6a84, grey: 0xc8d0db, mist: 0xe3e7ee, cloud: 0xeef1f6, white: 0xffffff };
  // The environment's natural colours, kept soft so that the buildings carry the identity
  const N8 = { sky: 0xe4ebf3, grass: 0xb3c29c, lawn: 0xa7b98f, paving: 0xe9e6df, path: 0xd8d3c8, stone: 0xcfd2d6, wood: 0xb58f66, leaf: 0x7f9e6c, leaf2: 0x96b07f, palm: 0x6d9364, trunk: 0x8a7460, water: 0x8fb6cc, wall: 0xf6f7f9 };
  const H = 1 / 22; // SVG heights (px) to scene units
  const space = (id) => data.spaces.find((s) => s.id === id);
  const lab = space("lab");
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
  const canvas = renderer.domElement;
  canvas.className = "campus-3d";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "A three-dimensional concept view of the institute's campus: eight buildings among gardens and paths, and a Science Lab where two students build a simple electric circuit");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(N8.sky);
  scene.fog = new THREE.Fog(N8.sky, 34, 78);
  const camera = new THREE.PerspectiveCamera(32, 860 / 573, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xf4f7fb, 0x9aa38a, 1.9));
  const sun = new THREE.DirectionalLight(0xfff2e0, 2.1);
  const mid = [data.grid / 2, 0, data.grid / 2];
  sun.position.set(mid[0] - 7, 13, mid[2] + 9);
  sun.target.position.set(...mid);
  sun.castShadow = true;
  const sm = modest ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // ---------------------------------------------------------------- shared parts
  const mats = new Map();
  const mat = (color, extra) => {
    if (extra) return new THREE.MeshLambertMaterial({ color, ...extra });
    if (!mats.has(color)) mats.set(color, new THREE.MeshLambertMaterial({ color }));
    return mats.get(color);
  };
  const flat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const glass = new THREE.MeshPhongMaterial({ color: 0x5d7799, specular: 0xdde6f3, shininess: 90 });
  const glassDark = new THREE.MeshPhongMaterial({ color: 0x2b3a52, specular: 0xbfcbe0, shininess: 70 });
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const block = (w, h, d, m, x, y, z) => { const o = mesh(boxGeo, m, x, y, z); o.scale.set(w, h, d); return o; };
  const solid = (o, cast = true) => { o.castShadow = cast; o.receiveShadow = true; return o; };
  // A triangular prism, base 1 x 1 on the ground, ridge along z at height 1: gable and sawtooth roofs
  const prismGeo = new THREE.CylinderGeometry(1, 1, 1, 3);
  prismGeo.rotateX(-Math.PI / 2);
  prismGeo.translate(0, 0.5, 0);
  prismGeo.scale(1 / Math.sqrt(3), 1 / 1.5, 1);
  const icoGeo = new THREE.IcosahedronGeometry(1, 0);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, modest ? 6 : 10);
  const coneGeo = new THREE.ConeGeometry(1, 1, modest ? 5 : 7);

  // Kits: many copies of one shape and one material, drawn as a single instanced mesh
  const kits = [];
  function kit(geo, m, cast = true) {
    const items = [];
    const k = {
      add(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) { items.push([x, y, z, sx, sy, sz, rx, ry, rz]); return k; },
      build() {
        if (!items.length) return;
        const im = new THREE.InstancedMesh(geo, m, items.length);
        const o = new THREE.Object3D();
        items.forEach((it, i) => {
          o.position.set(it[0], it[1], it[2]);
          o.scale.set(it[3], it[4], it[5]);
          o.rotation.set(it[6], it[7], it[8], "YXZ");
          o.updateMatrix();
          im.setMatrixAt(i, o.matrix);
        });
        solid(im, cast);
        scene.add(im);
      },
    };
    kits.push(k);
    return k;
  }
  const K = {
    glass: kit(boxGeo, glass, false), sill: kit(boxGeo, mat(C.white)), wood: kit(boxGeo, mat(N8.wood)), stone: kit(boxGeo, mat(N8.stone)),
    navy: kit(boxGeo, mat(C.navy)), slate: kit(boxGeo, mat(C.slate)), path: kit(boxGeo, mat(N8.path), false), hedge: kit(boxGeo, flat(N8.leaf)),
    trunk: kit(cylGeo, mat(N8.trunk)), crown: kit(icoGeo, flat(N8.leaf)), crown2: kit(icoGeo, flat(N8.leaf2)), frond: kit(boxGeo, flat(N8.palm)),
    shrub: kit(icoGeo, flat(N8.leaf2)), lampHead: kit(boxGeo, mat(0xfdf6e6)), cone: kit(coneGeo, flat(N8.leaf)),
  };

  // Windows on the four faces of a box, with a white sill under each
  function windows(x0, z0, w, d, floors, { y0 = 0.45, step = 0.72, wh = 0.42, per = 1.6, skip } = {}) {
    for (let f = 0; f < floors; f++) {
      const y = y0 + f * step + wh / 2;
      for (const [face, len] of [["front", w], ["back", w], ["right", d], ["left", d]]) {
        const n = Math.max(1, Math.round(len * per));
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n, ww = (len / n) * 0.55;
          if (skip && skip(face, f, u)) continue;
          if (face === "front") { K.glass.add(x0 + u * w, y, z0 + d + 0.012, ww, wh, 0.02); K.sill.add(x0 + u * w, y - wh / 2 - 0.02, z0 + d + 0.03, ww + 0.06, 0.03, 0.06); }
          if (face === "back") { K.glass.add(x0 + u * w, y, z0 - 0.012, ww, wh, 0.02); K.sill.add(x0 + u * w, y - wh / 2 - 0.02, z0 - 0.03, ww + 0.06, 0.03, 0.06); }
          if (face === "right") { K.glass.add(x0 + w + 0.012, y, z0 + u * d, 0.02, wh, ww); K.sill.add(x0 + w + 0.03, y - wh / 2 - 0.02, z0 + u * d, 0.06, 0.03, ww + 0.06); }
          if (face === "left") { K.glass.add(x0 - 0.012, y, z0 + u * d, 0.02, wh, ww); K.sill.add(x0 - 0.03, y - wh / 2 - 0.02, z0 + u * d, 0.06, 0.03, ww + 0.06); }
        }
      }
    }
  }

  // A discreet sign: the space's name on a small navy plaque on two posts, beside the entrance
  function sign(text, x, z, ry = 0, w = 0.9) {
    const cv = document.createElement("canvas");
    cv.width = 512; cv.height = 96;
    const g = cv.getContext("2d");
    g.fillStyle = "#142846"; g.fillRect(0, 0, 512, 96);
    g.fillStyle = "#8FA6CC"; g.fillRect(0, 88, 512, 8);
    g.fillStyle = "#ffffff"; g.font = "600 44px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 256, 46, 480);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = ry;
    grp.add(solid(block(w + 0.04, w * 0.19 + 0.04, 0.03, mat(C.navy), 0, 0.5, 0)));
    grp.add(mesh(new THREE.PlaneGeometry(w, w * 0.1875), new THREE.MeshBasicMaterial({ map: tex }), 0, 0.5, 0.017));
    for (const sx of [-w / 2 + 0.05, w / 2 - 0.05]) grp.add(solid(block(0.03, 0.42, 0.03, mat(C.slate), sx, 0.21, 0)));
    scene.add(grp);
  }

  // ---------------------------------------------------------------- ground, paths, plaza
  const N = data.grid;
  const ground = solid(mesh(new THREE.CircleGeometry(70, 48), mat(N8.grass)), false);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(mid[0], -0.02, mid[2]);
  scene.add(ground);
  scene.add(solid(block(N + 1.4, 0.06, N + 1.4, mat(N8.lawn), N / 2, -0.01, N / 2), false));
  const doorOf = (s) => [s.at[0] + s.size[0] / 2, s.at[1] + s.size[1] + 0.55];
  const node = (name) => data.spots[name] || doorOf(space(name));
  const segments = [];
  for (const chain of data.paths) {
    for (let i = 0; i < chain.length - 1; i++) {
      const [a, b] = [node(chain[i]), node(chain[i + 1])];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      K.path.add((a[0] + b[0]) / 2, 0.03, (a[1] + b[1]) / 2, len + 0.5, 0.02, 0.5, -ang);
      segments.push({ a, b, len, ang });
    }
  }
  // The central plaza: paving, a round fountain, four benches facing it
  const [px, pz] = data.spots.plaza;
  const plaza = solid(mesh(new THREE.CircleGeometry(1.55, 40), mat(N8.paving)), false);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(px, 0.045, pz);
  scene.add(plaza);
  const basin = solid(mesh(cylGeo, mat(N8.stone), px, 0.1, pz)); basin.scale.set(0.62, 0.16, 0.62); scene.add(basin);
  const water = mesh(cylGeo, new THREE.MeshPhongMaterial({ color: N8.water, specular: 0xffffff, shininess: 120 }), px, 0.17, pz); water.scale.set(0.55, 0.02, 0.55); scene.add(water);
  const jet = solid(mesh(cylGeo, mat(N8.stone), px, 0.3, pz)); jet.scale.set(0.06, 0.3, 0.06); scene.add(jet);
  const bench = (x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    let [bx, bz] = at(0, 0); K.wood.add(bx, 0.2, bz, 0.5, 0.04, 0.16, ry);
    [bx, bz] = at(0, -0.07); K.wood.add(bx, 0.32, bz, 0.5, 0.14, 0.03, ry);
    for (const dx of [-0.2, 0.2]) { [bx, bz] = at(dx, 0); K.slate.add(bx, 0.1, bz, 0.04, 0.2, 0.14, ry); }
  };
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    bench(px + Math.sin(a) * 1.15, pz + Math.cos(a) * 1.15, a + Math.PI);
  }

  // Lamps and benches along the paths, every couple of metres, on alternate sides
  const busy = []; // footprints where nothing else should grow: buildings, plaza, gate
  for (const s of data.spaces) busy.push([s.at[0] - 0.45, s.at[1] - 0.45, s.at[0] + s.size[0] + 0.45, s.at[1] + s.size[1] + 0.8]);
  busy.push([px - 1.8, pz - 1.8, px + 1.8, pz + 1.8], [10.4, 10.4, 12.8, 12.8]);
  const freeAt = (x, z, m = 0) => !busy.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m);
  const nearPath = (x, z, m) => segments.some(({ a, b, len }) => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (len * len)));
    return Math.hypot(x - (a[0] + t * (b[0] - a[0])), z - (a[1] + t * (b[1] - a[1]))) < m;
  });
  let side = 1;
  for (const { a, b, len, ang } of segments) {
    const nx = -Math.sin(ang), nz = Math.cos(ang);
    for (let d = 1.1; d < len - 0.6; d += 1.9) {
      const x = a[0] + Math.cos(ang) * d, z = a[1] + Math.sin(ang) * d;
      const lx0 = x + nx * 0.42 * side, lz0 = z + nz * 0.42 * side;
      if (freeAt(lx0, lz0, 0.1)) { K.slate.add(lx0, 0.38, lz0, 0.04, 0.76, 0.04); K.lampHead.add(lx0, 0.78, lz0, 0.13, 0.05, 0.13); }
      const bx = x - nx * 0.5 * side, bz = z - nz * 0.5 * side;
      if (d > 2 && freeAt(bx, bz, 0.2) && (Math.round(d) % 2 === 0)) bench(bx, bz, -ang + (side > 0 ? 0 : Math.PI) + Math.PI);
      side = -side;
    }
  }

  // Trees: palms and round trees, placed with a fixed seed so that the campus is always the same
  const place = mulberry32(596);
  const tree = (x, z, k = 1) => {
    if (place() < 0.42) { // a palm
      const h = (1.5 + place() * 0.7) * k, lean = (place() - 0.5) * 0.12;
      K.trunk.add(x, h / 2, z, 0.045 * k, h, 0.045 * k, 0, lean);
      const n = modest ? 5 : 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + place();
        K.frond.add(x + Math.sin(a) * 0.28 * k, h - 0.04, z + Math.cos(a) * 0.28 * k, 0.12 * k, 0.025, 0.62 * k, a, 0.42);
      }
    } else {
      const h = (0.55 + place() * 0.35) * k, r = (0.36 + place() * 0.22) * k;
      K.trunk.add(x, h / 2, z, 0.06 * k, h, 0.06 * k);
      (place() < 0.5 ? K.crown : K.crown2).add(x, h + r * 0.75, z, r, r * 0.9, r, place() * 3);
    }
  };
  let planted = 0;
  for (let i = 0; i < 400 && planted < (modest ? 26 : 40); i++) {
    const x = -0.3 + place() * (N + 0.6), z = -0.3 + place() * (N + 0.6);
    if (!freeAt(x, z) || nearPath(x, z, 0.65) || Math.hypot(x - 11.6, z - 11.6) < 1.6) continue;
    tree(x, z, 0.9 + place() * 0.3);
    planted++;
  }
  // Beyond the campus: a loose ring of trees on the lawns, fading into the haze
  for (let i = 0; i < (modest ? 40 : 80); i++) {
    const a = place() * Math.PI * 2, d = 10.5 + place() * 14;
    const x = mid[0] + Math.sin(a) * d, z = mid[2] + Math.cos(a) * d;
    if (x > N - 1 && z > N - 1 && Math.abs(x - z) < 2.4) continue; // keep the way in clear
    tree(x, z, 1 + place() * 0.5);
  }

  // The gate: two pillars, a beam and the institute's name
  const [gx, gz] = data.spots.gate;
  const gate = new THREE.Group();
  gate.position.set(gx, 0, gz);
  gate.rotation.y = Math.PI / 4;
  for (const sx of [-0.75, 0.75]) gate.add(solid(block(0.14, 1.1, 0.14, mat(C.navy), sx, 0.55, 0)));
  gate.add(solid(block(1.75, 0.12, 0.18, mat(C.navy), 0, 1.12, 0)));
  scene.add(gate);
  sign("Divengine Virtual Institute", gx + 0.95, gz - 0.25, Math.PI / 4, 1.3);

  // ---------------------------------------------------------------- the buildings
  const roofMat = (s) => flat(new THREE.Color(s.roof || "#142846").getHex());
  const wallMat = mat(N8.wall);
  const pickables = [];
  // A canopy over a front door: a slab on two thin posts
  const canopy = (x, z, w, y = 0.78, depth = 0.5, m = mat(C.navy)) => {
    scene.add(solid(block(w, 0.05, depth, m, x, y, z + depth / 2)));
    for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) K.slate.add(x + sx, y / 2, z + depth - 0.04, 0.04, y, 0.04);
  };
  const door = (x, z, w = 0.42, h = 0.62) => { K.glass.add(x, h / 2 + 0.02, z + 0.014, w, h, 0.02); };
  const plinth = (s, hgt = 0.12) => scene.add(solid(block(s.size[0] + 0.16, hgt, s.size[1] + 0.16, mat(N8.stone), s.at[0] + s.size[0] / 2, hgt / 2, s.at[1] + s.size[1] / 2)));
  const shrubsAt = (pts) => pts.forEach(([x, z, r = 0.17]) => K.shrub.add(x, r * 0.7, z, r, r * 0.8, r, x * 7));

  const build = {
    // Welcome Hall: the largest volume, a full-height glass entrance, a wide canopy, a parapet
    hall(s) {
      const [x, z] = s.at, [w, d] = s.size, h = s.h * H;
      plinth(s);
      scene.add(solid(block(w, h, d, wallMat, x + w / 2, h / 2 + 0.1, z + d / 2)));
      scene.add(solid(block(w + 0.06, 0.1, d + 0.06, roofMat(s), x + w / 2, h + 0.15, z + d / 2)));
      scene.add(solid(block(0.95, h - 0.2, 0.06, glassDark, x + w / 2, (h - 0.2) / 2 + 0.12, z + d + 0.01), false));
      for (const fx of [-0.36, 0, 0.36]) K.sill.add(x + w / 2 + fx, (h - 0.2) / 2 + 0.12, z + d + 0.045, 0.03, h - 0.2, 0.03);
      canopy(x + w / 2, z + d, 1.3, 0.85);
      windows(x, z, w, d, 3, { y0: 0.45, step: 0.66, wh: 0.36, skip: (f, fl, u) => f === "front" && u > 0.25 && u < 0.75 });
      shrubsAt([[x + 0.2, z + d + 0.3], [x + w - 0.2, z + d + 0.3], [x + w + 0.3, z + 0.4]]);
      sign(s.name.en, x + w / 2 + 0.95, z + d + 0.75, 0, 0.8);
    },
    // Library: a calm, tall block wrapped in vertical wooden fins, with a lantern of light on top
    library(s) {
      const [x, z] = s.at, [w, d] = s.size, h = s.h * H;
      plinth(s);
      scene.add(solid(block(w, h, d, wallMat, x + w / 2, h / 2 + 0.1, z + d / 2)));
      scene.add(solid(block(w + 0.3, 0.08, d + 0.3, roofMat(s), x + w / 2, h + 0.14, z + d / 2)));
      scene.add(solid(block(w * 0.5, 0.32, d * 0.5, glass, x + w / 2, h + 0.34, z + d / 2)));
      windows(x, z, w, d, 2, { y0: 0.5, step: 1.05, wh: 0.75, per: 1.2 });
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        K.wood.add(x + u * w, h / 2 + 0.1, z + d + 0.07, 0.035, h - 0.1, 0.08);
        K.wood.add(x + w + 0.07, h / 2 + 0.1, z + u * d, 0.08, h - 0.1, 0.035);
        K.wood.add(x + u * w, h / 2 + 0.1, z - 0.07, 0.035, h - 0.1, 0.08);
        K.wood.add(x - 0.07, h / 2 + 0.1, z + u * d, 0.08, h - 0.1, 0.035);
      }
      canopy(x + w / 2, z + d + 0.1, 0.8, 0.75, 0.35);
      shrubsAt([[x - 0.3, z + d + 0.2], [x + w + 0.3, z + d - 0.2, 0.2]]);
      sign(s.name.en, x + w / 2 - 0.8, z + d + 0.7, 0, 0.6);
    },
    // Mentoring Studio: a low house with a deep tropical gable roof and a wooden veranda
    mentoring(s) {
      const [x, z] = s.at, [w, d] = s.size, h = s.h * H;
      scene.add(solid(block(w + 0.3, 0.1, d + 0.5, mat(N8.wood), x + w / 2, 0.05, z + d / 2 + 0.1)));
      scene.add(solid(block(w - 0.1, h - 0.1, d - 0.2, wallMat, x + w / 2, (h - 0.1) / 2 + 0.1, z + d / 2 - 0.1)));
      const roof = solid(mesh(prismGeo, roofMat(s), x + w / 2, h, z + d / 2));
      roof.scale.set(w + 0.6, 0.75, d + 0.6);
      roof.rotation.y = Math.PI / 2;
      scene.add(roof);
      for (const u of [0.05, 0.5, 0.95]) K.wood.add(x + u * w, h / 2, z + d + 0.22, 0.06, h, 0.06);
      windows(x + 0.05, z - 0.1, w - 0.1, d - 0.2, 1, { y0: 0.35, wh: 0.55, per: 1.3, skip: (f, fl, u) => f === "front" && u > 0.35 && u < 0.65 });
      door(x + w / 2, z + d - 0.2, 0.36, 0.6);
      shrubsAt([[x - 0.25, z + d], [x + w + 0.25, z + d + 0.1], [x - 0.2, z + 0.4, 0.2]]);
      sign(s.name.en, x + w / 2 + 0.85, z + d + 0.75, 0, 0.75);
    },
    // Skills Workshop: an industrial hall with a sawtooth roof and a wide sliding door
    workshop(s) {
      const [x, z] = s.at, [w, d] = s.size, h = s.h * H;
      plinth(s, 0.08);
      scene.add(solid(block(w, h, d, wallMat, x + w / 2, h / 2 + 0.06, z + d / 2)));
      for (let i = 0; i < 3; i++) {
        const tooth = solid(mesh(prismGeo, roofMat(s), x + (i + 0.5) * (w / 3), h + 0.06, z + d / 2));
        tooth.scale.set(w / 3, 0.42, d);
        scene.add(tooth);
        K.glass.add(x + (i + 0.5) * (w / 3), h + 0.17, z + d + 0.005, w / 3 - 0.18, 0.18, 0.02);
      }
      scene.add(solid(block(0.9, 0.78, 0.04, mat(C.steel), x + w / 2, 0.45, z + d + 0.02)));
      for (let i = 1; i < 6; i++) K.sill.add(x + w / 2 - 0.45 + i * 0.15, 0.45, z + d + 0.045, 0.015, 0.76, 0.01);
      windows(x, z, w, d, 1, { y0: 0.4, wh: 0.5, per: 1.4, skip: (f, fl, u) => f === "front" && u > 0.2 && u < 0.8 });
      sign(s.name.en, x + w + 0.35, z + d + 0.6, 0, 0.85);
    },
    // Consulting House: a glass pavilion under a deep navy roof, with slender columns and sun shades
    consulting(s) {
      const [x, z] = s.at, [w, d] = s.size, h = s.h * H;
      plinth(s, 0.1);
      scene.add(solid(block(w - 0.24, h - 0.1, d - 0.24, glass, x + w / 2, (h - 0.1) / 2 + 0.1, z + d / 2)));
      scene.add(solid(block(w + 0.4, 0.14, d + 0.4, roofMat(s), x + w / 2, h + 0.07, z + d / 2)));
      scene.add(solid(block(w - 0.26, 0.06, d - 0.26, wallMat, x + w / 2, h / 2 + 0.06, z + d / 2)));
      for (const [cx, cz] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 1], [0.5, 0], [0, 0.5], [1, 0.5]]) K.navy.add(x + cx * w, h / 2 + 0.05, z + cz * d, 0.06, h - 0.1, 0.06);
      for (let i = 0; i < 4; i++) {
        K.sill.add(x + w / 2, h - 0.25 - i * 0.12, z + d + 0.12, w - 0.1, 0.025, 0.12);
        K.sill.add(x + w + 0.12, h - 0.25 - i * 0.12, z + d / 2, 0.12, 0.025, d - 0.1);
      }
      shrubsAt([[x - 0.25, z + d + 0.3], [x + 0.4, z + d + 0.45, 0.14], [x + w + 0.35, z + 0.3, 0.2]]);
      sign(s.name.en, x + w / 2 - 0.4, z + d + 0.85, 0, 0.85);
    },
    // Project Forum: stepped seats facing a stage with a screen, under a shade sail
    forum(s) {
      const [x, z] = s.at, [w, d] = s.size;
      scene.add(solid(block(w, 0.06, d, mat(N8.paving), x + w / 2, 0.03, z + d / 2), false));
      for (let i = 0; i < 3; i++) scene.add(solid(block(w - 0.3, 0.12 * (i + 1), 0.32, mat(N8.stone), x + w / 2, 0.06 * (i + 1), z + d - 0.2 - i * 0.32)));
      scene.add(solid(block(w - 0.8, 0.12, 0.45, mat(N8.stone), x + w / 2, 0.06, z + 0.35)));
      scene.add(solid(block(1.3, 0.72, 0.05, glassDark, x + w / 2, 0.62, z + 0.12)));
      scene.add(solid(block(1.38, 0.8, 0.03, mat(C.navy), x + w / 2, 0.62, z + 0.09)));
      const sail = solid(block(w - 0.2, 0.03, d - 0.3, mat(C.white), x + w / 2, 1.35, z + d / 2 - 0.1));
      sail.rotation.x = 0.14;
      scene.add(sail);
      for (const [cx, cz] of [[0.1, 0.15], [w - 0.1, 0.15], [0.1, d - 0.25], [w - 0.1, d - 0.25]]) K.slate.add(x + cx, 0.67, z + cz, 0.05, 1.34 + (cz > 1 ? -0.2 : 0.2), 0.05);
      sign(s.name.en, x + w + 0.4, z + d + 0.1, 0, 0.75);
    },
    // Discovery Garden: raised beds, a pergola, a small pond, stepping stones and a hedge
    garden(s) {
      const [x, z] = s.at, [w, d] = s.size;
      scene.add(solid(block(w, 0.04, d, mat(0xbccaa5), x + w / 2, 0.02, z + d / 2), false));
      for (const [bx, bz] of [[0.6, 0.6], [1.5, 0.6], [2.4, 0.6], [0.6, 1.5]]) {
        K.wood.add(x + bx, 0.1, z + bz, 0.62, 0.2, 0.62);
        for (const [dx, dz] of [[-0.14, -0.12], [0.14, 0.1], [0.05, -0.15]]) K.shrub.add(x + bx + dx, 0.26, z + bz + dz, 0.12, 0.1, 0.12, bx);
      }
      for (const [cx, cz] of [[1.25, 1.25], [2.75, 1.25], [1.25, 2.4], [2.75, 2.4]]) K.wood.add(x + cx, 0.55, z + cz, 0.06, 1.1, 0.06);
      for (let i = 0; i < 7; i++) K.wood.add(x + 2, 1.12, z + 1.25 + i * 0.19, 1.65, 0.04, 0.05);
      const pond = mesh(cylGeo, new THREE.MeshPhongMaterial({ color: N8.water, specular: 0xffffff, shininess: 120 }), x + 0.75, 0.04, z + 2.3);
      pond.scale.set(0.45, 0.02, 0.38);
      scene.add(pond);
      for (let i = 0; i < 5; i++) K.stone.add(x + 1.6 + i * 0.3, 0.05, z + d - 0.25 - (i % 2) * 0.12, 0.2, 0.03, 0.16);
      for (let i = 0; i < 6; i++) K.hedge.add(x - 0.12, 0.14, z + 0.25 + i * 0.5, 0.18, 0.28, 0.46);
      sign(s.name.en, x + 0.6, z + d + 0.45, 0, 0.85);
    },
  };
  for (const s of data.spaces) if (build[s.id]) build[s.id](s);

  // ---------------------------------------------------------------- the Science Lab, with an inside
  const [lx, lz] = lab.at, [lw, ld] = lab.size;
  const lh = lab.h * H;
  const L = new THREE.Group();
  L.position.set(lx, 0, lz);
  scene.add(L);
  const casters = []; // the lab's parts that stop casting shadows while it is open
  const add = (o, cast = true) => { solid(o, cast); if (cast) casters.push(o); L.add(o); return o; };
  add(block(lw + 0.16, 0.08, ld + 0.16, mat(N8.stone), lw / 2, 0.04, ld / 2), false);
  add(block(lw, 0.04, ld, mat(C.mist), lw / 2, 0.09, ld / 2), false);
  // Back walls stay, with windows on their outer faces; front walls (+x and +z) fade to open the lab
  add(block(lw, lh, 0.08, wallMat, lw / 2, lh / 2 + 0.08, 0.04));
  add(block(0.08, lh, ld, wallMat, 0.04, lh / 2 + 0.08, ld / 2));
  for (const u of [0.25, 0.75]) {
    add(block(0.5, 0.36, 0.02, glass, lw * u, 1.3, -0.012), false);
    add(block(0.02, 0.36, 0.5, glass, -0.012, 1.3, ld * u), false);
  }
  const fade = [];
  const fading = (o) => { o.material = o.material.clone(); o.material.transparent = true; fade.push(o); return add(o); };
  fading(block(lw, lh, 0.08, wallMat, lw / 2, lh / 2 + 0.08, ld - 0.04));
  fading(block(0.08, lh, ld, mat(C.mist), lw - 0.04, lh / 2 + 0.08, ld / 2));
  // A band of glass on the front faces, and a glass door under a small canopy
  fading(block(lw - 0.3, 0.32, 0.02, glass, lw / 2, 1.3, ld + 0.012));
  fading(block(0.02, 0.32, ld - 0.3, glass, lw + 0.012, 1.3, ld / 2));
  fading(block(0.42, 0.68, 0.02, glassDark, lw / 2, 0.44, ld + 0.014));
  fading(block(0.8, 0.05, 0.4, mat(C.navy), lw / 2, 0.86, ld + 0.2));
  // The roof lifts away with its solar panels and a vent
  const roof = new THREE.Group();
  roof.position.y = lh + 0.08;
  L.add(roof);
  const roofSlab = solid(block(lw + 0.1, 0.12, ld + 0.1, mat(new THREE.Color(lab.roof).getHex(), { transparent: true }), lw / 2, 0.06, ld / 2));
  casters.push(roofSlab);
  roof.add(roofSlab);
  for (const [px0, pz0] of [[0.5, 0.55], [1.15, 0.55], [0.5, 1.3], [1.15, 1.3]]) {
    const p = solid(block(0.55, 0.03, 0.5, glassDark, px0, 0.2, pz0));
    p.rotation.x = -0.25;
    roof.add(p);
  }
  roof.add(solid(block(0.3, 0.2, 0.3, mat(C.grey), lw - 0.35, 0.22, ld - 0.3)));
  const labHit = block(lw, lh, ld, new THREE.MeshBasicMaterial({ visible: false }), lw / 2, lh / 2, ld / 2);
  L.add(labHit);
  pickables.push(labHit);
  sign(lab.name.en, lx + lw + 0.45, lz + ld + 0.55, 0, 0.75);
  // Inside: shelves on the back walls, a board, a bench with the circuit
  const shelf = mat(C.slate);
  L.add(block(1.2, 0.05, 0.22, shelf, lw / 2, 1.0, 0.2), block(1.2, 0.05, 0.22, shelf, lw / 2, 1.4, 0.2));
  for (let i = 0; i < 5; i++) L.add(block(0.07, 0.18, 0.07, mat([C.steel, C.accent, C.navy][i % 3]), 0.5 + i * 0.22, 1.12, 0.2));
  L.add(block(0.05, 0.7, 1.2, mat(C.navy), 0.1, 1.15, 1.0));
  const benchG = new THREE.Group();
  benchG.position.set(lw / 2, 0.06, ld / 2 + 0.05);
  L.add(benchG);
  benchG.add(block(1.1, 0.06, 0.5, mat(C.navy), 0, 0.5, 0));
  for (const [x, z] of [[-0.5, -0.2], [0.5, -0.2], [-0.5, 0.2], [0.5, 0.2]]) benchG.add(block(0.05, 0.5, 0.05, mat(C.slate), x, 0.25, z));
  const top = 0.53;
  const battery = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16), mat(C.black), -0.35, top + 0.05, 0);
  battery.rotation.z = Math.PI / 2;
  benchG.add(battery);
  benchG.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), mat(C.accent), -0.255, top + 0.05, 0).rotateZ(Math.PI / 2));
  const sw = new THREE.Group();
  sw.position.set(0, top, 0.12);
  sw.add(block(0.14, 0.03, 0.08, mat(C.slate), 0, 0.015, 0));
  const lever = new THREE.Group();
  lever.position.set(-0.05, 0.04, 0);
  lever.add(block(0.12, 0.015, 0.02, mat(C.black), 0.06, 0, 0));
  lever.rotation.z = 0.6;
  sw.add(lever);
  benchG.add(sw);
  const lamp = new THREE.Group();
  lamp.position.set(0.35, top, 0);
  lamp.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.04, 16), mat(C.slate), 0, 0.02, 0));
  lamp.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), mat(C.slate), 0, 0.1, 0));
  const bulbMat = new THREE.MeshLambertMaterial({ color: 0xf2f4f8, emissive: 0x000000 });
  lamp.add(mesh(new THREE.SphereGeometry(0.06, 16, 12), bulbMat, 0, 0.2, 0));
  benchG.add(lamp);
  const glow = new THREE.PointLight(0xfff6e0, 0, 2.2, 1.6);
  glow.position.set(0.35, top + 0.25, 0);
  benchG.add(glow);
  const wireMat = mat(C.steel);
  const wire = (a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const g = new THREE.Group();
    g.position.set(a[0], top + 0.008, a[1]);
    g.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.add(block(len, 0.012, 0.012, wireMat, len / 2, 0, 0));
    benchG.add(g);
    return g;
  };
  wire([-0.27, 0.02], [-0.06, 0.12]);
  wire([0.07, 0.12], [0.33, 0.03]);
  const lastWire = wire([0.35, -0.05], [-0.42, -0.05]);
  lastWire.scale.x = 0.001;

  // ---------------------------------------------------------------- people (the v0.2 figures, unchanged)
  const blobCv = document.createElement("canvas");
  blobCv.width = blobCv.height = 64;
  const bg = blobCv.getContext("2d");
  const grad = bg.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(12,15,22,0.38)");
  grad.addColorStop(1, "rgba(12,15,22,0)");
  bg.fillStyle = grad;
  bg.fillRect(0, 0, 64, 64);
  const blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobCv), transparent: true, depthWrite: false });
  const blobGeo = new THREE.PlaneGeometry(0.42, 0.42);
  function person(p) {
    const g = new THREE.Group();
    const skin = mat(new THREE.Color(p.skin).getHex()), shirt = mat(new THREE.Color(p.shirt).getHex()), hair = mat(new THREE.Color(p.hair).getHex());
    const body = new THREE.Group();
    const legs = [block(0.06, 0.24, 0.07, mat(C.black), -0.045, 0.12, 0), block(0.06, 0.24, 0.07, mat(C.black), 0.045, 0.12, 0)];
    legs.forEach((l) => body.add(l));
    body.add(mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.3, 10), shirt, 0, 0.39, 0));
    const arm = new THREE.Group();
    arm.position.set(0.12, 0.5, 0);
    arm.add(block(0.05, 0.22, 0.05, shirt, 0, -0.1, 0));
    const arm2 = new THREE.Group();
    arm2.position.set(-0.12, 0.5, 0);
    arm2.add(block(0.05, 0.22, 0.05, shirt, 0, -0.1, 0));
    body.add(arm, arm2);
    body.add(mesh(new THREE.SphereGeometry(0.085, 14, 10), skin, 0, 0.64, 0));
    body.add(mesh(new THREE.SphereGeometry(0.09, 14, 8, 0, Math.PI * 2, 0, p.style === "hijab" ? Math.PI * 0.62 : Math.PI * 0.45), hair, 0, 0.655, -0.005));
    if (p.style === "long" || p.style === "hijab") body.add(block(0.17, 0.16, 0.05, hair, 0, 0.57, -0.06));
    body.scale.setScalar({ child: 0.72, teen: 0.9, adult: 1, senior: 1 }[p.age] || 1);
    const blob = mesh(blobGeo, blobMat, 0, 0.012, 0);
    blob.rotation.x = -Math.PI / 2;
    g.add(body, blob);
    g.userData = { legs, arm, arm2 };
    return g;
  }
  const pick = (age, not = []) => data.people.find((p) => p.age === age && !not.includes(p.id));
  const pa = pick("teen"), pb = pick("teen", [pa.id]);
  const A = person(pa), B = person(pb);
  L.add(A, B);
  const labDoor = [lw / 2, ld + 0.9];
  const spotA = [lw / 2 - 0.12, ld / 2 + 0.48];
  const spotB = [lw / 2 + 0.62, ld / 2 + 0.3];
  const put = (who, [x, z], face, y = 0.1) => { who.position.set(x, y, z); if (face !== undefined) who.rotation.y = face; };

  // People around the campus: some standing at the plaza and the forum, some walking along the paths
  const others = data.people.filter((p) => p.id !== pa.id && p.id !== pb.id);
  const standing = [[px + 1.05, pz + 0.35, -2], [px + 0.75, pz + 0.8, 2.6], [5.9, 10.6, Math.PI], [6.6, 10.7, Math.PI], [2.6, 9.2, 0.4], [5.5, 7.3, 0.2]];
  standing.forEach(([x, z, ry], i) => { const p = person(others[i % others.length]); put(p, [x, z], ry, 0.03); scene.add(p); });
  const routes = [["gate", "plaza", "hall"], ["plaza", "consulting"], ["hall", "library"]].map((r) => r.map(node));
  const walkers = routes.map((route, i) => { const p = person(others[(i + 6) % others.length]); scene.add(p); return { p, route, speed: 0.32 + i * 0.05, phase: i * 7 }; });
  const routeLen = (r) => r.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - r[i][0], b[1] - r[i][1]), 0);
  walkers.forEach((w) => (w.len = routeLen(w.route)));
  function moveWalkers(clock) {
    for (const w of walkers) {
      const total = w.len * 2;
      let d = (clock * w.speed + w.phase) % total;
      const back = d > w.len;
      if (back) d = total - d;
      let i = 0;
      while (i < w.route.length - 2 && d > Math.hypot(w.route[i + 1][0] - w.route[i][0], w.route[i + 1][1] - w.route[i][1])) {
        d -= Math.hypot(w.route[i + 1][0] - w.route[i][0], w.route[i + 1][1] - w.route[i][1]);
        i++;
      }
      const a = w.route[i], b = w.route[i + 1];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const k = Math.min(1, d / seg), side = back ? -0.12 : 0.12;
      const nx = -(b[1] - a[1]) / seg, nz = (b[0] - a[0]) / seg;
      w.p.position.set(a[0] + (b[0] - a[0]) * k + nx * side, 0.03, a[1] + (b[1] - a[1]) * k + nz * side);
      w.p.rotation.y = Math.atan2((b[0] - a[0]) * (back ? -1 : 1), (b[1] - a[1]) * (back ? -1 : 1));
      const sw0 = Math.sin(clock * 9 + w.phase) * 0.45;
      w.p.userData.legs[0].rotation.x = sw0;
      w.p.userData.legs[1].rotation.x = -sw0;
    }
  }

  kits.forEach((k) => k.build());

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

  let open = -1;
  function apply(dt) {
    segS += dt;
    clock += dt;
    moveWalkers(clock);
    let o = 0, light = 0, wired = 0, leverOn = 0;
    A.visible = B.visible = false;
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
          const s0 = k < 1 ? Math.sin(segS * 14) * 0.5 : 0;
          [A, B].forEach((who) => { who.userData.legs[0].rotation.x = s0; who.userData.legs[1].rotation.x = -s0; });
        } else [A, B].forEach((who) => who.userData.legs.forEach((l) => (l.rotation.x = 0)));
        if (["wire", "switch", "light", "off"].includes(ph)) { put(A, spotA, Math.PI); put(B, spotB, -Math.PI * 0.75); }
        A.userData.arm.rotation.x = 0;
        B.userData.arm.rotation.x = 0;
        B.position.y = 0.1;
        if (ph === "wire") { wired = Math.min(1, k * 1.3); A.userData.arm.rotation.x = -0.9 * Math.sin(Math.min(1, k * 1.3) * Math.PI); }
        if (["switch", "light", "off"].includes(ph)) wired = 1;
        if (ph === "switch") { leverOn = Math.min(1, k * 1.6); A.userData.arm.rotation.x = -1.1 * Math.sin(Math.min(1, k * 1.6) * Math.PI); light = k > 0.6 ? (k - 0.6) / 0.4 : 0; }
        if (ph === "light") { leverOn = 1; light = 1; B.userData.arm.rotation.x = -2.6 * Math.sin(Math.min(1, k * 2) * Math.PI); B.position.y = 0.1 + Math.max(0, Math.sin(k * Math.PI * 4)) * 0.06; }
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
    lastWire.scale.x = Math.max(0.001, wired);
    lever.rotation.z = 0.6 * (1 - leverOn);
    bulbMat.emissive.setRGB(light, light * 0.93, light * 0.75);
    glow.intensity = 2.4 * light;
    if (o !== open) {
      open = o;
      fade.forEach((m) => { m.material.opacity = 1 - 0.9 * o; m.material.depthWrite = o < 0.5; m.castShadow = o < 0.3; });
      roof.position.y = lh + 0.08 + 0.9 * o;
      roofSlab.material.opacity = 1 - o;
      roof.visible = o < 0.99;
      casters.forEach((c) => (c.castShadow = o < 0.3));
      renderer.shadowMap.needsUpdate = true;
    }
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
