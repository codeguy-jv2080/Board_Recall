import { it, expect } from "vitest";
import {
  newQuestion,
  boardVisible,
  reveal,
  pause,
} from "../src/core/question-state";
import { advance } from "../src/core/timers";
import { makeItem } from "../src/core/inventory";
import { practice } from "../src/ui/practice";
it("removes the entire board after preview and disables entry until then", () => {
  const q = newQuestion(
    makeItem("e4", "name", null, null, "black", "preview"),
    3,
  );
  expect(boardVisible(q)).toBe(true);
  let root = document.createElement("div");
  root.innerHTML = practice(q, "black", false);
  expect(
    (root.querySelector("#answer-text") as HTMLInputElement).disabled,
  ).toBe(true);
  expect(root.textContent).not.toContain("e4");
  expect(root.innerHTML).not.toMatch(/title="e4"|aria-label="e4"/);
  advance(q, 3000);
  expect(boardVisible(q)).toBe(false);
  root.innerHTML = practice(q, "black", false);
  expect(root.querySelector(".board")).toBeNull();
  expect(
    (root.querySelector("#answer-text") as HTMLInputElement).disabled,
  ).toBe(false);
});
it("does not reveal endpoint, answer count or path before submission", () => {
  const q = newQuestion(
    makeItem("e4", "diagonal", "NE", "outward", "white", "hidden"),
    3,
  );
  const root = document.createElement("div");
  root.innerHTML = practice(q, "white", false);
  expect(root.textContent).toContain("e4");
  expect(root.textContent).not.toMatch(/f5|g6|h7/);
  expect(root.querySelector(".square")).toBeNull();
  expect(root.querySelector(".path-number")).toBeNull();
  reveal(q);
  expect(q.assisted).toBe(true);
  expect(boardVisible(q)).toBe(true);
  pause(q);
  expect(boardVisible(q)).toBe(false);
});
it("color stays hidden before grading and cold feedback defers corrections", () => {
  const q = newQuestion(makeItem("a1", "color", null, null, null, "hidden"), 3);
  expect(boardVisible(q)).toBe(false);
  const hidden = newQuestion(
    makeItem("e4", "neighbor", "NE", null, "white", "hidden"),
    3,
  );
  hidden.phase = "feedback";
  const root = document.createElement("div");
  root.innerHTML = practice(hidden, "white", true);
  expect(root.textContent).not.toContain("f5");
  expect(root.querySelector(".board")).toBeNull();
});
