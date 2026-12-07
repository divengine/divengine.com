// Checks the demo's logic without a browser: the catalog, the rules and the whole flow of a visit through
// the session and the simulated adapter (welcome, campus, lab, activity, wrong and right answers, journal,
// back to the campus, reset), and the limits of the strategic camera.   node _build/demo-check.mjs
import fs from "fs";
const repo = new URL("..", import.meta.url).pathname;
const { check, evaluate } = await import(repo + "assets/js/demo/rules.js");
const { createMockAdapter } = await import(repo + "assets/js/demo/adapter.js");
const { createSession } = await import(repo + "assets/js/demo/session.js");
const html = fs.readFileSync(repo + "demo/index.html", "utf8");
const raw = JSON.parse(html.match(/<script type="application\/json" id="demo-data">([\s\S]*?)<\/script>/)[1]);
let fails = 0;
const ok = (cond, what) => { if (!cond) { fails++; console.log("FAIL", what); } };

const adapter = createMockAdapter(raw);
const catalog = await adapter.load();
ok(catalog.spaces.length === 8, "eight spaces");
ok(catalog.spaces.filter((s) => s.status === "available").map((s) => s.id).join() === "lab", "only the lab is available");
ok(catalog.spaces.every((s) => s.purpose && s.href && s.pageName), "every space has a purpose and a page");
const act = catalog.activities["lamp-logic"];
ok(act.cases.length === 4, "four test cases");
ok(["AND", "OR", "XOR"].every((op) => check(act, op).total === 4), "every operator checked on four cases");
ok(check(act, "AND").solved && !check(act, "OR").solved && !check(act, "XOR").solved, "only AND solves it");
ok(check(act, "OR").passed === 2 && check(act, "XOR").passed === 1, "OR passes two cases, XOR one");
ok(/Try another operator/.test(check(act, "OR").feedback) && /not proof/.test(check(act, "AND").feedback), "feedback explains and does not claim mastery");
ok(JSON.stringify(check(act, "XOR")) === JSON.stringify(check(act, "XOR")), "deterministic");
ok(evaluate("XOR", true, true) === false, "XOR of two trues is false");

const s = createSession(adapter, catalog);
const events = [];
s.subscribe((e) => events.push(e));
ok(s.state.view === "welcome", "starts at the welcome");
s.enter();
s.select("library");
ok(!s.enterSpace(), "a preview space cannot be entered");
s.select("lab");
ok(s.enterSpace() && s.state.view === "lab", "the lab can be entered");
ok(s.openActivity("lamp-logic") && s.state.view === "activity", "the activity opens");
ok(s.output() === null, "no output before an operator is chosen");
s.setOperator("OR");
s.setInput("presence", false);
ok(s.output() === true, "OR lights the lamp in the dark with nobody there");
let r = await s.check();
ok(!r.solved && s.state.journal.length === 1, "a wrong answer is recorded as an attempt");
s.setOperator("AND");
r = await s.check();
ok(r.solved && s.state.journal.length === 2 && s.state.journal[1].n === 2, "the right answer is recorded as attempt 2");
s.backToCampus();
ok(s.state.view === "campus" && s.state.journal.length === 2, "back to the campus, the journal kept");
await s.reset();
ok(s.state.view === "welcome" && s.state.journal.length === 0, "reset forgets everything");
ok(["view", "select", "try", "check", "journal", "reset"].every((e) => events.includes(e)), "all events emitted");
// The strategic camera (task 603): limits and panning in the camera's own directions
const { clampRig, panRig, LIMITS } = await import(repo + "assets/js/demo/camera.js");
const g = raw.campus.grid;
const far = clampRig({ t: [99, 0.3, -99], r: 999, az: 40, el: 5 }, g);
ok(far.t[0] === g + LIMITS.margin && far.t[2] === -LIMITS.margin && far.r === LIMITS.rMax && far.el === LIMITS.elMin, "camera kept over the campus, distance and tilt bounded");
ok(clampRig({ t: [6, 0, 6], r: 0.1, az: 0, el: 90 }, g).r === LIMITS.rMin, "zoom has a nearest distance");
const fwd = panRig({ t: [6, 0, 6], r: 10, az: 0, el: 40 }, 0, 1);
ok(Math.abs(fwd.t[0] - 6) < 1e-9 && Math.abs(fwd.t[2] - 5) < 1e-9, "forward moves away from the camera");
const rgt = panRig({ t: [6, 0, 6], r: 10, az: 90, el: 40 }, 1, 0);
ok(Math.abs(rgt.t[0] - 6) < 1e-9 && Math.abs(rgt.t[2] - 5) < 1e-9, "right is to the camera's right when it has turned");
console.log(fails ? `${fails} problem(s)` : "demo logic: all checks pass");
process.exit(fails ? 1 : 0);
