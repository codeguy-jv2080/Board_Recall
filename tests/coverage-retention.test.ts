import { it, expect } from "vitest";
import { newData } from "../src/defaults";
import { newQuestion, retry, reveal } from "../src/core/question-state";
import { makeItem, inventory } from "../src/core/inventory";
import { grade } from "../src/core/grading";
import { record, present, totals } from "../src/core/coverage";
import { retained } from "../src/core/retention";
const item = makeItem("e4", "neighbor", "NE", null, "white", "hidden");
it("keeps encountered, tested and retained separate with no cross-skill credit", () => {
  const d = newData();
  present(d, item);
  expect(totals(d, [item])).toMatchObject({
    encountered: 1,
    tested: 0,
    retained: 0,
  });
  const q = newQuestion(item, 3);
  q.entry = ["a1"];
  const a = grade(q, "s", "submit")!;
  record(d, a);
  record(d, a);
  expect(d.attempts).toHaveLength(1);
  expect(totals(d, [item])).toMatchObject({ tested: 1, retained: 0 });
  expect(Object.keys(d.progress)).toEqual([item.id]);
  expect(
    totals(
      d,
      inventory.filter(
        (i) =>
          i.skill === "color" ||
          i.orientation === "black" ||
          i.visibility === "visible",
      ),
    ).tested,
  ).toBe(0);
  retry(q, 3);
  q.entry = ["f5"];
  record(d, grade(q, "s", "submit")!);
  expect(d.progress[item.id].firstIncorrect).toBe(1);
  expect(d.progress[item.id].successDays).toEqual([]);
});
it("requires separate days plus a seven-day span and resets on later failure", () => {
  const d = newData();
  for (const date of [
    "2026-01-01T12:00:00",
    "2026-01-01T14:00:00",
    "2026-01-02T12:00:00",
    "2026-01-08T12:00:00",
  ]) {
    const q = newQuestion(item, 3);
    q.entry = ["f5"];
    record(d, grade(q, "s", "submit", new Date(date))!);
  }
  expect(d.progress[item.id].successDays).toHaveLength(3);
  expect(retained(d.progress[item.id])).toBe(true);
  const failure = newQuestion(item, 3);
  failure.entry = ["a1"];
  record(d, grade(failure, "s", "submit", new Date("2026-01-09T12:00:00"))!);
  expect(retained(d.progress[item.id])).toBe(false);
  expect(d.progress[item.id].nextReview).toBeTruthy();
});
it("assisted success and immediate retry never count as unaided retention", () => {
  const d = newData();
  const q = newQuestion(item, 3);
  reveal(q);
  q.entry = ["f5"];
  record(d, grade(q, "s", "submit")!);
  expect(d.progress[item.id].assisted).toBe(1);
  expect(d.progress[item.id].successDays).toEqual([]);
  expect(d.progress[item.id].lastUnassistedCorrect).toBeNull();
});
