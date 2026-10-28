import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("../src/platform/native", () => ({
  load: vi.fn(),
  persist: vi.fn(async () => {}),
  validateBackup: vi.fn(),
  restoreBackup: vi.fn(),
  resetProgress: vi.fn(),
}));
vi.mock("../src/platform/lifecycle", () => ({ onBackground: vi.fn() }));
vi.mock("../src/platform/files", () => ({
  readBackup: vi.fn(),
  writeBackup: vi.fn(),
}));
import { App } from "../src/app";
import { answer, squares, xy } from "../src/core/geometry";
import { inventory, scoped, makeItem } from "../src/core/inventory";
import { grade, differences } from "../src/core/grading";
import { newQuestion, retry, reveal } from "../src/core/question-state";
import {
  chooseFile,
  chooseRank,
  chooseColor,
  editChip,
  backspace,
  clearEntry,
  completeEntry,
  parseEntry,
  applyParsedEntry,
} from "../src/core/answer-entry";
import { board } from "../src/ui/board";
import { totals } from "../src/core/coverage";
import { neighborRound, pickBalanced, pickSweep } from "../src/core/scheduler";
import { newData } from "../src/defaults";
import type { Question } from "../src/types";

const question = (anchor = "d4") =>
  newQuestion(
    makeItem(anchor, "neighbors-all", null, null, "white", "hidden"),
    3,
  );
function setPairs(q: Question, pairs: string[]) {
  q.entry = pairs.map((p) => p.split(" ")[0]);
  q.entryColors = pairs.map(
    (p) => (p.split(" ")[1] || null) as "light" | "dark" | null,
  );
}
let app: App;
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  document.body.innerHTML = '<div id="app"></div>';
  app = new App(document.getElementById("app")!);
  app.ready = true;
  Object.assign(app.data.settings, {
    skills: ["neighbors-all"],
    visibility: "visible",
    anchor: "d4",
    supporting: false,
  });
  app.render();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const click = (selector: string) =>
  app.click(app.root.querySelector<HTMLElement>(selector)!);
async function enterPair(pair: string) {
  const [square, color] = pair.split(" ");
  await click(`[data-file="${square[0]}"]`);
  await click(`[data-rank="${square[1]}"]`);
  await click(`[data-color="${color}"]`);
}

it("covers every touching square at all 64 anchors in both views and accepts different orders", () => {
  const all = inventory.filter((i) => i.skill === "neighbors-all");
  expect(all).toHaveLength(128);
  for (const item of all) {
    const [ax, ay] = xy(item.anchor);
    const expected = squares
      .filter((s) => {
        const [x, y] = xy(s);
        return Math.max(Math.abs(x - ax), Math.abs(y - ay)) === 1;
      })
      .map(
        (s) =>
          `${s} ${(s.charCodeAt(0) - 97 + Number(s[1]) - 1) % 2 ? "light" : "dark"}`,
      );
    expect(answer(item).sort()).toEqual([...expected].sort());
    for (const pairs of [
      expected,
      [...expected].reverse(),
      [...expected.slice(2), ...expected.slice(0, 2)],
    ]) {
      const q = newQuestion(item, 3);
      setPairs(q, pairs);
      const result = grade(q, "session", "submit")!;
      expect(result.result).toBe("correct");
      expect(differences(result)).toEqual([]);
    }
  }
  expect(answer(question("a1").item)).toHaveLength(3);
  expect(answer(question("a4").item)).toHaveLength(5);
  expect(answer(question("d4").item)).toHaveLength(8);
});

it.each([
  "duplicate",
  "anchor",
  "non-neighbor",
  "wrong-color",
  "extra",
  "missing",
  "missing-color",
])("rejects %s without treating order as an error", (problem) => {
  const q = question(),
    pairs = answer(q.item).reverse();
  if (problem === "duplicate") pairs[0] = pairs[1];
  if (problem === "anchor") pairs[0] = "d4 dark";
  if (problem === "non-neighbor") pairs[0] = "a1 dark";
  if (problem === "wrong-color")
    pairs[0] = pairs[0].replace(/light|dark/, (c) =>
      c === "light" ? "dark" : "light",
    );
  if (problem === "extra") pairs.push("a1 dark");
  if (problem === "missing") pairs.pop();
  if (problem === "missing-color") pairs[0] = pairs[0].split(" ")[0];
  setPairs(q, pairs);
  const result = grade(q, "session", "submit")!;
  expect(result.result).toBe(
    problem.startsWith("missing") ? "incomplete" : "incorrect",
  );
  expect(differences(result).length).toBeGreaterThan(0);
  expect(differences(result).join()).not.toContain("Position");
});

it("keeps colors attached to edited/deleted/reordered coordinates and clears them on Retry", () => {
  const q = question();
  chooseFile(q, "e");
  chooseRank(q, "5");
  chooseColor(q, "dark");
  chooseFile(q, "d");
  chooseRank(q, "5");
  chooseColor(q, "light");
  applyParsedEntry(q, parseEntry("d5 e5 f5"));
  expect(q.entryColors).toEqual(["light", "dark", null]);
  editChip(q, 1);
  chooseFile(q, "c");
  chooseRank(q, "3");
  expect(q.entry).toEqual(["d5", "c3", "f5"]);
  expect(q.entryColors).toEqual(["light", null, null]);
  chooseColor(q, "dark");
  editChip(q, 0);
  chooseColor(q, "light");
  backspace(q);
  expect(q.entry).toEqual(["c3", "f5"]);
  expect(q.entryColors).toEqual(["dark", null]);
  grade(q, "s", "submit");
  retry(q, 3);
  expect(q).toMatchObject({ entry: [], entryColors: [], colorIndex: null });
  setPairs(q, ["e5 dark"]);
  clearEntry(q);
  expect(q.entryColors).toEqual([]);
});

it("keeps the full board hidden and marks corrections without imposing an answer order", () => {
  const q = question();
  expect(board(q, "white")).not.toContain('class="square');
  reveal(q);
  const div = document.createElement("div");
  div.innerHTML = board(q, "white");
  expect(div.querySelectorAll(".path")).toHaveLength(8);
  expect(
    [...div.querySelectorAll(".path-number")].every(
      (n) => n.textContent === "✓",
    ),
  ).toBe(true);
  expect(div.querySelector(".anchor.path")).toBeNull();
  expect(q.assisted).toBe(true);
});

it("requires Submit for all eight pairs when untimed and records only this drill's coverage", async () => {
  await app.begin(false);
  expect(app.root.querySelector(".direction")).toBeNull();
  expect(app.root.textContent).toContain("Any order · exclude the anchor");
  for (const pair of answer(app.q!.item).reverse()) await enterPair(pair);
  expect(app.data.attempts).toHaveLength(0);
  expect(completeEntry(app.q!)).toBe(true);
  await click('[data-action="submit"]');
  expect(app.data.attempts[0]).toMatchObject({
    result: "correct",
    timed: false,
    responseMs: 0,
  });
  expect(
    totals(
      app.data,
      inventory.filter((i) => i.skill !== "neighbors-all"),
    ).tested,
  ).toBe(0);
});

it("waits for the final color, advances a correct unordered set, and holds a duplicate for review", async () => {
  app.data.settings.challengeSeconds = 60;
  app.render();
  await app.begin(false);
  const id = app.q!.id,
    pairs = answer(app.q!.item).reverse();
  for (const pair of pairs.slice(0, -1)) await enterPair(pair);
  const [last, color] = pairs.at(-1)!.split(" ");
  await click(`[data-file="${last[0]}"]`);
  await click(`[data-rank="${last[1]}"]`);
  expect(app.data.attempts).toHaveLength(0);
  expect(completeEntry(app.q!)).toBe(false);
  await click(`[data-color="${color}"]`);
  await vi.advanceTimersByTimeAsync(300);
  expect(app.q!.id).not.toBe(id);
  expect(app.data.attempts[0].result).toBe("correct");
  const nextId = app.q!.id,
    duplicate = answer(app.q!.item);
  duplicate[0] = duplicate[1];
  for (const pair of duplicate) await enterPair(pair);
  await vi.advanceTimersByTimeAsync(300);
  expect(app.q).toMatchObject({ id: nextId, phase: "feedback" });
  expect(app.root.textContent).toContain("Duplicate square");
});

it("preserves both parts through pause and restores empty controls on Clear", async () => {
  await app.begin(false);
  await enterPair("e5 dark");
  await click('[data-action="pause"]');
  await click('[data-action="resume"]');
  expect(app.q!.entryColors).toEqual(["dark"]);
  await click('[data-action="clear"]');
  expect(app.q).toMatchObject({ entry: [], entryColors: [], colorIndex: null });
  expect(
    app.root.querySelector<HTMLButtonElement>('[data-color="dark"]')!.disabled,
  ).toBe(true);
});

it("is reachable with every schedule, visibility setting and supporting-drill setting", () => {
  for (const visibility of ["visible", "preview", "hidden"] as const) {
    const scope = { ...app.scope(), anchor: "all", visibility },
      items = scoped(scope);
    expect(items).toHaveLength(64);
    expect(items.every((i) => i.visibility === "hidden")).toBe(true);
    expect(neighborRound(items, "a1")).toHaveLength(1);
    expect(pickSweep(newData(), items, scope, [], 0)?.skill).toBe(
      "neighbors-all",
    );
    expect(pickBalanced(newData(), items, [], 0)?.skill).toBe("neighbors-all");
  }
});
