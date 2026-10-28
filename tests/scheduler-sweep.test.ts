import { it, expect } from "vitest";
import { newData } from "../src/defaults";
import { inventory, scopeKey, scoped } from "../src/core/inventory";
import {
  pickSweep,
  finishSweep,
  pickBalanced,
  neighborRound,
} from "../src/core/scheduler";
import { present, record } from "../src/core/coverage";
import { newQuestion } from "../src/core/question-state";
import { grade } from "../src/core/grading";
import { answer } from "../src/core/geometry";
it("sweeps every valid selected item across persisted sessions without starvation", () => {
  let d = newData();
  const scope = {
    skills: ["neighbor"] as const,
    orientation: "white" as const,
    visibility: "hidden" as const,
    anchor: "all",
    order: "both" as const,
  };
  const s = { ...scope, skills: [...scope.skills] };
  const items = scoped(s),
    recent: string[] = [];
  let n = 0;
  while (
    !d.sweeps[scopeKey(s)] ||
    d.sweeps[scopeKey(s)].completed.length < items.length
  ) {
    const i = pickSweep(d, items, s, recent, n++)!;
    expect(items).toContain(i);
    present(d, i);
    const q = newQuestion(i, 3);
    q.entry = answer(i);
    record(d, grade(q, "s", "submit")!);
    finishSweep(d, s, i.id);
    recent.push(i.id);
    if (n === 50) d = JSON.parse(JSON.stringify(d));
    expect(n).toBeLessThan(600);
  }
  expect(d.sweeps[scopeKey(s)].completed).toHaveLength(420);
  expect(new Set(d.sweeps[scopeKey(s)].completed).size).toBe(420);
});
it("balanced selection prioritizes untested and inserts questions before repeats", () => {
  const d = newData(),
    items = inventory.filter(
      (i) =>
        i.skill === "neighbor" &&
        i.orientation === "white" &&
        i.visibility === "hidden",
    );
  const recent: string[] = [];
  for (
    let n = 0;
    n < 1500 && Object.keys(d.progress).length < items.length;
    n++
  ) {
    const i = pickBalanced(d, items, recent, n)!;
    expect(recent.slice(-3)).not.toContain(i.id);
    present(d, i);
    const q = newQuestion(i, 3);
    q.entry = answer(i);
    record(d, grade(q, "s", "submit")!);
    recent.push(i.id);
  }
  expect(Object.keys(d.progress)).toHaveLength(items.length);
  expect(neighborRound(items, "a1")).toHaveLength(3);
  expect(neighborRound(items, "e4")).toHaveLength(8);
});
