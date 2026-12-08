// Campus v0.4 (task 597): the people of the 3D campus and the academic life they make visible. Used by
// campus-scene.js, so the home page's hero and the demo share it.
//
// Figures: a family of stylized low-poly people with human proportions: a rounded head with hair, a neck,
// a tapered torso, two-part arms and legs with simple joints (shoulders, elbows, hips, knees), hands and
// shoes. No faces: the camera is too far for them. Children, young people, adults and experts differ in
// proportions (head to body, leg length, height), clothes (tee, long sleeves, hoodie, jacket; trousers,
// shorts, skirt; a backpack) and what they are doing, not in caricature. Skin, hair and clothes come from
// _build/campus.json.
//
// Cost: every figure is a set of joints (plain Object3D, never drawn), and all their parts are drawn as a
// few instanced meshes shared by everyone (spheres, hair caps, limbs, torsos, skirts, boxes, contact
// shadows): seven draw calls for all the people, whatever their number. People cast no real shadow (the
// sun's shadow map is static); each has a soft contact shadow instead.
//
// Life: small scenes with a purpose, each tied to a place: a visitor walking from the gate to the Welcome
// Hall, a student carrying books to the Library, a conversation at the plaza, someone reading on a bench,
// a student with a laptop at the Library, children planting with a mentor in the Discovery Garden, a
// project presented at the Forum, a mentoring conversation, an adult learner at a computer at the Skills
// Workshop, and a consultation at the Consulting House. Who plays each role and the timing follow a seed.
// Everything is a function of time, so a frame can be drawn at any moment (and a still one under reduced
// motion): planLife() has no Three.js and can be checked in node.
//
//   planLife(data, seed, { modest })   the actors: { id, scene, person, at(t) -> { x, z, y, ry, pose } },
//                                      plus props (seats, a table, a laptop) to build once
//   createCrowd(THREE, scene, opts)    figures: crowd.figure(person) -> { x, y, z, ry, visible, pose },
//                                      crowd.finish() after the last figure, crowd.flush() before drawing

// The same seeded generator as campus-scene.js (kept here so that the two modules do not import each other)
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- proportions (scene units, adult = 1)
// An adult is about 0.72 tall: doors are about 0.65 high, buildings 1.6 to 2.7.
const BODY = { foot: 0.025, shin: 0.17, thigh: 0.17, torso: 0.21, neck: 0.025, head: 0.06, shoulder: 0.08, hip: 0.04, arm: 0.13, fore: 0.12, armR: 0.02, legR: 0.027 };
const AGES = {
  child: { scale: 0.64, head: 1.32, legs: 0.9 },
  teen: { scale: 0.9, head: 1.06, legs: 1.02 },
  adult: { scale: 1, head: 1, legs: 1 },
  senior: { scale: 0.97, head: 1, legs: 0.98, lean: 0.1 },
};
export const legLength = (age) => (BODY.foot + (BODY.shin + BODY.thigh) * (AGES[age] || AGES.adult).legs) * (AGES[age] || AGES.adult).scale;

// ---------------------------------------------------------------- poses (angles in radians)
// Joints turn about x: negative swings forward. Hips and knees: a positive knee bends the leg back.
// ab* opens an arm sideways; lean bends the torso forward; nod and turn move the head; seat (a height) sits
// the figure down with its hips there; otherwise its feet stay on the ground.
export const rest = () => ({ hipL: 0, hipR: 0, knL: 0, knR: 0, shL: 0, shR: 0, abL: 0, abR: 0, elL: -0.12, elR: -0.12, lean: 0, nod: 0, turn: 0, seat: null, prop: null });
const wave = (t, f, a = 1, ph = 0) => Math.sin(t * f + ph) * a;
// A short gesture now and then: 0 most of the time, rising to 1 for `len` seconds every `every` seconds
const now = (t, every, len, ph = 0) => { const k = ((t + ph) % every + every) % every; return k < len ? Math.sin((k / len) * Math.PI) : 0; };

export const POSES = {
  stand(t, ph = 0) { const p = rest(); p.turn = wave(t, 0.23, 0.18, ph); p.nod = wave(t, 0.31, 0.04, ph); p.abL = p.abR = 0.04; return p; },
  walk(cycle) {
    const p = rest(), s = Math.sin(cycle);
    p.hipL = 0.42 * s; p.hipR = -0.42 * s;
    p.knL = 0.12 + 0.5 * Math.max(0, Math.sin(cycle + 1.9)); p.knR = 0.12 + 0.5 * Math.max(0, Math.sin(cycle + 1.9 + Math.PI));
    p.shL = -0.38 * s; p.shR = 0.38 * s; p.elL = p.elR = -0.35;
    return p;
  },
  // Speaking: one hand explains, the head moves; listening: still, a nod now and then
  talk(t, speaking, ph = 0) {
    const p = POSES.stand(t, ph);
    if (speaking) { p.shR = -0.55 + wave(t, 2.1, 0.22, ph); p.elR = -1.05 + wave(t, 3.3, 0.25, ph); p.abR = 0.12; p.nod = wave(t, 2.6, 0.08, ph); p.turn *= 0.3; }
    else { p.nod = 0.12 * now(t, 4.2, 0.9, ph); p.turn *= 0.2; p.shL = p.shR = -0.12; p.elL = p.elR = -0.5; p.abL = p.abR = -0.05; }
    return p;
  },
  sit(seat) { const p = rest(); p.seat = seat; p.hipL = p.hipR = -1.5; p.knL = p.knR = 1.45; p.shL = p.shR = -0.3; p.elL = p.elR = -0.9; p.abL = p.abR = -0.1; return p; },
  // Sitting with a book: both hands hold it, the head bends to it, and a page turns now and then
  read(t, seat, ph = 0) {
    const p = POSES.sit(seat);
    p.shL = p.shR = -0.55; p.elL = p.elR = -1.3; p.abL = p.abR = -0.22; p.nod = 0.38 + wave(t, 0.4, 0.04, ph);
    const page = now(t, 7, 1.1, ph);
    p.shR -= 0.25 * page; p.abR += 0.35 * page;
    p.prop = "book";
    return p;
  },
  // Sitting with a laptop on the knees, typing in short bursts and looking up now and then
  laptop(t, seat, ph = 0) {
    const p = POSES.sit(seat);
    const typing = now(t, 5, 3.6, ph) > 0 ? 1 : 0;
    p.shL = p.shR = -0.45; p.elL = -1.0 + typing * wave(t, 15, 0.07); p.elR = -1.0 + typing * wave(t, 15, 0.07, 1.7); p.abL = p.abR = -0.12;
    p.nod = 0.42 - 0.3 * now(t, 9, 1.6, ph + 3);
    p.prop = "laptop";
    return p;
  },
  // Standing at a table, working at a computer
  computer(t, ph = 0) {
    const p = POSES.stand(t, ph);
    const typing = now(t, 6, 4.2, ph) > 0 ? 1 : 0;
    p.lean = 0.12; p.turn *= 0.2; p.nod = 0.3 - 0.22 * now(t, 11, 1.8, ph + 2);
    p.shL = p.shR = -0.55; p.elL = -0.95 + typing * wave(t, 14, 0.07); p.elR = -0.95 + typing * wave(t, 14, 0.07, 2); p.abL = p.abR = -0.1;
    return p;
  },
  // Crouching at a garden bed, the hands working in the soil
  plant(t, ph = 0) {
    const p = rest();
    p.hipL = -1.55; p.hipR = -1.35; p.knL = 2.2; p.knR = 2.0; p.lean = 0.55; p.nod = 0.25;
    p.shL = -1.05 + wave(t, 1.7, 0.25, ph); p.shR = -1.05 + wave(t, 1.7, 0.25, ph + Math.PI); p.elL = p.elR = -0.35;
    return p;
  },
  // A mentor next to them: explains, and points at the bed now and then
  guide(t, speaking, ph = 0) {
    const p = POSES.talk(t, speaking, ph);
    const point = now(t, 8, 2.2, ph);
    p.shL = -0.12 - 0.9 * point; p.elL = -0.2; p.lean = 0.1 * point; p.nod = Math.max(p.nod, 0.25 * point);
    return p;
  },
  // Presenting a project: turns to the screen and points at it, then explains to the audience
  present(t, ph = 0) {
    const p = POSES.talk(t, true, ph);
    const show = now(t, 9, 3.2, ph);
    p.shL = -0.2 - 1.15 * show; p.abL = 0.35 * show; p.elL = -0.15; p.turn = 0.45 * show;
    return p;
  },
  // In the audience (sitting, or standing when seat is null): listening, and applauding at the end
  audience(t, seat, ph = 0) {
    const p = seat == null ? POSES.stand(t, ph) : POSES.sit(seat);
    const clap = now(t, 18, 2.2, ph);
    if (clap > 0) { p.shL = p.shR = -0.75; p.elL = p.elR = -1.25; const k = Math.abs(Math.sin(t * 13)); p.abL = p.abR = -0.28 + 0.14 * k; }
    p.nod = 0.06 + 0.1 * now(t, 6, 1, ph);
    p.turn = wave(t, 0.2, 0.12, ph);
    return p;
  },
  // Sitting and talking (mentoring): the speaker gestures, the other listens and nods
  sitTalk(t, seat, speaking, ph = 0) {
    const p = POSES.sit(seat);
    if (speaking) { p.shR = -0.6 + wave(t, 2, 0.2, ph); p.elR = -1.1 + wave(t, 3.1, 0.25, ph); p.abR = 0.1; p.nod = wave(t, 2.4, 0.07, ph); }
    else p.nod = 0.1 * now(t, 4, 0.9, ph);
    p.lean = 0.12;
    return p;
  },
  // Holding a tablet and showing it (the consultant)
  tablet(t, speaking, ph = 0) {
    const p = POSES.talk(t, speaking, ph);
    p.shL = -0.55; p.elL = -1.15; p.abL = -0.1;
    p.prop = "tablet";
    return p;
  },
};

// ---------------------------------------------------------------- the scenes of academic life
// Places are computed from the campus data: the doors of the spaces, the plaza, the gate.
export function planLife(data, seed = 1, { modest = false } = {}) {
  const rnd = mulberry32((seed >>> 0) ^ 0x597);
  const space = (id) => data.spaces.find((s) => s.id === id);
  const doorOf = (s) => [s.at[0] + s.size[0] / 2, s.at[1] + s.size[1] + 0.55];
  const node = (name) => (Array.isArray(name) ? name : data.spots[name] || doorOf(space(name)));
  const [px, pz] = data.spots.plaza;
  const face = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);

  // Casting: people of the right age, nobody twice while others are free; the lab's two students are
  // the first two young people (as before) and are not cast here.
  const teens = data.people.filter((p) => p.age === "teen");
  const used = new Map([[teens[0].id, 1], [teens[1].id, 1]]);
  const ALT = ["#3D5A87", "#8FA6CC", "#5A6A84", "#142846", "#B7C3D6", "#6E7F99"];
  function cast(ages) {
    const fits = data.people.filter((p) => ages.includes(p.age));
    const least = Math.min(...fits.map((p) => used.get(p.id) || 0));
    const pool = fits.filter((p) => (used.get(p.id) || 0) === least);
    const p = pool[Math.floor(rnd() * pool.length)];
    const n = used.get(p.id) || 0;
    used.set(p.id, n + 1);
    // Someone who appears twice wears another colour the second time
    return n ? { ...p, shirt: ALT.filter((c) => c.toLowerCase() !== p.shirt.toLowerCase())[(n + Math.floor(rnd() * 4)) % 5] } : p;
  }

  const actors = [], props = [];
  const still = (scene, person, x, z, ry, pose, y = 0) => actors.push({ id: `${scene}-${actors.length}`, scene, person, at: (t) => ({ x, z, y, ry, pose: pose(t) }) });

  // Walking a route back and forth, stopping a few seconds at each end (looking at where they arrived)
  function walker(scene, person, names, { speed = 0.42, stop = 3.5, side = 0.14, ph = 0, carry = null } = {}) {
    const pts = names.map(node);
    const legs = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]));
    const len = legs.reduce((a, b) => a + b, 0), walkT = len / speed, cycle = 2 * (walkT + stop);
    actors.push({ id: `${scene}-${actors.length}`, scene, person, at(t) {
      let k = (((t + ph) % cycle) + cycle) % cycle, back = false, d;
      if (k < walkT) d = k * speed;
      else if (k < walkT + stop) d = len;
      else if (k < 2 * walkT + stop) { back = true; d = len - (k - walkT - stop) * speed; }
      else { back = true; d = 0; }
      const moving = (k < walkT) || (k >= walkT + stop && k < 2 * walkT + stop);
      let i = 0;
      while (i < legs.length - 1 && d > legs[i]) { d -= legs[i]; i++; }
      const a = pts[i], b = pts[i + 1], f = Math.min(1, d / (legs[i] || 1));
      const nx = -(b[1] - a[1]) / (legs[i] || 1), nz = (b[0] - a[0]) / (legs[i] || 1);
      const off = back ? -side : side;
      const x = a[0] + (b[0] - a[0]) * f + nx * off, z = a[1] + (b[1] - a[1]) * f + nz * off;
      const ry = back ? face(b, a) : face(a, b);
      let pose;
      if (moving) pose = POSES.walk(t * 7.5 + ph);
      else { pose = POSES.stand(t, ph); pose.nod = 0.06; }
      if (carry === "book") { pose.shL = -0.45; pose.elL = -1.45; pose.abL = -0.2; pose.prop = "carry"; }
      return { x, z, y: 0, ry, pose };
    } });
  }

  // 1. Arriving: a visitor walks from the gate to the Welcome Hall, round the edge of the plaza (not
  // through the fountain, nor over its benches), and back
  walker("arrival", cast(["adult", "senior"]), ["gate", [px + 1.55, pz + 1.15], [px - 0.1, pz + 1.8], [px - 1.15, pz + 1.25], [px - 1.45, pz - 0.4], "hall"], { ph: rnd() * 40, stop: 4.5, side: 0 });
  // 2. A student takes books from the Welcome Hall to the Library (round the Hall's corner, which the
  // straight path between the two doors clips)
  if (!modest) walker("library-walk", cast(["teen", "adult"]), ["hall", [4.05, 6.95], [3.55, 5.2], "library"], { ph: rnd() * 30, speed: 0.36, carry: "book" });

  // 3. A conversation at the plaza: two people by the fountain, taking turns to speak
  {
    // on the paving between the fountain and the benches, where the path to the Consulting House leaves
    const ph = rnd() * 20, a = [px + 0.98, pz + 0.22], b = [px + 1.02, pz - 0.2];
    const turnOf = (t) => Math.floor((t + ph) / 3.6) % 2;
    const pa = cast(["teen", "adult"]), pb = cast(["adult", "teen"]);
    actors.push({ id: "plaza-talk-a", scene: "plaza-talk", person: pa, at: (t) => ({ x: a[0], z: a[1], y: 0, ry: face(a, b), pose: POSES.talk(t, turnOf(t) === 0, ph) }) });
    actors.push({ id: "plaza-talk-b", scene: "plaza-talk", person: pb, at: (t) => ({ x: b[0], z: b[1], y: 0, ry: face(b, a), pose: POSES.talk(t, turnOf(t) === 1, ph + 1) }) });
  }
  // 4. Reading on a plaza bench (the bench to the north-west of the fountain, as campus-scene.js puts it)
  {
    const a = Math.PI / 4 + Math.PI; // bench i = 2
    const x = px + Math.sin(a) * 1.15, z = pz + Math.cos(a) * 1.15, ry = a + Math.PI, ph = rnd() * 10;
    // the seat board is at 0.2 (0.04 thick); sit a little forward of the bench's middle
    const fx = Math.sin(ry) * 0.03, fz = Math.cos(ry) * 0.03;
    still("bench-reader", cast(["senior", "adult"]), x + fx, z + fz, ry, (t) => POSES.read(t, 0.22, ph));
  }
  // 5. A student with a laptop on a seat beside the Library's entrance
  {
    const lib = space("library"), x = lib.at[0] + lib.size[0] - 0.1, z = lib.at[1] + lib.size[1] + 0.42, ph = rnd() * 10;
    props.push({ kind: "seat", x, z, w: 0.34, d: 0.2, h: 0.22, ry: 0 });
    still("library-laptop", cast(["adult", "teen"]), x, z + 0.02, 0, (t) => POSES.laptop(t, 0.22, ph));
  }
  // 6. Discovery Garden: two children plant at a raised bed while a mentor explains
  {
    const g = space("garden"), [gx, gz] = g.at, ph = rnd() * 10;
    const bed = [gx + 1.5, gz + 0.6];
    const c1 = [bed[0] - 0.15, bed[1] + 0.48], c2 = [bed[0] + 0.32, bed[1] + 0.46], m = [bed[0] + 0.1, bed[1] + 0.98];
    still("garden", cast(["child"]), c1[0], c1[1], Math.PI + 0.15, (t) => POSES.plant(t, ph));
    still("garden", cast(["child"]), c2[0], c2[1], Math.PI - 0.25, (t) => POSES.plant(t, ph + 2.1));
    still("garden", cast(["adult", "senior"]), m[0], m[1], face(m, bed), (t) => POSES.guide(t, Math.floor((t + ph) / 5) % 3 !== 2, ph));
  }
  // 7. Project Forum: a student presents beside the screen, on the stage (0.12 high); the audience
  // listens and applauds: one sits on the edge of the step nearest the stage (0.36 high, legs hanging in
  // front of it), the others stand on the floor between the steps and the stage
  {
    const f = space("forum"), [fx, fz] = f.at, [fw, fd] = f.size, ph = rnd() * 18;
    still("forum", cast(["teen", "adult"]), fx + fw / 2 - 0.75, fz + 0.38, 0.25, (t) => POSES.present(t, ph), 0.12);
    const front = fz + fd - 1.0; // the front edge of the highest step (three steps 0.32 deep, 0.2 from the back)
    still("forum", cast(["teen", "child"]), fx + fw / 2 + 0.35, front + 0.12, Math.PI, (t) => POSES.audience(t, 0.36, ph + 0.3));
    still("forum", cast(["adult", "senior"]), fx + fw / 2 - 0.25, front - 0.22, Math.PI + 0.15, (t) => POSES.audience(t, null, ph));
    if (!modest) still("forum", cast(["child", "adult"]), fx + fw / 2 + 0.85, front - 0.24, Math.PI - 0.2, (t) => POSES.audience(t, null, ph + 0.6));
  }
  // 8. Mentoring: a mentor and a student talk, sitting face to face in front of the Mentoring Studio
  {
    const s = space("mentoring"), x0 = s.at[0] + 0.32, z0 = s.at[1] + s.size[1] + 1.25, ph = rnd() * 12;
    const a = [x0, z0], b = [x0 + 0.52, z0];
    props.push({ kind: "seat", x: a[0], z: a[1], w: 0.18, d: 0.18, h: 0.22, ry: 0 }, { kind: "seat", x: b[0], z: b[1], w: 0.18, d: 0.18, h: 0.22, ry: 0 });
    const turnOf = (t) => Math.floor((t + ph) / 4.4) % 2;
    still("mentoring", cast(["senior"]), a[0] - 0.03, a[1], face(a, b), (t) => POSES.sitTalk(t, 0.22, turnOf(t) === 0, ph));
    still("mentoring", cast(["adult", "teen"]), b[0] + 0.03, b[1], face(b, a), (t) => POSES.sitTalk(t, 0.22, turnOf(t) === 1, ph + 1));
  }
  // 9. Skills Workshop: an adult learner at a computer on a standing table by the door
  {
    const s = space("workshop"), x = s.at[0] + 0.35, z = s.at[1] + s.size[1] + 0.45, ph = rnd() * 10;
    props.push({ kind: "table", x, z, w: 0.38, d: 0.24, h: 0.42, ry: 0 }, { kind: "laptop", x, z: z + 0.02, y: 0.42, ry: 0 });
    still("workshop", cast(["adult", "senior"]), x, z + 0.26, Math.PI, (t) => POSES.computer(t, ph));
  }
  // 10. Consulting House: an expert shows something on a tablet to someone from an organization
  {
    const s = space("consulting"), a = [s.at[0] + s.size[0] - 0.42, s.at[1] + s.size[1] + 0.62], b = [a[0] + 0.42, a[1] - 0.12], ph = rnd() * 12;
    const turnOf = (t) => Math.floor((t + ph) / 4) % 3 === 2 ? 1 : 0;
    still("consulting", cast(["senior", "adult"]), a[0], a[1], face(a, b) - 0.3, (t) => POSES.tablet(t, turnOf(t) === 0, ph));
    still("consulting", cast(["adult"]), b[0], b[1], face(b, a), (t) => POSES.talk(t, turnOf(t) === 1, ph + 1));
  }
  return { actors, props };
}

// ---------------------------------------------------------------- drawing the figures
export function createCrowd(THREE, scene, { modest = false } = {}) {
  // Few segments: at the campus's distances a head of 8 x 6 faces reads as round
  const seg = modest ? 6 : 8;
  const G = {
    sphere: new THREE.SphereGeometry(1, seg, modest ? 4 : 6),
    cap: new THREE.SphereGeometry(1, seg, modest ? 3 : 4, 0, Math.PI * 2, 0, Math.PI * 0.55),
    limb: new THREE.CylinderGeometry(1, 0.82, 1, modest ? 5 : 7).translate(0, -0.5, 0),
    torso: new THREE.CylinderGeometry(1, 0.78, 1, modest ? 7 : 9).translate(0, 0.5, 0),
    skirt: new THREE.CylinderGeometry(0.72, 1, 1, modest ? 7 : 9).translate(0, -0.5, 0),
    box: new THREE.BoxGeometry(1, 1, 1),
    blob: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  };
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const g2 = cv.getContext("2d");
  const grad = g2.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(12,15,22,0.36)");
  grad.addColorStop(1, "rgba(12,15,22,0)");
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 64, 64);
  const blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false });

  const figures = [], parts = { sphere: [], cap: [], limb: [], torso: [], skirt: [], box: [], blob: [] };
  // The site's Three.js bundle (_build/three/entry.js) does not export Matrix4: take the class from an
  // Object3D's matrix rather than growing the bundle
  const Matrix4 = new THREE.Object3D().matrix.constructor;
  const M = () => new Matrix4();
  // A part's place on its joint: moved, tilted about x, then scaled
  const at = (x, y, z, sx, sy, sz, rx = 0) => M().makeTranslation(x, y, z).multiply(M().makeRotationX(rx)).multiply(M().makeScale(sx, sy, sz));
  const joint = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const col = (hex) => new THREE.Color(hex);

  function figure(person) {
    const A = AGES[person.age] || AGES.adult, k = A.scale, B = BODY;
    const thigh = B.thigh * A.legs * k, shin = B.shin * A.legs * k, foot = B.foot * k;
    const torsoH = B.torso * k, hr = B.head * k * A.head, sw = B.shoulder * k, hw = B.hip * k;
    const armR = B.armR * k * (person.age === "child" ? 1.15 : 1), legR = B.legR * k * (person.age === "child" ? 1.1 : 1);
    const skin = col(person.skin), hair = col(person.hair), top = col(person.shirt);
    const bottom = col(person.bottom || "#3A465B"), shoe = col(person.age === "child" ? "#F6F7F9" : "#1E1F24");
    const sleeveLong = person.top !== "tee", wearsSkirt = person.legs === "skirt", shorts = person.legs === "shorts";

    const root = new THREE.Object3D();
    const hips = joint(root, 0, thigh + shin + foot, 0);
    const torso = joint(hips, 0, 0.01 * k, 0);
    const head = joint(torso, 0, torsoH + B.neck * k, 0);
    const sh = [joint(torso, sw, torsoH - 0.025 * k, 0), joint(torso, -sw, torsoH - 0.025 * k, 0)];
    const el = sh.map((s) => joint(s, 0, -B.arm * k, 0));
    const hand = el.map((e) => joint(e, 0, -B.fore * k, 0));
    const th = [joint(hips, hw, 0, 0), joint(hips, -hw, 0, 0)];
    const kn = th.map((t) => joint(t, 0, -thigh, 0));
    const ft = kn.map((n) => joint(n, 0, -shin, 0));
    const f = { person, root, hips, torso, head, sh, el, hand, th, kn, ft, legs: thigh + shin + foot, lean0: A.lean || 0, x: 0, y: 0, z: 0, ry: 0, ground: 0, visible: true, pose: rest() };
    const part = (kind, node, matrix, color) => { parts[kind].push({ f, node, matrix, color }); };

    // head, hair, glasses
    part("sphere", head, at(0, hr * 0.95, 0.004, hr * 0.94, hr * 1.04, hr), skin);
    const style = person.style;
    if (style === "hijab") {
      part("cap", head, at(0, hr * 0.92, -0.004, hr * 1.14, hr * 1.18, hr * 1.12, 0.1), hair);
      part("limb", head, at(0, hr * 1.05, -hr * 0.28, hr * 1.06, hr * 1.55, hr * 0.92), hair);
    } else {
      const puff = style === "curly" ? 1.16 : 1.06;
      part("cap", head, at(0, hr * 0.98, -hr * 0.06, hr * puff, hr * (style === "curly" ? 1.08 : 0.98), hr * puff, -0.22), hair);
      if (style === "bun") part("sphere", head, at(0, hr * 1.75, -hr * 0.62, hr * 0.42, hr * 0.42, hr * 0.42), hair);
      if (style === "long") part("limb", head, at(0, hr * 1.2, -hr * 0.42, hr * 0.92, hr * 1.9, hr * 0.42), hair);
    }
    if (person.glasses) part("box", head, at(0, hr * 1.02, hr * 0.92, hr * 1.25, hr * 0.2, hr * 0.12), col("#1E1F24"));
    // neck, torso, shoulders, jacket front, backpack
    part("limb", head, at(0, 0.004, 0, 0.022 * k, B.neck * k + 0.012, 0.022 * k), style === "hijab" ? hair : skin);
    part("torso", torso, at(0, 0, 0, sw * 1.02, torsoH, sw * 0.62), top);
    for (const s of sh) part("sphere", s, at(0, 0, 0, armR * 1.45, armR * 1.35, armR * 1.45), top);
    if (person.top === "jacket") part("box", torso, at(0, torsoH * 0.66, sw * 0.6, sw * 0.38, torsoH * 0.62, 0.008), col("#F6F7F9"));
    if (person.top === "hoodie") part("sphere", torso, at(0, torsoH * 0.98, -sw * 0.42, sw * 0.62, sw * 0.32, sw * 0.42), top);
    if (person.bag) part("box", torso, at(0, torsoH * 0.55, -sw * 0.78, sw * 1.05, torsoH * 0.62, sw * 0.5), col("#3A465B"));
    // arms and hands
    for (let i = 0; i < 2; i++) {
      part("limb", sh[i], at(0, 0, 0, armR, B.arm * k, armR), top);
      part("limb", el[i], at(0, 0, 0, armR * 0.9, B.fore * k, armR * 0.9), sleeveLong ? top : skin);
      part("sphere", hand[i], at(0, -0.012 * k, 0, armR * 1.15, armR * 1.3, armR * 1.15), skin);
    }
    // hips, legs, shoes, skirt
    part("sphere", hips, at(0, 0.006 * k, 0, sw * 0.82, 0.04 * k, sw * 0.56), bottom);
    if (wearsSkirt) part("skirt", hips, at(0, 0.012 * k, 0, sw * 0.86, thigh * (person.age === "adult" || person.age === "senior" ? 1.55 : 1.05), sw * 0.62), bottom);
    for (let i = 0; i < 2; i++) {
      part("limb", th[i], at(0, 0, 0, legR, thigh, legR), bottom);
      part("limb", kn[i], at(0, 0, 0, legR * 0.86, shin, legR * 0.86), shorts || (wearsSkirt && person.age !== "adult" && person.age !== "senior") ? skin : bottom);
      part("sphere", ft[i], at(0, -foot * 0.2, 0.022 * k, legR * 1.05, foot * 1.1, legR * 1.9), shoe);
    }
    // props, shown only in the poses that use them
    f.props = {
      book: [{ node: torso, m: at(0, torsoH * 0.5, sw * 1.75, sw * 1.4, 0.012, sw * 1.05, -0.95), c: col("#3D5A87") }],
      carry: [{ node: torso, m: at(sw * 0.35, torsoH * 0.42, sw * 1.05, sw * 1.1, sw * 1.35, 0.03), c: col("#142846") }],
      laptop: [{ node: hips, m: at(0, 0.035 * k, thigh * 0.6, sw * 1.9, 0.01, sw * 1.35), c: col("#5A6A84") },
        { node: hips, m: at(0, 0.035 * k + sw * 0.6, thigh * 0.6 + sw * 0.7, sw * 1.9, sw * 1.3, 0.008, 0.28), c: col("#142846") }],
      tablet: [{ node: hand[0], m: at(-armR * 1.6, -0.02 * k, 0.03 * k, sw * 1.2, 0.008, sw * 0.85, 0.2), c: col("#142846") }],
    };
    for (const [name, list] of Object.entries(f.props)) for (const p of list) parts.box.push({ f, node: p.node, matrix: p.m, color: p.c, prop: name });
    parts.blob.push({ f, blob: true, s: 0.34 * k + 0.08, color: col("#ffffff") });
    figures.push(f);
    return f;
  }

  const meshes = {};
  function finish() {
    for (const [kind, list] of Object.entries(parts)) {
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(G[kind], kind === "blob" ? blobMat : skinMat, list.length);
      im.instanceMatrix.setUsage(35048); // THREE.DynamicDrawUsage (not in the bundle): updated often
      list.forEach((p, i) => im.setColorAt(i, p.color));
      im.frustumCulled = false; // the people move: the bounds computed once would be wrong
      im.receiveShadow = kind !== "blob";
      if (kind === "blob") im.renderOrder = 1;
      scene.add(im);
      meshes[kind] = { im, list };
    }
    flush();
  }

  const tmp = M(), zero = M().makeScale(0, 0, 0);
  function pose(f) {
    const p = f.pose;
    f.root.position.set(f.x, f.y, f.z);
    f.root.rotation.set(0, f.ry, 0);
    f.th[0].rotation.set(p.hipL, 0, 0); f.th[1].rotation.set(p.hipR, 0, 0);
    f.kn[0].rotation.set(p.knL, 0, 0); f.kn[1].rotation.set(p.knR, 0, 0);
    f.ft[0].rotation.set(-p.hipL - p.knL, 0, 0); f.ft[1].rotation.set(-p.hipR - p.knR, 0, 0);
    f.sh[0].rotation.set(p.shL, 0, 0.07 + p.abL); f.sh[1].rotation.set(p.shR, 0, -0.07 - p.abR);
    f.el[0].rotation.set(p.elL, 0, 0); f.el[1].rotation.set(p.elR, 0, 0);
    f.torso.rotation.set(f.lean0 + p.lean, 0, 0);
    f.head.rotation.set(p.nod - f.lean0 * 0.5, p.turn, 0);
    // Sitting: the hips on the seat. Standing: the feet on the ground, whatever the legs do.
    const thigh = -f.kn[0].position.y, shin = -f.ft[0].position.y;
    if (p.seat != null) f.hips.position.y = p.seat - f.y + 0.012;
    else {
      const reach = (h, n) => thigh * Math.cos(h) + shin * Math.cos(h + n);
      f.hips.position.y = Math.max(reach(p.hipL, p.knL), reach(p.hipR, p.knR)) + (f.legs - thigh - shin);
    }
    f.root.updateMatrixWorld(true);
  }
  function flush() {
    for (const f of figures) if (f.visible) pose(f);
    for (const { im, list } of Object.values(meshes)) {
      list.forEach((p, i) => {
        if (!p.f.visible || (p.prop && p.f.pose.prop !== p.prop)) return im.setMatrixAt(i, zero);
        if (p.blob) { tmp.makeTranslation(p.f.x, p.f.ground + 0.012, p.f.z).multiply(M().makeScale(p.s, 1, p.s)); return im.setMatrixAt(i, tmp); }
        im.setMatrixAt(i, tmp.multiplyMatrices(p.node.matrixWorld, p.matrix));
      });
      im.instanceMatrix.needsUpdate = true;
    }
  }
  return { figure, finish, flush, figures, meshes, geometries: G };
}

// Static props for the scenes (seats, a standing table, a laptop on it): built once, with the campus
export function buildProps(THREE, scene, props, kit) {
  for (const p of props) {
    const c = Math.cos(p.ry || 0), s = Math.sin(p.ry || 0);
    if (p.kind === "seat") {
      kit.wood.add(p.x, p.h - 0.02, p.z, p.w, 0.04, p.d, p.ry || 0);
      kit.slate.add(p.x, (p.h - 0.04) / 2, p.z, p.w * 0.6, p.h - 0.04, p.d * 0.6, p.ry || 0);
    }
    if (p.kind === "table") {
      kit.wood.add(p.x, p.h - 0.015, p.z, p.w, 0.03, p.d, p.ry || 0);
      kit.slate.add(p.x, (p.h - 0.03) / 2, p.z, 0.05, p.h - 0.03, 0.05);
      kit.slate.add(p.x, 0.01, p.z, p.w * 0.6, 0.02, p.d * 0.6, p.ry || 0);
    }
    if (p.kind === "laptop") {
      kit.slate.add(p.x, p.y + 0.006, p.z, 0.15, 0.012, 0.1, p.ry || 0);
      // the screen at the far side (ry 0: toward -z), facing the person who stands at +z
      const bx = p.x - s * 0.05, bz = p.z - c * 0.05;
      kit.navy.add(bx, p.y + 0.055, bz, 0.15, 0.1, 0.008, p.ry || 0, -0.22);
    }
  }
}
