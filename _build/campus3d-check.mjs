// Checks the 3D campus's camera (assets/js/campus3d.js) without a browser: no shot or transition puts the
// camera inside a building or under the ground, the overview and the orbit keep the whole campus in frame
// at three screen shapes, and a seed always gives the same tour.   node _build/campus3d-check.mjs
import fs from "fs";
const repo = new URL("..", import.meta.url).pathname;
const M = await import(repo + "/assets/js/campus3d.js");
const T = await import(repo + "/assets/vendor/three/three-campus.min.js");
const data = JSON.parse(fs.readFileSync(repo + "/_build/campus.json", "utf8"));
const H = 1 / 22;
const { S, LAB_OUT, INSIDE, TOUR } = M.shotsFor(data);
const boxes = data.spaces.map((s) => ({ id: s.id, x0: s.at[0] - 0.45, z0: s.at[1] - 0.45, x1: s.at[0] + s.size[0] + 0.45, z1: s.at[1] + s.size[1] + 0.45, y1: s.id === "forum" ? 1.5 : s.id === "garden" ? 1.3 : s.h * H + 1.0 }));
const bad = [];
let minY = 99;
function check(tag, g, fit) {
  const p = M.rigPosition(g, fit);
  minY = Math.min(minY, p[1]);
  if (p[1] < 0.6) bad.push(`${tag} low ${p[1].toFixed(2)}`);
  for (const b of boxes) if (p[0] > b.x0 && p[0] < b.x1 && p[2] > b.z0 && p[2] < b.z1 && p[1] < b.y1) bad.push(`${tag} inside ${b.id}`);
}
for (const asp of [1.5, 1.0, 0.75]) {
  const fit = Math.max(1, Math.pow(1.5 / asp, 0.8));
  const all = ["overview", "orbit", ...TOUR];
  for (const a of all) {
    for (let s = 0; s <= 60; s += 0.5) check(`${asp} ${a} hold`, S[a].rig(s, 8), fit);
    for (const b of all) for (let k = 0; k <= 1; k += 0.05) check(`${asp} ${a}->${b}`, M.mixRig(S[a].rig(8, 8), S[b].rig(0, 8), k), fit);
    for (let k = 0; k <= 1; k += 0.05) check(`${asp} ${a}->lab`, M.mixRig(S[a].rig(8, 8), LAB_OUT, k), fit);
  }
  for (let k = 0; k <= 1; k += 0.05) { check(`${asp} open`, M.mixRig(LAB_OUT, INSIDE, k, false), fit); check(`${asp} return`, M.mixRig(LAB_OUT, S.overview.rig(0), k), fit); }
  for (const [name, ss] of [["overview", [0, 10, 26]], ["orbit", [0, 7, 14, 21, 28, 35, 42, 49]]])
    for (const s of ss) {
      const g = S[name].rig(s, 8);
      const cam = new T.PerspectiveCamera(32, asp, 0.1, 200);
      cam.position.set(...M.rigPosition(g, fit));
      cam.lookAt(new T.Vector3(...g.t));
      cam.updateMatrixWorld();
      const out = [[0, 0, 0], [12, 0, 0], [0, 0, 12], [12, 0, 12], [1.5, 2.8, 1.5], [4, 2.2, 0]].map((p) => new T.Vector3(...p).project(cam)).filter((v) => Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98).length;
      if (out) bad.push(`${asp} ${name} s=${s} corners out ${out}`);
    }
}
const seq = (f) => [f(), f(), f()].flat().map((x) => x.shot || "lab").join(",");
const a = seq(M.tourRounds(42)), b = seq(M.tourRounds(42)), c = seq(M.tourRounds(7));
console.log("problems", bad.length, bad.slice(0, 15), "lowest camera", minY.toFixed(2));
console.log("seed 42:", a);
console.log("same seed same tour:", a === b, " other seed differs:", a !== c);
