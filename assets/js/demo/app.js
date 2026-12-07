// Demo v0.1 of Divengine Virtual Institute's campus (task 600): the first walk through the institute that
// a visitor can do on their own. Enter as an example learner, choose a place on the campus, go into the
// Science Lab, solve a programming-logic activity, read the feedback, see the attempt in the journal, and
// go back to the campus. Everything is HTML (panel, list of places, controls, dialogs); the 3D campus
// (view3d.js) or, without WebGL, a 2D view (view2d.js) shows where you are.
//
// Layers, each replaceable on its own:
//   catalog   _build/demo.json and _build/campus.json, inlined in the page by _build/build.py
//   adapter   adapter.js: simulated data in this tab's memory (the contract a real service would follow)
//   rules     rules.js: how an answer is checked; session.js: where the visitor is and what they did
//   views     view3d.js / view2d.js, same interface; app.js (this file) wires them to the HTML
// One renderer at most, drawing only when something changes; it is freed when the page is left.
// Nothing is stored or sent: closing or reloading the tab starts again.
import { createMockAdapter } from "./adapter.js";
import { createSession } from "./session.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const raw = JSON.parse($("demo-data").textContent);
const adapter = createMockAdapter(raw);
const catalog = await adapter.load();
const session = createSession(adapter, catalog);
const space = (id) => catalog.spaces.find((s) => s.id === id);
const activity = (id) => catalog.activities[id];
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const stage = $("demo-stage"), panel = $("demo-panel"), places = $("demo-places"), cameraBar = $("demo-camera");
const journalDlg = $("demo-journal"), helpDlg = $("demo-help");

// ---------------------------------------------------------------- the learner, the tools, the places
const p = catalog.profile;
$("demo-learner").innerHTML = `<span class="demo-avatar" aria-hidden="true">${esc(p.name[0])}</span>
  <span class="demo-who"><strong>${esc(p.name)}, ${p.age}</strong><small>${esc(p.note)}</small></span>
  <span class="demo-goal"><small>Current goal</small>${esc(p.goal)}</span>`;
["demo-journal-open", "demo-help-open", "demo-reset"].forEach((id) => ($(id).hidden = false));
places.innerHTML = `<h2 class="demo-places-title">Places on the campus</h2><ul>${catalog.spaces.map((s) => `
  <li><button type="button" data-space="${s.id}" aria-pressed="false"><span>${esc(s.name)}</span><small>${s.status === "available" ? "Activity in this demo" : "Preview"}</small></button></li>`).join("")}</ul>`;
places.hidden = false;

// ---------------------------------------------------------------- the view: 3D if the browser can, else 2D
function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) {
    return false;
  }
}
let view = null;
stage.innerHTML = '<p class="demo-loading">Loading the campus...</p>';
if (webgl()) {
  try {
    const { createView3D } = await import("./view3d.js");
    stage.innerHTML = "";
    view = await createView3D(stage, raw, { reduced, onPick: (id) => choosePlace(id) });
    console.info("[demo] 3D view");
  } catch (e) {
    console.error("[demo] the 3D view could not start; using the 2D view.", e);
    view = null;
  }
} else console.info("[demo] WebGL is not available; using the 2D view.");
if (!view) {
  const { createView2D } = await import("./view2d.js");
  stage.innerHTML = "";
  view = createView2D(stage, raw);
}
window.addEventListener("pagehide", () => view && view.dispose());

// ---------------------------------------------------------------- the panel, one view at a time
const attemptsOf = (id) => session.state.journal.filter((e) => e.activityId === id);
function statusLine(id) {
  const a = attemptsOf(id);
  if (!a.length) return "Not tried yet.";
  const ok = a.find((e) => e.solved);
  return ok ? `Solved in attempt ${ok.n}. You can try it again.` : `Tried ${a.length} time${a.length > 1 ? "s" : ""}, not solved yet.`;
}

function renderPanel() {
  const st = session.state;
  let h = "";
  if (st.view === "welcome") {
    h = `<p class="demo-kicker">Welcome</p>
      <h2 tabindex="-1">A first walk through the campus</h2>
      <p>This is a concept of how learning at Divengine Virtual Institute could look. The institute is in development and not open yet: nothing here is a real course, account or record.</p>
      <p>You visit as <strong>${esc(p.name)}</strong>, an example learner whose goal is to learn the logic behind programs.</p>
      <ul class="demo-steps"><li>Explore the eight places of the campus.</li><li>Go into the <strong>Science Lab</strong>, the one place with an activity in this demo.</li><li>Solve it, read the feedback, and find your attempt in the journal.</li></ul>
      <div class="demo-actions"><button type="button" class="demo-primary" data-action="enter">Enter the campus</button></div>`;
  } else if (st.view === "campus" && !st.space) {
    h = `<p class="demo-kicker">The campus</p>
      <h2 tabindex="-1">Choose a place</h2>
      <p>Select a building on the map${view.hasCamera ? " (drag to look around)" : ""}, or in the list of places. Each one is a part of the institute.</p>
      <p>Only the <strong>Science Lab</strong> has an activity in this demo; the others show what they will be for.</p>
      <div class="demo-actions"><button type="button" class="demo-primary" data-action="go-lab">Go to the Science Lab</button></div>`;
  } else if (st.view === "campus") {
    const s = space(st.space);
    const open = s.status === "available";
    h = `<p class="demo-kicker">${open ? "Available in this demo" : "Preview: not available in this demo"}</p>
      <h2 tabindex="-1">${esc(s.name)}</h2>
      <p>${esc(s.purpose)}</p>
      ${open ? `<p>Inside: <strong>${esc(activity(s.activities[0]).title)}</strong>, an activity on programming logic.</p>` : `<p class="demo-muted">There is nothing to do here yet: this place will open as the institute grows.</p>`}
      <div class="demo-actions">
        ${open ? `<button type="button" class="demo-primary" data-action="enter-space">Enter the ${esc(s.name)}</button>` : ""}
        <button type="button" data-action="overview">Back to the whole campus</button>
      </div>
      <p class="demo-more">Part of <a href="${esc(s.href)}">${esc(s.pageName)}</a> (opens the institute's page).</p>`;
  } else if (st.view === "lab") {
    const s = space("lab");
    const a = activity(s.activities[0]);
    h = `<p class="demo-kicker">Inside the ${esc(s.name)}</p>
      <h2 tabindex="-1">${esc(s.name)}</h2>
      <p>Two students are at the bench with a battery, a switch and a lamp. The lamp is controlled by a small program, and it does not work yet.</p>
      <div class="demo-card"><p class="demo-kicker">Activity</p><h3>${esc(a.title)}</h3><p>${esc(a.skill)}.</p><p class="demo-muted">${statusLine(s.activities[0])}</p>
        <button type="button" class="demo-primary" data-action="open-activity" data-id="${s.activities[0]}">Open the activity</button></div>
      <div class="demo-actions"><button type="button" data-action="back-campus">Back to the campus</button></div>`;
  } else if (st.view === "activity") {
    const a = activity(st.activityId);
    h = `<p class="demo-kicker">Science Lab: activity</p>
      <h2 tabindex="-1">${esc(a.title)}</h2>
      <p class="demo-skill">Skill in development: ${esc(a.skill)}</p>
      <p>${esc(a.statement)}</p>
      <p class="demo-program"><code>lamp = dark <span class="demo-op">?</span> presence</code></p>
      <fieldset class="demo-ops"><legend>1. Choose the operator</legend>
        ${Object.entries(a.operators).map(([op, what]) => `<label><input type="radio" name="op" value="${op}"${st.operator === op ? " checked" : ""}> <strong>${op}</strong> <small>${esc(what)}</small></label>`).join("")}
      </fieldset>
      <fieldset class="demo-try"><legend>2. Try it</legend>
        ${a.inputs.map((i) => `<button type="button" class="demo-toggle" data-input="${i.id}" aria-pressed="${st.inputs[i.id]}">${esc(i.label)}: <strong></strong></button>`).join("")}
        <p class="demo-lamp" role="status"><span class="demo-bulb" aria-hidden="true"></span><span class="demo-lamp-text"></span></p>
      </fieldset>
      <div class="demo-actions"><button type="button" class="demo-primary" data-action="check">3. Check the four test cases</button></div>
      <div class="demo-result" id="demo-result" aria-live="polite"></div>
      <div class="demo-actions"><button type="button" data-action="back-lab">Back to the lab</button></div>`;
  }
  panel.innerHTML = h;
  if (st.view === "activity") updateActivity();
  if (st.view === "activity" && st.result) updateResult();
}

function updateActivity() {
  const st = session.state, a = activity(st.activityId);
  panel.querySelector(".demo-op").textContent = st.operator || "?";
  a.inputs.forEach((i) => {
    const b = panel.querySelector(`[data-input="${i.id}"]`);
    b.setAttribute("aria-pressed", String(st.inputs[i.id]));
    b.querySelector("strong").textContent = st.inputs[i.id] ? "yes" : "no";
  });
  const out = session.output();
  const lamp = panel.querySelector(".demo-lamp");
  lamp.classList.toggle("is-on", out === true);
  lamp.querySelector(".demo-lamp-text").textContent = out === null ? "Choose an operator to run the program." : `The program says: lamp ${out ? "on" : "off"}.`;
}

function updateResult(message) {
  const box = $("demo-result");
  if (!box) return;
  const st = session.state, r = st.result;
  if (message) { box.innerHTML = `<p class="demo-feedback">${esc(message)}</p>`; return; }
  if (!r) { box.innerHTML = ""; return; }
  const yn = (v) => (v ? "yes" : "no"), onoff = (v) => (v ? "on" : "off");
  const entry = st.journal[st.journal.length - 1];
  box.innerHTML = `<table class="demo-cases"><caption>${r.passed} of ${r.total} cases pass with ${r.operator}</caption>
      <thead><tr><th scope="col">Dark</th><th scope="col">Someone</th><th scope="col">Lamp should be</th><th scope="col">Your program</th><th scope="col">Result</th></tr></thead>
      <tbody>${r.cases.map((c) => `<tr class="${c.pass ? "pass" : "fail"}"><td>${yn(c.inputs[0])}</td><td>${yn(c.inputs[1])}</td><td>${onoff(c.expected)}</td><td>${onoff(c.got)}</td><td>${c.pass ? "Pass" : "Fail"}</td></tr>`).join("")}</tbody></table>
    <p class="demo-feedback ${r.solved ? "is-ok" : ""}">${esc(r.feedback)}</p>
    ${entry ? `<p class="demo-muted">Saved in your journal as attempt ${entry.n}.</p>` : ""}
    <div class="demo-actions">
      <button type="button" data-action="open-journal">Open the journal</button>
      ${r.solved ? '<button type="button" class="demo-primary" data-action="back-campus">Back to the campus</button>' : ""}
    </div>`;
}

// ---------------------------------------------------------------- the journal
function renderJournal() {
  const list = session.state.journal;
  $("demo-journal-count").textContent = String(list.length);
  $("demo-journal-list").innerHTML = list.length
    ? `<ol class="demo-entries">${[...list].reverse().map((e) => `<li><strong>Attempt ${e.n}</strong>: ${esc(activity(e.activityId).title)}, operator ${esc(e.operator)}, ${e.passed} of ${e.total} test cases passed${e.solved ? " (solved)" : ""}. <small>${e.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></li>`).join("")}</ol>`
    : '<p class="demo-muted">No entries yet. Solve the activity in the Science Lab and your attempts appear here.</p>';
  const solved = list.some((e) => e.solved);
  $("demo-journal-skill").innerHTML = `<strong>${esc(activity("lamp-logic").skill)}</strong>: ${solved ? "one piece of evidence so far. The skill stays in development until more work shows it." : "in development."}`;
}

// ---------------------------------------------------------------- session events drive the page
let shown = null;
function syncScene() {
  const st = session.state;
  view.setLab({ dark: st.inputs.dark, presence: st.inputs.presence, operatorChosen: !!st.operator, light: session.output() === true });
}
function syncPlaces() {
  places.querySelectorAll("[data-space]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.space === session.state.space)));
  cameraBar.hidden = !view.hasCamera || !(session.state.view === "campus" || session.state.view === "welcome");
}
session.subscribe((event, st) => {
  if (event === "reset") { shown = null; view.select(null); }
  if (st.view !== shown) {
    shown = st.view;
    view.show(st.view);
    renderPanel();
    panel.querySelector("h2")?.focus({ preventScroll: true });
  } else if (event === "select") renderPanel();
  if (event === "select" || event === "reset") view.select(st.space);
  if (event === "try") { updateActivity(); if (!st.result) updateResult(); }
  if (event === "check" || event === "journal") updateResult();
  if (event === "journal" || event === "reset") renderJournal();
  syncScene();
  syncPlaces();
});

function choosePlace(id) {
  if (session.state.view === "lab" || session.state.view === "activity") session.backToCampus();
  session.select(id);
}

panel.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const act = b.dataset.action;
  if (b.dataset.input) session.setInput(b.dataset.input, b.getAttribute("aria-pressed") !== "true");
  else if (act === "enter") session.enter();
  else if (act === "go-lab") session.select("lab");
  else if (act === "enter-space") session.enterSpace();
  else if (act === "overview") session.clearSelection();
  else if (act === "open-activity") session.openActivity(b.dataset.id);
  else if (act === "check") { if (!session.state.operator) updateResult("Choose an operator first: AND, OR or XOR."); else session.check(); }
  else if (act === "open-journal") journalDlg.showModal();
  else if (act === "back-lab") session.backToLab();
  else if (act === "back-campus") session.backToCampus();
});
panel.addEventListener("change", (e) => { if (e.target.name === "op") session.setOperator(e.target.value); });
places.addEventListener("click", (e) => { const b = e.target.closest("[data-space]"); if (b) choosePlace(b.dataset.space); });
cameraBar.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  ({ left: () => view.rotate(-30), right: () => view.rotate(30), in: () => view.zoom(0.8), out: () => view.zoom(1.25), overview: () => session.clearSelection() })[b.dataset.cam]?.();
});
$("demo-journal-open").addEventListener("click", () => journalDlg.showModal());
$("demo-help-open").addEventListener("click", () => helpDlg.showModal());
$("demo-reset").addEventListener("click", () => session.reset());
journalDlg.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  journalDlg.close();
  if (b.dataset.action === "back-campus") session.backToCampus();
});
helpDlg.addEventListener("click", (e) => { if (e.target.closest("button")) helpDlg.close(); });

renderJournal();
renderPanel();
shown = "welcome";
view.show("welcome");
syncPlaces();
