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
import { inventory, makeItem, scoped } from "../src/core/inventory";
import { newQuestion, reveal } from "../src/core/question-state";
import { answer, xy, displayDirection } from "../src/core/geometry";
import { grade } from "../src/core/grading";
import { completeEntry } from "../src/core/answer-entry";
import { totals } from "../src/core/coverage";
import { neighborRound } from "../src/core/scheduler";
import { board } from "../src/ui/board";

const combined = () =>
  newQuestion(
    makeItem("d4", "neighbor-color", "NE", null, "white", "hidden"),
    3,
  );
let app: App;
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  document.body.innerHTML = '<div id="app"></div>';
  app = new App(document.getElementById("app")!);
  app.ready = true;
  app.data.settings.skills = ["neighbor-color"];
  app.data.settings.visibility = "hidden";
  app.data.settings.supporting = false;
  app.render();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const click = async (selector: string) =>
  app.click(app.root.querySelector<HTMLElement>(selector)!);
const enter = async (square: string) => {
  await click(`[data-file="${square[0]}"]`);
  await click(`[data-rank="${square[1]}"]`);
};

it("covers all 420 valid neighbors in both views with the target square's independently checked color", () => {
  const items = inventory.filter((i) => i.skill === "neighbor-color");
  expect(items).toHaveLength(840);
  for (const item of items) {
    expect(item.visibility).toBe("hidden");
    const [square, expectedColor] = answer(item);
    const [x, y] = xy(item.anchor),
      [sx, sy] = xy(square);
    expect(Math.max(Math.abs(sx - x), Math.abs(sy - y))).toBe(1);
    expect(expectedColor).toBe(
      (square.charCodeAt(0) - 97 + Number(square[1]) - 1) % 2 === 0
        ? "dark"
        : "light",
    );
  }
  expect(
    answer(makeItem("d4", "neighbor-color", "N", null, "black", "hidden")),
  ).toEqual(["d5", "light"]);
  expect(displayDirection("N", "black")).toBe("S");
});

it.each([
  [["e5"], "dark", "correct"],
  [["e5"], "light", "incorrect"],
  [["f6"], "dark", "incorrect"],
  [["e5"], null, "incomplete"],
  [[], "dark", "incomplete"],
  [["e5", "f6"], "dark", "incorrect"],
] as const)(
  "grades the coordinate and color together (%j, %s)",
  (entry, choice, result) => {
    const q = combined();
    q.entry = [...entry];
    q.colorChoice = choice;
    expect(grade(q, "session", "submit")!.result).toBe(result);
  },
);

it("keeps the board hidden in every setup visibility until reveal or feedback", () => {
  for (const visibility of ["visible", "preview", "hidden"] as const) {
    const items = scoped({ ...app.scope(), visibility });
    expect(items).toHaveLength(420);
    expect(items.every((i) => i.visibility === "hidden")).toBe(true);
  }
  const q = combined();
  expect(board(q, "white")).not.toContain('class="square');
  expect(board(q, "white")).toContain("Board hidden");
  reveal(q);
  expect(board(q, "white")).toContain('class="square');
  expect(q.assisted).toBe(true);
});

it("requires Submit in untimed mode and records separate combined coverage", async () => {
  await app.begin(false);
  const [square, expectedColor] = answer(app.q!.item);
  const item = app.q!.item;
  await enter(square);
  expect(app.q!.phase).toBe("answer");
  await click(`[data-color="${expectedColor}"]`);
  expect(app.q!.phase).toBe("answer");
  expect(app.data.attempts).toHaveLength(0);
  await click('[data-action="submit"]');
  expect(app.data.attempts[0]).toMatchObject({
    expected: [square, expectedColor],
    response: [square, expectedColor],
    result: "correct",
    timed: false,
    responseMs: 0,
  });
  expect(app.root.textContent).toContain(
    `Square: ${square} · Color: ${expectedColor}`,
  );
  expect(totals(app.data, [item]).tested).toBe(1);
  expect(
    totals(
      app.data,
      inventory.filter((i) => i.skill !== "neighbor-color"),
    ).tested,
  ).toBe(0);
});

it.each(["square-first", "color-first"])(
  "timed entry waits for both parts and then advances (%s)",
  async (order) => {
    app.data.settings.challengeSeconds = 60;
    app.render();
    await app.begin(false);
    const id = app.q!.id,
      [square, expectedColor] = answer(app.q!.item);
    if (order === "square-first") await enter(square);
    else await click(`[data-color="${expectedColor}"]`);
    expect(completeEntry(app.q!)).toBe(false);
    expect(app.data.attempts).toHaveLength(0);
    if (order === "square-first")
      await click(`[data-color="${expectedColor}"]`);
    else await enter(square);
    await vi.advanceTimersByTimeAsync(300);
    expect(app.data.attempts[0].result).toBe("correct");
    expect(app.q!.id).not.toBe(id);
    expect(app.q!.colorChoice).toBeNull();
  },
);

it("holds a wrong color for review, resets both answers on Retry and Clear, and keeps pause entry", async () => {
  app.data.settings.challengeSeconds = 60;
  app.render();
  await app.begin(false);
  const id = app.q!.id,
    [square, expectedColor] = answer(app.q!.item);
  await enter(square);
  await click(`[data-color="${expectedColor === "light" ? "dark" : "light"}"]`);
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.q).toMatchObject({ id, phase: "feedback" });
  expect(app.root.textContent).toContain("Color:");
  await click('[data-action="retry"]');
  expect(app.q).toMatchObject({ entry: [], colorChoice: null });
  await click('[data-color="light"]');
  await click('[data-action="pause"]');
  await click('[data-action="resume"]');
  expect(app.q!.colorChoice).toBe("light");
  await click('[data-action="clear"]');
  expect(app.q!.colorChoice).toBeNull();
  expect(
    app.root
      .querySelector('[data-color="light"]')!
      .getAttribute("aria-pressed"),
  ).toBe("false");
});

it("supports all-neighbors scheduling with supporting drills disabled", async () => {
  app.data.settings.strategy = "neighbors";
  app.data.settings.anchor = "a1";
  app.render();
  await app.begin(false);
  expect(app.q!.item.skill).toBe("neighbor-color");
  expect(
    new Set(neighborRound(scoped(app.scope()), "a1").map((i) => i.direction))
      .size,
  ).toBe(3);
  expect(app.error).toBe("");
});
