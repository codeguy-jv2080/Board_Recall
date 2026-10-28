import { it, expect } from "vitest";
import { newQuestion, retry, reveal } from "../src/core/question-state";
import { grade } from "../src/core/grading";
import { makeItem } from "../src/core/inventory";
it("requires exact sequence and prevents duplicate grading, with explicit retry distinction", () => {
  const q = newQuestion(
    makeItem("e4", "diagonal", "NE", "reverse", "white", "visible"),
    3,
  );
  q.entry = ["f5", "g6", "h7"];
  expect(grade(q, "s", "submit")?.result).toBe("incorrect");
  expect(grade(q, "s", "expiry")).toBeNull();
  retry(q, 3);
  q.entry = ["h7", "g6", "f5"];
  const a = grade(q, "s", "submit")!;
  expect(a.result).toBe("correct");
  expect(a.first).toBe(false);
  expect(a.timingValid).toBe(false);
});
it("distinguishes assisted, incomplete, skipped, extra and malformed input", () => {
  const item = makeItem("e4", "neighbor", "NE", null, "white", "hidden");
  const q = newQuestion(item, 3);
  reveal(q);
  q.entry = ["f5"];
  expect(grade(q, "s", "submit")).toMatchObject({
    result: "correct",
    assisted: true,
    timingValid: false,
  });
  const empty = newQuestion(item, 3);
  expect(grade(empty, "s", "expiry")?.result).toBe("incomplete");
  const extra = newQuestion(item, 3);
  extra.entry = ["f5", "g6"];
  expect(grade(extra, "s", "submit")?.result).toBe("incorrect");
  expect(grade(newQuestion(item, 3), "s", "skip")?.result).toBe("skipped");
});
