import { it, expect } from "vitest";
import { newQuestion, pause, resume } from "../src/core/question-state";
import { advance } from "../src/core/timers";
import { grade } from "../src/core/grading";
import { makeItem } from "../src/core/inventory";
it("excludes preview, feedback and pauses; restarts interrupted preview", () => {
  const q = newQuestion(
    makeItem("a1", "name", null, null, "white", "preview"),
    3,
  );
  expect(advance(q, 2000)).toBe(0);
  pause(q);
  advance(q, 50000);
  resume(q, 3);
  expect(q.previewLeft).toBe(3000);
  advance(q, 3000);
  expect(q.responseMs).toBe(0);
  expect(advance(q, 1000)).toBe(1000);
  pause(q);
  advance(q, 40000);
  resume(q, 3);
  advance(q, 500);
  q.entry = ["a1"];
  expect(grade(q, "s", "submit")).toMatchObject({
    responseMs: 1500,
    interrupted: true,
    timingValid: false,
  });
  expect(advance(q, 50000)).toBe(0);
});
it("untimed preview hides the board on schedule without measuring answer duration", () => {
  const q = newQuestion(
    makeItem("a1", "name", null, null, "white", "preview"),
    3,
    false,
  );
  advance(q, 3000);
  expect(q.phase).toBe("answer");
  expect(advance(q, 20000)).toBe(0);
  q.entry = ["a1"];
  expect(grade(q, "s", "submit")).toMatchObject({
    result: "correct",
    timed: false,
    responseMs: 0,
    timingValid: false,
  });
});
