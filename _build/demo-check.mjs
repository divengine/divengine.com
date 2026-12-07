// Checks the demo's logic without a browser: the catalog, the rules and the whole flow of a visit through
// the session and the simulated adapter (welcome, campus, lab, activity, wrong and right answers, journal,
// back to the campus, reset).   node _build/demo-check.mjs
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
console.log(fails ? `${fails} problem(s)` : "demo logic: all checks pass");
process.exit(fails ? 1 : 0);
