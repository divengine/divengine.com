// Evaluation rules of the demo's activities. Pure functions: no DOM, no state, no renderer.
//
// The lamp activity is a boolean program, lamp = dark <operator> presence. It is checked against fixed test
// cases (deterministic: the same answer always gets the same result), and the feedback explains the first
// case that fails. Nothing is executed: the operator is one of a closed list.

export const OPERATORS = {
  AND: (a, b) => a && b,
  OR: (a, b) => a || b,
  XOR: (a, b) => a !== b,
};

export function evaluate(operator, a, b) {
  const op = OPERATORS[operator];
  if (!op) throw new Error(`unknown operator ${operator}`);
  return op(Boolean(a), Boolean(b));
}

// The result of checking one answer: every case with what was expected and what the program did, how many
// passed, and an explanation (the first failing case, and what the chosen operator does).
export function check(activity, operator) {
  const cases = activity.cases.map(([a, b]) => {
    const expected = evaluate(activity.target, a, b);
    const got = evaluate(operator, a, b);
    return { inputs: [a, b], expected, got, pass: expected === got };
  });
  const passed = cases.filter((c) => c.pass).length;
  const failing = cases.find((c) => !c.pass);
  return {
    operator,
    cases,
    passed,
    total: cases.length,
    solved: passed === cases.length,
    feedback: failing
      ? `${activity.explain[failing.inputs.join(",")]} ${operator} is ${activity.operators[operator]}. Try another operator.`
      : activity.success,
  };
}
