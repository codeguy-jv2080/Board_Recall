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
import { guideHtml } from "../src/ui/help";
import { answer } from "../src/core/geometry";
import { persist } from "../src/platform/native";

let app: App;
const dialog = () => document.querySelector<HTMLDialogElement>(".help-dialog")!;
const close = () =>
  dialog().querySelector<HTMLButtonElement>("[data-close-help]")!.click();
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    },
  });
  document.body.innerHTML = '<div id="app"></div>';
  app = new App(document.getElementById("app")!);
  app.ready = true;
  app.data.settings.challengeSeconds = 60;
  app.render();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("opens the bundled README guide on every page and resolves all offline topic links", () => {
  const settings = structuredClone(app.data.settings);
  for (const screen of ["home", "practice", "dashboard", "backups"] as const) {
    app.screen = screen;
    app.render();
    app.root.querySelector<HTMLButtonElement>('[data-action="help"]')!.click();
    expect(dialog().open).toBe(true);
    expect(dialog().textContent).toContain(
      "The anchor is never part of a ray answer.",
    );
    expect(dialog().textContent).toContain("e5, f6, g7, h8");
    expect(dialog().textContent).toContain("h8, g7, f6, e5");
    expect(dialog().textContent).toContain(
      "There are no automatic or recovery backups.",
    );
    expect(dialog().textContent).toContain("Timed");
    expect(dialog().textContent).toContain("Cold recall check");
    expect(dialog().textContent).not.toContain("Build and verification");
    for (const link of dialog().querySelectorAll("a")) {
      expect(link.getAttribute("href")).toMatch(/^#help-/);
      expect(dialog().querySelector(link.getAttribute("href")!)).not.toBeNull();
    }
    app.openHelp();
    expect(document.querySelectorAll("dialog")).toHaveLength(1);
    close();
    expect(app.helpOpen).toBe(false);
    expect(app.screen).toBe(screen);
    expect(document.activeElement?.getAttribute("data-action")).toBe("help");
  }
  expect(app.data.settings).toEqual(settings);
});

it.each(["answer", "preview"] as const)(
  "pauses %s without losing the question or entry, then waits for Resume",
  async (phase) => {
    await app.begin(false);
    app.q!.phase = phase;
    app.q!.entry = ["e5"];
    app.q!.partial = "f";
    const id = app.q!.id;
    app.openHelp();
    const time = app.session!.activeMs,
      preview = app.q!.previewLeft;
    await vi.advanceTimersByTimeAsync(10000);
    app.tick();
    app.key(new KeyboardEvent("keydown", { key: "g" }));
    expect(app.session!.activeMs).toBe(time);
    expect(app.q!.previewLeft).toBe(preview);
    expect(app.q).toMatchObject({
      id,
      phase: "paused",
      entry: ["e5"],
      partial: "f",
    });
    close();
    expect(app.q!.phase).toBe("paused");
    expect(app.screen).toBe("practice");
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="resume"]')!,
    );
    expect(app.q!.phase).toBe(phase);
  },
);

it("cancels correct-feedback advance and keeps the answer available after Help closes", async () => {
  await app.begin(false);
  app.q!.entry = answer(app.q!.item);
  const id = app.q!.id;
  await app.submit();
  expect(app.autoAdvance).not.toBeNull();
  app.openHelp();
  close();
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.q).toMatchObject({ id, phase: "feedback" });
  expect(app.autoAdvance).toBeNull();
  expect(app.root.querySelector('[data-action="continue"]')).not.toBeNull();
});

it("cancels advance even if Help is opened and closed while a correct answer is saving", async () => {
  await app.begin(false);
  let finish!: () => void;
  vi.mocked(persist).mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const id = app.q!.id;
  app.q!.entry = answer(app.q!.item);
  const saving = app.submit();
  app.openHelp();
  close();
  finish();
  await saving;
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.q!.id).toBe(id);
  expect(app.autoAdvance).toBeNull();
});

it("escapes source HTML and non-bundled links while retaining readable formatting", () => {
  const html = guideHtml(
    "## Sample\n\n**A & B with `d4`** <img src=x onerror=alert(1)> [link](javascript:alert)\n\n| A | B |\n| --- | --- |\n| `e5` | value |",
  );
  const div = document.createElement("div");
  div.innerHTML = html;
  expect(div.querySelector("img,a")).toBeNull();
  expect(div.textContent).toContain("A & B with d4");
  expect(div.querySelector("strong code")?.textContent).toBe("d4");
  expect(div.querySelectorAll("th")).toHaveLength(2);
});
