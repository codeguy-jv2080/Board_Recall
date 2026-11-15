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
import { makeItem } from "../src/core/inventory";
import { newQuestion } from "../src/core/question-state";
import type { Skill, Visibility } from "../src/types";

let app: App;
beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  document.body.innerHTML = '<div id="app"></div>';
  app = new App(document.getElementById("app")!);
  app.ready = true;
  app.edition = "Android";
  app.screen = "practice";
});
afterEach(() => {
  app.cancelAutoAdvance();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function show(skill: Skill = "neighbor", visibility: Visibility = "hidden") {
  app.q = newQuestion(
    makeItem(
      "d4",
      skill,
      skill === "neighbor" ? "NE" : null,
      null,
      "white",
      visibility,
    ),
    2,
    false,
  );
  Object.assign(app.data.settings, {
    skills: [skill],
    visibility,
    challengeSeconds: 0,
  });
  app.session = {
    id: "keypad-test",
    started: "2026-01-01T00:00:00Z",
    ended: null,
    activeMs: 0,
    kind: "practice",
    scope: app.scope(),
    itemIds: [app.q.item.id],
    timed: false,
  };
  app.render();
}
function click(selector: string) {
  const button = app.root.querySelector<HTMLButtonElement>(selector);
  expect(button).not.toBeNull();
  button!.click();
}
function enter(square: string) {
  click(`.coordinate-pads [data-file="${square[0]}"]`);
  click(`.coordinate-pads [data-rank="${square[1]}"]`);
}

it("routes actual clicks through the grouped Android keypad and retains editing actions", () => {
  show();
  enter("e5");
  expect(app.q!.entry).toEqual(["e5"]);
  expect(app.q!.phase).toBe("answer");
  expect(app.data.attempts).toHaveLength(0);
  click('[data-action="backspace"]');
  expect(app.q!.entry).toEqual([]);
  enter("c3");
  click('[data-action="clear"]');
  expect(app.q!.entry).toEqual([]);
  expect(app.q!.partial).toBe("");
});

it("keeps both pads disabled during preview and accepts entry after it hides", () => {
  show("name", "preview");
  const buttons = [
    ...app.root.querySelectorAll<HTMLButtonElement>(".coordinate-pads button"),
  ];
  expect(buttons).toHaveLength(16);
  expect(buttons.every((button) => button.disabled)).toBe(true);
  enter("d4");
  expect(app.q!.entry).toEqual([]);
  app.q!.phase = "answer";
  app.render();
  expect(app.root.querySelector(".board-placeholder")).not.toBeNull();
  enter("d4");
  expect(app.q!.entry).toEqual(["d4"]);
});

it("keeps each all-neighbor color attached to its square when an earlier chip is edited", () => {
  show("neighbors-all");
  enter("d5");
  click('[data-color="light"]');
  enter("e5");
  click('[data-color="dark"]');
  expect(app.q!.entryColors).toEqual(["light", "dark"]);
  click('[data-edit="0"]');
  enter("e4");
  click('[data-color="light"]');
  expect(app.q!.entry).toEqual(["e4", "e5"]);
  expect(app.q!.entryColors).toEqual(["light", "dark"]);
  expect(app.root.querySelectorAll(".chip")).toHaveLength(2);
  const pads = app.root.querySelector(".coordinate-pads")!;
  const colors = app.root.querySelector(".neighbor-color-answer")!;
  expect(
    pads.compareDocumentPosition(colors) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it("starts Android keyboard entry collapsed in landscape while preserving Windows disclosure behavior", () => {
  vi.stubGlobal("innerWidth", 780);
  vi.stubGlobal("innerHeight", 390);
  show("neighbor", "visible");
  expect(document.documentElement.dataset.platform).toBe("android");
  expect(
    app.root.querySelector<HTMLDetailsElement>(".keyboard-entry")!.open,
  ).toBe(false);
  for (const edition of ["Windows installed", "Windows portable"]) {
    app.edition = edition;
    app.render();
    expect(document.documentElement.dataset.platform).toBe("windows");
    expect(
      app.root.querySelector<HTMLDetailsElement>(".keyboard-entry")!.open,
    ).toBe(true);
  }
});
