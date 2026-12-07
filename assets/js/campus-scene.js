// The 3D campus, built once: the eight spaces with their architecture, the environment, the light, the
// Science Lab with its inside and its circuit, and people. Used by the home page's hero
// (assets/js/campus3d.js, a guided tour) and by the demo (assets/js/demo/view3d.js, a campus the visitor
// explores). Three.js is passed in, so that this module costs nothing until the 3D campus is needed.
//
// buildCampus(THREE, data, { modest }) returns:
//   scene, sun          the scene and its sun (shadow map drawn by the caller's renderer)
//   pickables           invisible boxes over the spaces, each with userData.space = the space's id
//   centers[id]         the middle of each space, [x, y, z], for cameras and markers
//   moveWalkers(clock)  places the people who walk along the paths, at a time in seconds
//   lab                 the Science Lab: A, B (two students), labDoor, spotA, spotB, put(who, [x, z], face),
//                       setOpen(0..1) (front walls fade, roof lifts; true when the shadows must be redrawn),
//                       setCircuit({ wired, leverOn, light }) (0..1 each)

// A rig is where the camera looks (t), how far it is (r), and from where: azimuth (az, degrees, 0 = from
// +z, 90 = from +x) and elevation (el, degrees). Wide rigs move back on narrow screens.
export function rigPosition(g, fit = 1) {
  const r = g.r * (g.wide === false ? 1 : fit);
  const az = (g.az * Math.PI) / 180, el = (g.el * Math.PI) / 180;
  return [g.t[0] + r * Math.cos(el) * Math.sin(az), g.t[1] + r * Math.sin(el), g.t[2] + r * Math.cos(el) * Math.cos(az)];
}

export const smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
export const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
export const lerp = (a, b, k) => a + (b - a) * k;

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

export function buildCampus(THREE, data, { modest = false } = {}) {
  const C = { navy: 0x142846, black: 0x0c0f16, steel: 0x3d5a87, accent: 0x8fa6cc, slate: 0x5a6a84, grey: 0xc8d0db, mist: 0xe3e7ee, cloud: 0xeef1f6, white: 0xffffff };
  // The environment's natural colours, kept soft so that the buildings carry the identity
  const N8 = { sky: 0xe4ebf3, grass: 0xb3c29c, lawn: 0xa7b98f, paving: 0xe9e6df, path: 0xd8d3c8, stone: 0xcfd2d6, wood: 0xb58f66, leaf: 0x7f9e6c, leaf2: 0x96b07f, palm: 0x6d9364, trunk: 0x8a7460, water: 0x8fb6cc, wall: 0xf6f7f9 };
  const H = 1 / 22; // SVG heights (px) to scene units
  const space = (id) => data.spaces.find((s) => s.id === id);
  const lab = space("lab");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(N8.sky);
  scene.fog = new THREE.Fog(N8.sky, 34, 78);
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
  const hitMat = new THREE.MeshBasicMaterial();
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
  const labHit = block(lw, lh, ld, hitMat, lw / 2, lh / 2, ld / 2);
  labHit.visible = false; // never drawn; the raycaster still finds it
  labHit.userData.space = "lab";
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

  // Invisible boxes to pick the other spaces with a pointer, and the middle of each space
  const centers = {};
  for (const s of data.spaces) {
    const h = s.h && !s.kind ? Math.max(1, s.h * H) : 1;
    centers[s.id] = [s.at[0] + s.size[0] / 2, h / 2, s.at[1] + s.size[1] / 2];
    if (s.id === "lab") continue;
    const hb = block(s.size[0] + 0.2, h + 0.3, s.size[1] + 0.2, hitMat, centers[s.id][0], (h + 0.3) / 2, centers[s.id][2]);
    hb.visible = false;
    hb.userData.space = s.id;
    scene.add(hb);
    pickables.push(hb);
  }

  let openNow = -1;
  const setOpen = (o) => {
    if (o === openNow) return false;
    openNow = o;
    fade.forEach((m) => { m.material.opacity = 1 - 0.9 * o; m.material.depthWrite = o < 0.5; m.castShadow = o < 0.3; });
    roof.position.y = lh + 0.08 + 0.9 * o;
    roofSlab.material.opacity = 1 - o;
    roof.visible = o < 0.99;
    casters.forEach((c) => (c.castShadow = o < 0.3));
    return true;
  };
  const setCircuit = ({ wired = 0, leverOn = 0, light = 0 }) => {
    lastWire.scale.x = Math.max(0.001, wired);
    lever.rotation.z = 0.6 * (1 - leverOn);
    bulbMat.emissive.setRGB(light, light * 0.93, light * 0.75);
    glow.intensity = 2.4 * light;
  };
  setCircuit({});
  return { scene, sun, pickables, centers, moveWalkers, lab: { A, B, labDoor, spotA, spotB, put, setOpen, setCircuit } };
}
