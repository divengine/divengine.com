// The demo's session: where the visitor is and what they have done, in this tab's memory. It knows the
// rules and the adapter, not the views: views subscribe to it and call its actions.
//
// State
//   view        "welcome" | "campus" | "lab" | "activity"
//   space       the selected space's id, or null
//   activityId  the open activity, or null
//   operator    the chosen operator, or null; inputs: { dark, presence } to try the program
//   result      the last check (rules.check), or null
//   journal     the attempts recorded, newest last
// Actions
//   enter(), select(id), clearSelection(), enterSpace(), openActivity(id), setInput(id, value),
//   setOperator(op), check(), backToLab(), backToCampus(), reset()
// Events (subscribe(fn), fn(event, state)): "view", "select", "try", "check", "journal", "reset"
import { check as checkAnswer, evaluate } from "./rules.js";

export function createSession(adapter, catalog) {
  const fresh = () => ({ view: "welcome", space: null, activityId: null, operator: null, inputs: { dark: true, presence: true }, result: null, journal: [] });
  let state = fresh();
  const listeners = new Set();
  const emit = (event) => listeners.forEach((fn) => fn(event, state));
  const set = (patch, event) => { state = { ...state, ...patch }; emit(event); };
  const space = (id) => catalog.spaces.find((s) => s.id === id);

  return {
    get state() { return state; },
    catalog,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    // The program's output for the inputs being tried, or null before an operator is chosen
    output() { return state.operator ? evaluate(state.operator, state.inputs.dark, state.inputs.presence) : null; },
    enter() { set({ view: "campus" }, "view"); },
    select(id) { if (space(id)) set({ space: id, view: state.view === "welcome" ? "campus" : state.view }, "select"); },
    clearSelection() { set({ space: null }, "select"); },
    enterSpace() {
      const s = space(state.space);
      if (!s || s.status !== "available") return false;
      set({ view: "lab" }, "view");
      return true;
    },
    openActivity(id) {
      if (!catalog.activities[id] || state.view !== "lab") return false;
      set({ view: "activity", activityId: id, result: null }, "view");
      return true;
    },
    setInput(id, value) { set({ inputs: { ...state.inputs, [id]: Boolean(value) } }, "try"); },
    setOperator(op) { set({ operator: op, result: null }, "try"); },
    async check() {
      if (!state.operator || !state.activityId) return null;
      const result = checkAnswer(catalog.activities[state.activityId], state.operator);
      set({ result }, "check");
      const entry = await adapter.recordAttempt({ activityId: state.activityId, operator: result.operator, passed: result.passed, total: result.total, solved: result.solved });
      set({ journal: [...state.journal, entry] }, "journal");
      return result;
    },
    backToLab() { set({ view: "lab", activityId: null, result: null }, "view"); },
    backToCampus() { set({ view: "campus", activityId: null, result: null }, "view"); },
    async reset() {
      await adapter.reset();
      state = fresh();
      emit("reset");
    },
  };
}
