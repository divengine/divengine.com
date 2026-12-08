// Checks the campus's people and academic life (task 597, assets/js/campus-people.js) without a browser:
// every actor stays out of the buildings and clear of lamps, benches and trees (except the bench they sit
// on), poses are finite at every moment, a seed always gives the same casting and the same frames, the
// modest version has fewer people, and it reports what the people cost (draw calls, triangles, instances).
//   node _build/campus-life-check.mjs
import fs from "fs";
const repo = new URL("..", import.meta.url).pathname;
const data = JSON.parse(fs.readFileSync(repo + "_build/campus.json", "utf8"));
data.spaces = data.spaces.map((s) => ({ ...s, name: { en: s.name.en } }));
const { planLife, POSES, legLength } = await import(repo + "assets/js/campus-people.js");
let fails = 0;
const ok = (cond, what) => { if (!cond) { fails++; console.log("FAIL", what); } };

// ---------------------------------------------------------------- the plan, without Three.js
const plan = planLife(data, 42);
const modest = planLife(data, 42, { modest: true });
ok(plan.actors.length >= 14 && plan.actors.length <= 18, `a limited number of people (${plan.actors.length})`);
ok(modest.actors.length < plan.actors.length, `fewer people on modest devices (${modest.actors.length})`);
const scenes = [...new Set(plan.actors.map((a) => a.scene))];
ok(scenes.length >= 9, `scenes of academic life: ${scenes.join(", ")}`);
const ages = new Set(plan.actors.map((a) => a.person.age));
ok(["child", "teen", "adult", "senior"].every((a) => ages.has(a)), "children, young people, adults and seniors all appear");
const sig = (p, ts) => JSON.stringify(p.actors.map((a) => [a.person.id, a.person.shirt, ts.map((t) => { const s = a.at(t); return [s.x.toFixed(4), s.z.toFixed(4), s.ry.toFixed(4), s.pose.shR.toFixed(4)]; })]));
ok(sig(planLife(data, 42), [0, 7.3, 61]) === sig(plan, [0, 7.3, 61]), "the same seed gives the same casting and frames");
ok(sig(planLife(data, 7), [0, 7.3, 61]) !== sig(plan, [0, 7.3, 61]), "another seed changes them");

// Buildings (open spaces excepted: the garden and the forum are meant to be walked in)
const H = 1 / 22;
const blocks = data.spaces.filter((s) => !s.kind).map((s) => ({ id: s.id, x0: s.at[0] - 0.05, z0: s.at[1] - 0.05, x1: s.at[0] + s.size[0] + 0.05, z1: s.at[1] + s.size[1] + 0.05 }));
const finite = (p) => Object.values(p).every((v) => v === null || typeof v === "string" || Number.isFinite(v));
const problems = new Set();
for (const p of [plan, modest]) for (const a of p.actors) for (let t = 0; t <= 240; t += 0.2) {
  const s = a.at(t);
  if (![s.x, s.z, s.y, s.ry].every(Number.isFinite) || !finite(s.pose)) problems.add(`${a.id} not finite at ${t}`);
  for (const b of blocks) if (s.x > b.x0 && s.x < b.x1 && s.z > b.z0 && s.z < b.z1) problems.add(`${a.id} inside ${b.id}`);
  if (s.x < -0.7 || s.x > data.grid + 0.7 || s.z < -0.7 || s.z > data.grid + 0.7) problems.add(`${a.id} off the campus`);
}
for (const pr of problems) ok(false, pr);
// Poses: the knees of a seated or crouching figure never bend the wrong way, and walking alternates legs
const w = POSES.walk(1);
ok(w.hipL === -POSES.walk(1 + Math.PI).hipL.valueOf() || Math.abs(w.hipL + POSES.walk(1 + Math.PI).hipL) < 1e-9, "walking alternates the legs");
ok([POSES.sit(0.22), POSES.plant(3), POSES.read(2, 0.22)].every((p) => p.knL >= 0 && p.knR >= 0), "knees bend backwards only");
ok(legLength("child") < legLength("teen") && legLength("teen") < legLength("adult"), "children, young people and adults differ in proportions");

// ---------------------------------------------------------------- the scene, with Three.js and a stub canvas
const ctx = new Proxy({}, { get: (o, k) => (k === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const T = await import(repo + "assets/vendor/three/three-campus.min.js");
const { buildCampus } = await import(repo + "assets/js/campus-scene.js");
for (const mod of [false, true]) {
  const world = buildCampus(T, data, { modest: mod, seed: 42 });
  const actors = world.life.actors;
  // Clear of lamps, benches and trees; a reader may sit on a plaza bench
  for (const a of actors) {
    const s = a.at(0), moving = a.at(5).x !== s.x || a.at(11).x !== s.x;
    const samples = moving ? Array.from({ length: 400 }, (_, i) => a.at(i * 0.6)) : [s];
    const hits = new Set();
    for (const p of samples) for (const [x, z, r, kind] of world.obstacles) {
      if (kind === "bench" && a.scene === "bench-reader") continue;
      if (Math.hypot(p.x - x, p.z - z) < r + 0.07) hits.add(`${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
    for (const h of hits) ok(false, `${a.id} (${mod ? "modest" : "full"}) runs into something at ${h}`);
  }
  // Instanced meshes: every matrix finite after many frames, lab students included
  world.lab.A.visible = world.lab.B.visible = true;
  for (let t = 0; t < 90; t += 0.7) { world.life.update(t); world.flush(); }
  let draws = 0, tris = 0, inst = 0, bad = 0;
  for (const { im } of Object.values(world.crowd.meshes)) {
    draws++;
    inst += im.count;
    const idx = im.geometry.index ? im.geometry.index.count : im.geometry.attributes.position.count;
    tris += (idx / 3) * im.count;
    if (!im.instanceMatrix.array.every(Number.isFinite)) bad++;
  }
  ok(!bad, "every instance matrix is finite");
  ok(draws <= 7, `the people take at most seven draw calls (${draws})`);
  console.log(`${mod ? "modest" : "full"}: ${actors.length + 2} people (2 in the lab), ${draws} draw calls, ${inst} instances, ${Math.round(tris)} triangles at most`);
}
console.log(fails ? `${fails} problem(s)` : "campus life: all checks pass");
process.exit(fails ? 1 : 0);
