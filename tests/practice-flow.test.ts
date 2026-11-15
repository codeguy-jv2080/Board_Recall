import { it, expect, vi, beforeEach, afterEach } from "vitest";
const mocks = vi.hoisted(() => ({
  save: vi.fn(async () => {}),
  load: vi.fn(),
  background: vi.fn(async () => {}),
  reset: vi.fn(),
}));
vi.mock("../src/platform/native", () => ({
  load: mocks.load,
  persist: mocks.save,
  validateBackup: vi.fn(),
  restoreBackup: vi.fn(),
  resetProgress: mocks.reset,
}));
vi.mock("../src/platform/lifecycle", () => ({
  onBackground: mocks.background,
}));
vi.mock("../src/platform/files", () => ({
  readBackup: vi.fn(),
  writeBackup: vi.fn(),
}));
import { App } from "../src/app";
import { newData } from "../src/defaults";
import { answer } from "../src/core/geometry";
const keyListeners: {
  listener: EventListenerOrEventListenerObject;
  capture: boolean;
}[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  // App.start registers a document listener. Remove each test's app listeners
  // afterwards so old Windows apps cannot consume a later app's key events.
  const addListener = document.addEventListener.bind(document);
  vi.spyOn(document, "addEventListener").mockImplementation(
    (type, listener, options) => {
      if (type === "keydown")
        keyListeners.push({
          listener,
          capture:
            typeof options === "boolean"
              ? options
              : (options?.capture ?? false),
        });
      addListener(type, listener, options);
    },
  );
  mocks.save.mockReset();
  mocks.save.mockResolvedValue(undefined);
  mocks.reset.mockReset();
  mocks.load.mockResolvedValue({
    data: newData(),
    edition: "Test",
    revision: 0,
  });
  document.body.innerHTML = '<div id="test-app"></div>';
});
afterEach(() => {
  for (const { listener, capture } of keyListeners.splice(0))
    document.removeEventListener("keydown", listener, capture);
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("runs entry, grading, feedback, next question and orientation locking", async () => {
  const a = new App(document.getElementById("test-app")!);
  await a.start();
  await a.begin(false);
  const original = a.q!.item.orientation;
  a.data.settings.orientation = original === "white" ? "black" : "white";
  expect(a.q!.item.orientation).toBe(original);
  a.q!.entry = answer(a.q!.item);
  await a.submit();
  expect(a.q!.phase).toBe("feedback");
  expect(a.data.attempts).toHaveLength(1);
  await a.submit();
  expect(a.data.attempts).toHaveLength(1);
  await a.next();
  expect(a.q!.item.orientation).toBe(a.data.settings.orientation);
  await a.end();
  expect(a.screen).toBe("practice");
  expect(a.data.attempts.at(-1)?.result).toBe("skipped");
});
it.each(["Windows installed", "Windows portable"])(
  "%s accepts V and H with every numpad rank",
  async (edition) => {
    const app = new App(document.getElementById("test-app")!);
    await app.start();
    app.edition = edition;
    await app.begin(false);
    for (const key of ["v", "V", "h", "H"]) {
      app.q!.entry = [];
      for (let rank = 1; rank <= 8; rank++) {
        app.root.dispatchEvent(
          new KeyboardEvent("keydown", { key, bubbles: true }),
        );
        expect(app.q!.partial).toBe("h");
        app.root.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: String(rank),
            code: `Numpad${rank}`,
            location: 3,
            bubbles: true,
          }),
        );
      }
      expect(app.q!.entry).toEqual([
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "h7",
        "h8",
      ]);
    }
    app.q!.entry = [];
    for (const key of "abcdefgh") {
      app.key(new KeyboardEvent("keydown", { key }));
      app.key(new KeyboardEvent("keydown", { key: "1", code: "Digit1" }));
    }
    expect(app.q!.entry).toEqual([
      "a1",
      "b1",
      "c1",
      "d1",
      "e1",
      "f1",
      "g1",
      "h1",
    ]);
    for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
      app.key(new KeyboardEvent("keydown", { key: "v", [modifier]: true }));
      expect(app.q!.partial).toBe("");
    }
    const input = app.root.querySelector<HTMLInputElement>("#answer-text")!;
    const typing = new KeyboardEvent("keydown", {
      key: "v",
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(typing);
    expect(typing.defaultPrevented).toBe(false);
    expect(app.q!.partial).toBe("");
  },
);
it("does not add the V alias to Android", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  app.edition = "Android";
  await app.begin(false);
  app.key(new KeyboardEvent("keydown", { key: "v" }));
  expect(app.q!.partial).toBe("");
  app.key(new KeyboardEvent("keydown", { key: "h" }));
  app.key(
    new KeyboardEvent("keydown", { key: "8", code: "Numpad8", location: 3 }),
  );
  expect(app.q!.entry).toEqual(["h8"]);
});
it.each(["Windows installed", "Windows portable"])(
  "%s supports Spacebar Continue and R Retry without held-key repeats",
  async (edition) => {
    const app = new App(document.getElementById("test-app")!);
    await app.start();
    app.edition = edition;
    await app.begin(false);
    const id = app.q!.id;
    for (const key of [" ", "r"]) {
      app.key(new KeyboardEvent("keydown", { key }));
      expect(app.q!.id).toBe(id);
      expect(app.q!.phase).toBe("answer");
    }
    for (const key of ["r", "R"]) {
      app.q!.entry = answer(app.q!.item);
      await app.submit();
      const held = new KeyboardEvent("keydown", {
        key,
        repeat: true,
        cancelable: true,
      });
      app.key(held);
      expect(held.defaultPrevented).toBe(true);
      expect(app.q!.phase).toBe("feedback");
      app.key(new KeyboardEvent("keydown", { key }));
      expect(app.q!.id).toBe(id);
      expect(app.q!.phase).toBe("answer");
      expect(app.q!.entry).toEqual([]);
    }
    app.q!.entry = answer(app.q!.item);
    await app.submit();
    expect(app.data.attempts.map((a) => a.first)).toEqual([true, false, false]);
    const held = new KeyboardEvent("keydown", {
      key: " ",
      repeat: true,
      cancelable: true,
    });
    app.key(held);
    expect(held.defaultPrevented).toBe(true);
    expect(app.q!.id).toBe(id);
    const space = new KeyboardEvent("keydown", {
      key: " ",
      code: "Space",
      cancelable: true,
    });
    app.key(space);
    await vi.waitFor(() => expect(app.busy).toBe(false));
    expect(space.defaultPrevented).toBe(true);
    expect(app.q!.id).not.toBe(id);
    expect(app.q!.phase).toBe("answer");
  },
);
it.each([" ", "r"])(
  "review shortcut %j respects text entry, modifiers and disabled buttons",
  async (key) => {
    const app = new App(document.getElementById("test-app")!);
    await app.start();
    app.edition = "Windows installed";
    await app.begin(false);
    app.q!.entry = answer(app.q!.item);
    await app.submit();
    const id = app.q!.id;
    for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
      app.key(new KeyboardEvent("keydown", { key, [modifier]: true }));
      expect(app.q!.id).toBe(id);
      expect(app.q!.phase).toBe("feedback");
    }
    const input = document.createElement("input");
    app.root.append(input);
    const typing = new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(typing);
    expect(typing.defaultPrevented).toBe(false);
    expect(app.q!.phase).toBe("feedback");
    const button = app.root.querySelector<HTMLButtonElement>(
      `[data-action="${key === " " ? "continue" : "retry"}"]`,
    )!;
    button.disabled = true;
    app.key(new KeyboardEvent("keydown", { key }));
    expect(app.q!.id).toBe(id);
    expect(app.q!.phase).toBe("feedback");
  },
);
it("does not add review shortcuts to Android", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  app.edition = "Android";
  await app.begin(false);
  await app.submit();
  const id = app.q!.id;
  for (const key of ["r", " "]) app.key(new KeyboardEvent("keydown", { key }));
  expect(app.q!.id).toBe(id);
  expect(app.q!.phase).toBe("feedback");
});
it("R cancels pending timed advance and keeps the retry on the same question", async () => {
  const app = await timedApp();
  app.edition = "Windows portable";
  app.q!.entry = answer(app.q!.item);
  await app.submit();
  const id = app.q!.id;
  expect(app.autoAdvance).not.toBeNull();
  app.key(new KeyboardEvent("keydown", { key: "r" }));
  await vi.advanceTimersByTimeAsync(500);
  expect(app.autoAdvance).toBeNull();
  expect(app.q!.id).toBe(id);
  expect(app.q!.phase).toBe("answer");
});
it("review shortcuts cannot restart an expired round or retry cold recall", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  app.edition = "Windows installed";
  await app.begin(true);
  await app.submit();
  const coldId = app.q!.id;
  app.key(new KeyboardEvent("keydown", { key: "r" }));
  expect(app.q!.id).toBe(coldId);
  expect(app.q!.phase).toBe("feedback");
  await app.end();
  await app.begin(false);
  await app.submit();
  app.expired = true;
  app.render();
  const id = app.q!.id;
  for (const key of ["r", " "]) app.key(new KeyboardEvent("keydown", { key }));
  expect(app.q!.id).toBe(id);
  expect(app.q!.phase).toBe("feedback");
});
it("expires exactly once and freezes entry", async () => {
  const a = new App(document.getElementById("test-app")!);
  await a.start();
  a.data.settings.challengeSeconds = 1;
  await a.begin(false);
  a.limitMs = 1000;
  a.session!.activeMs = 1000;
  a.tick();
  await vi.waitFor(() => expect(a.data.attempts.length).toBe(1));
  expect(a.data.attempts[0]).toMatchObject({
    cause: "expiry",
    result: "incomplete",
  });
  a.tick();
  expect(a.data.attempts).toHaveLength(1);
  expect(a.q!.phase).toBe("feedback");
});
it("pauses on background and requires explicit resume", async () => {
  const a = new App(document.getElementById("test-app")!);
  await a.start();
  await a.begin(false);
  a.background();
  expect(a.q!.phase).toBe("paused");
  expect(a.q!.interrupted).toBe(true);
  expect(a.root.textContent).toContain("Resume");
});
it("save failure blocks continued practice and retains the attempted answer", async () => {
  const a = new App(document.getElementById("test-app")!);
  await a.start();
  await a.begin(false);
  mocks.save.mockRejectedValueOnce(Error("disk full"));
  a.q!.entry = answer(a.q!.item);
  await a.submit();
  expect(a.saveFailed).toBe(true);
  expect(a.data.attempts).toHaveLength(1);
  expect(a.root.textContent).toContain("Save failed");
  const count = a.data.attempts.length;
  await a.submit();
  expect(a.data.attempts).toHaveLength(count);
});
it("cold recall uses an honest hidden scope and defers all feedback", async () => {
  const a = new App(document.getElementById("test-app")!);
  await a.start();
  await a.begin(true);
  expect(a.session!.scope.visibility).toBe("hidden");
  expect(a.session!.scope.skills).toEqual(["neighbor", "diagonal", "line"]);
  a.q!.entry = answer(a.q!.item);
  await a.submit();
  expect(a.root.textContent).toContain("Corrections are saved");
  expect(a.root.querySelector(".feedback")).toBeNull();
  await a.end();
  expect(a.root.querySelector(".last-round-report")).toBeNull();
  await a.click(a.root.querySelector<HTMLElement>('[data-action="home"]')!);
  expect(
    a.root.querySelector<HTMLDetailsElement>(".last-round-report")!.open,
  ).toBe(false);
  expect(a.root.querySelector(".feedback")).not.toBeNull();
  expect(a.root.textContent).toContain(
    "does not establish whole-curriculum coverage",
  );
});

async function timedApp() {
  const data = newData();
  data.settings.challengeSeconds = 60;
  mocks.load.mockResolvedValue({ data, edition: "Test", revision: 0 });
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  await app.begin(false);
  return app;
}
it("defaults to Coverage Sweep followed by Balanced and All-neighbors", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  const select = app.root.querySelector<HTMLSelectElement>("#strategy")!;
  expect(select.value).toBe("sweep");
  expect(Array.from(select.options, (o) => o.value)).toEqual([
    "sweep",
    "balanced",
    "neighbors",
    "anchors",
  ]);
});
it.each(["buttons", "keyboard", "text"])(
  "timed %s entry waits for a complete sequence then advances",
  async (method) => {
    const app = await timedApp();
    await app.end();
    Object.assign(app.data.settings, {
      skills: ["diagonal"],
      anchor: "a1",
      order: "outward",
    });
    await app.begin(false);
    const id = app.q!.id;
    const expected = answer(app.q!.item);
    expect(expected).toHaveLength(7);
    for (let n = 0; n < expected.length; n++) {
      const square = expected[n];
      if (method === "buttons") {
        await app.click(
          app.root.querySelector<HTMLElement>(`[data-file="${square[0]}"]`)!,
        );
        expect(app.q!.phase).toBe("answer");
        await app.click(
          app.root.querySelector<HTMLElement>(`[data-rank="${square[1]}"]`)!,
        );
      } else if (method === "keyboard") {
        app.key(new KeyboardEvent("keydown", { key: square[0] }));
        expect(app.q!.phase).toBe("answer");
        app.key(new KeyboardEvent("keydown", { key: square[1] }));
      } else {
        const input = app.root.querySelector<HTMLInputElement>("#answer-text")!;
        input.value = expected.slice(0, n + 1).join(" ");
        input.dispatchEvent(new Event("input"));
      }
      if (n < expected.length - 1) {
        await vi.advanceTimersByTimeAsync(300);
        expect(app.q!.phase).toBe("answer");
      }
    }
    await vi.advanceTimersByTimeAsync(400);
    expect(app.q!.id).not.toBe(id);
    expect(app.data.attempts.at(-1)?.result).toBe("correct");
  },
);
it("holds complete wrong timed answers and defers composition until finished", async () => {
  const app = await timedApp();
  const id = app.q!.id;
  const input = app.root.querySelector<HTMLInputElement>("#answer-text")!;
  input.dispatchEvent(new CompositionEvent("compositionstart"));
  input.value = answer(app.q!.item)
    .map((s) => (s === "a1" ? "h8" : "a1"))
    .join(" ");
  input.dispatchEvent(new Event("input"));
  await vi.advanceTimersByTimeAsync(500);
  expect(app.data.attempts).toHaveLength(0);
  input.dispatchEvent(new CompositionEvent("compositionend"));
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.q!.id).toBe(id);
  expect(app.q!.lastAttempt?.result).toBe("incorrect");
});
it.each([true, false])(
  "color entry respects timed=%s and untimed Submit",
  async (timed) => {
    const data = newData();
    Object.assign(data.settings, {
      skills: ["color"],
      challengeSeconds: timed ? 60 : 0,
    });
    mocks.load.mockResolvedValue({ data, edition: "Test", revision: 0 });
    const app = new App(document.getElementById("test-app")!);
    await app.start();
    await app.begin(false);
    const id = app.q!.id;
    await app.click(
      app.root.querySelector<HTMLElement>(
        `[data-color="${answer(app.q!.item)[0]}"]`,
      )!,
    );
    await vi.advanceTimersByTimeAsync(600);
    if (timed) {
      expect(app.q!.id).not.toBe(id);
      expect(app.data.attempts).toHaveLength(1);
    } else {
      expect(app.q!.id).toBe(id);
      expect(app.data.attempts).toHaveLength(0);
      await app.submit();
      expect(app.data.attempts[0].result).toBe("correct");
    }
  },
);
async function colorShortcutApp(edition: string, timed = false, anchor = "a1") {
  const data = newData();
  Object.assign(data.settings, {
    skills: ["color"],
    supporting: true,
    anchor,
    challengeSeconds: timed ? 60 : 0,
  });
  mocks.load.mockResolvedValue({ data, edition, revision: 0 });
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  await app.begin(false);
  return app;
}
function colorKey(app: App, key: string, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...options,
  });
  app.root.dispatchEvent(event);
  return event;
}
it.each(["Windows installed", "Windows portable"])(
  "%s maps L/D in either case to the existing color buttons without submitting untimed answers",
  async (edition) => {
    const app = await colorShortcutApp(edition);
    const id = app.q!.id;
    const click = vi.spyOn(app, "click");
    for (const [key, choice] of [
      ["l", "light"],
      ["D", "dark"],
      ["L", "light"],
      ["d", "dark"],
    ]) {
      const button = app.root.querySelector<HTMLButtonElement>(
        `[data-color="${choice}"]`,
      )!;
      const event = colorKey(app, key);
      expect(event.defaultPrevented).toBe(true);
      expect(click).toHaveBeenLastCalledWith(button);
      expect(app.q!.entry).toEqual([choice]);
      expect(button.getAttribute("aria-pressed")).toBe("true");
    }
    await vi.advanceTimersByTimeAsync(500);
    expect(app.q!.id).toBe(id);
    expect(app.q!.phase).toBe("answer");
    expect(app.data.attempts).toHaveLength(0);
    await app.submit();
    expect(app.data.attempts[0]).toMatchObject({
      result: "correct",
      timed: false,
      response: ["dark"],
    });
    await app.end();
  },
);
it.each([
  ["Windows installed", "a1"],
  ["Windows installed", "a2"],
  ["Windows portable", "a1"],
  ["Windows portable", "a2"],
])(
  "%s color keys advance correct timed answers, ignore held keys, and retain wrong answers (%s)",
  async (edition, anchor) => {
    const app = await colorShortcutApp(edition, true, anchor);
    const id = app.q!.id;
    const expected = answer(app.q!.item)[0];
    const key = expected === "light" ? "L" : "D";
    colorKey(app, key);
    await vi.advanceTimersByTimeAsync(500);
    expect(app.q!.id).not.toBe(id);
    expect(app.q!.phase).toBe("answer");
    expect(app.data.attempts).toHaveLength(1);
    expect(app.data.attempts[0]).toMatchObject({
      result: "correct",
      timed: true,
      response: [expected],
    });
    const nextId = app.q!.id;
    const held = colorKey(app, key, { repeat: true });
    await vi.advanceTimersByTimeAsync(500);
    expect(held.defaultPrevented).toBe(true);
    expect(app.q!.id).toBe(nextId);
    expect(app.q!.entry).toEqual([]);
    expect(app.data.attempts).toHaveLength(1);
    const wrong = answer(app.q!.item)[0] === "light" ? "d" : "l";
    colorKey(app, wrong);
    await vi.advanceTimersByTimeAsync(500);
    expect(app.q!.id).toBe(nextId);
    expect(app.q!.phase).toBe("feedback");
    expect(app.autoAdvance).toBeNull();
    expect(app.data.attempts).toHaveLength(2);
    expect(app.data.attempts[1].result).toBe("incorrect");
    await app.end();
  },
);
it.each(["Windows installed", "Windows portable"])(
  "%s color shortcuts respect entry, phase, help, storage, modifier and disabled-button guards",
  async (edition) => {
    const app = await colorShortcutApp(edition);
    const unchanged = (key = "l", options: KeyboardEventInit = {}) => {
      const event = colorKey(app, key, options);
      expect(app.q!.entry).toEqual([]);
      expect(event.defaultPrevented).toBe(false);
    };
    for (const phase of ["preview", "paused", "feedback"] as const) {
      app.q!.phase = phase;
      unchanged();
    }
    app.q!.phase = "answer";
    for (const guard of ["helpOpen", "busy", "saveFailed"] as const) {
      app[guard] = true;
      unchanged();
      app[guard] = false;
    }
    app.session!.ended = new Date().toISOString();
    unchanged();
    app.session!.ended = null;
    app.screen = "home";
    unchanged();
    app.screen = "practice";
    for (const modifier of ["ctrlKey", "altKey", "metaKey"])
      unchanged("D", { [modifier]: true });
    for (const tag of ["input", "textarea", "select"]) {
      const input = document.createElement(tag);
      app.root.append(input);
      const event = new KeyboardEvent("keydown", {
        key: "D",
        bubbles: true,
        cancelable: true,
      });
      input.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      expect(app.q!.entry).toEqual([]);
      input.remove();
    }
    for (const [key, choice] of [
      ["L", "light"],
      ["d", "dark"],
    ]) {
      const button = app.root.querySelector<HTMLButtonElement>(
        `[data-color="${choice}"]`,
      )!;
      button.disabled = true;
      unchanged(key);
      button.disabled = false;
    }
    colorKey(app, "l");
    expect(app.q!.entry).toEqual(["light"]);
    colorKey(app, "d", { repeat: true });
    expect(app.q!.entry).toEqual(["light"]);
    expect(app.data.attempts).toHaveLength(0);
    await app.end();
  },
);
it("does not add L/D color shortcuts to Android", async () => {
  const app = await colorShortcutApp("Android");
  for (const key of ["l", "L", "d", "D"]) {
    expect(colorKey(app, key).defaultPrevented).toBe(false);
    expect(app.q!.entry).toEqual([]);
    expect(app.q!.partial).toBe("");
  }
  expect(app.data.attempts).toHaveLength(0);
  await app.end();
});
it.each(["Windows installed", "Windows portable"])(
  "%s retains D as a file key in every coordinate drill",
  async (edition) => {
    const app = await colorShortcutApp(edition);
    for (const skill of [
      "name",
      "neighbor",
      "diagonal",
      "line",
      "neighbor-color",
      "neighbors-all",
    ] as const) {
      await app.end();
      Object.assign(app.data.settings, {
        skills: [skill],
        visibility: skill === "name" ? "visible" : "hidden",
      });
      await app.begin(false);
      colorKey(app, "D");
      expect(app.q!.partial).toBe("d");
      colorKey(app, "1");
      expect(app.q!.entry).toEqual(["d1"]);
      expect(app.q!.colorChoice).toBeNull();
      colorKey(app, "L");
      expect(app.q!.entry).toEqual(["d1"]);
      expect(app.q!.partial).toBe("");
    }
    await app.end();
  },
);
it("restarts in place and keeps only the latest report at the bottom of setup across reloads", async () => {
  const app = await timedApp();
  app.lastTick = performance.now() - 1000;
  app.tick();
  await app.end();
  const previous = app.session!;
  const settings = structuredClone(app.data.settings);
  await vi.advanceTimersByTimeAsync(1000);
  const frozen = previous.activeMs;
  expect(app.screen).toBe("practice");
  expect(app.root.querySelector(".last-round-report")).toBeNull();
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="restart"]')!,
  );
  expect(app.session!.id).not.toBe(previous.id);
  expect(app.session!.activeMs).toBe(0);
  expect(app.data.settings).toEqual(settings);
  expect(app.data.attempts).toHaveLength(1);
  expect(previous.activeMs).toBe(frozen);
  await app.end();
  const latest = app.session!.id;
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="dashboard"]')!,
  );
  expect(app.root.querySelector(".last-round-report")).toBeNull();
  mocks.load.mockResolvedValue({
    data: structuredClone(app.data),
    edition: "Test",
    revision: 0,
  });
  const reopened = new App(document.getElementById("test-app")!);
  await reopened.start();
  const report =
    reopened.root.querySelector<HTMLDetailsElement>(".last-round-report")!;
  expect(report.dataset.sessionId).toBe(latest);
  expect(report.open).toBe(false);
  expect(reopened.root.querySelector("main")!.lastElementChild).toBe(report);
  expect(reopened.root.querySelectorAll(".last-round-report")).toHaveLength(1);
});
it("restarts from expiry review and retains the completed round", async () => {
  const app = await timedApp();
  const id = app.session!.id;
  app.session!.activeMs = app.limitMs;
  app.tick();
  await vi.advanceTimersByTimeAsync(100);
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="restart"]')!,
  );
  expect(app.screen).toBe("practice");
  expect(app.session!.id).not.toBe(id);
  expect(app.session!.activeMs).toBe(0);
  expect(app.expired).toBe(false);
  expect(app.data.sessions[0].ended).not.toBeNull();
});
it("a failed ending save keeps the round available to retry without losing history", async () => {
  const app = await timedApp();
  await app.submit();
  mocks.save.mockRejectedValueOnce(Error("disk full"));
  await app.end();
  expect(app.screen).toBe("practice");
  expect(app.session!.ended).toBeNull();
  expect(app.data.attempts).toHaveLength(1);
  await app.save();
  await app.end();
  expect(app.session!.ended).not.toBeNull();
  expect(app.data.attempts).toHaveLength(1);
});
it("makes timing explicit and hides clocks in untimed practice", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  expect(app.root.querySelector<HTMLSelectElement>("#timingMode")!.value).toBe(
    "untimed",
  );
  await app.begin(false);
  expect(app.root.querySelector("#response-time")).toBeNull();
  expect(app.root.querySelector("#remaining-time")).toBeNull();
  await app.end();
  app.screen = "home";
  app.render();
  app.root.querySelector<HTMLSelectElement>("#timingMode")!.value = "timed";
  app.root.querySelector<HTMLInputElement>("#challengeMinutes")!.value = "2";
  await app.begin(false);
  expect(app.limitMs).toBe(120000);
  expect(app.data.settings.challengeSeconds).toBe(120);
  expect(app.root.querySelector("#remaining-time")).not.toBeNull();
});
it("checks a completed timed answer and advances once without Submit", async () => {
  const app = await timedApp();
  const id = app.q!.id;
  app.q!.entry = answer(app.q!.item);
  await app.checkTimedAnswer();
  await app.submit();
  expect(app.data.attempts).toHaveLength(1);
  expect(app.q!.phase).toBe("feedback");
  await vi.advanceTimersByTimeAsync(650);
  expect(app.q!.id).not.toBe(id);
  expect(app.q!.phase).toBe("answer");
  expect(app.data.attempts).toHaveLength(1);
});
it("keeps incorrect and incomplete timed answers available for review", async () => {
  const app = await timedApp();
  const id = app.q!.id;
  await app.submit();
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.q!.id).toBe(id);
  expect(app.q!.lastAttempt?.result).toBe("incomplete");
  expect(app.autoAdvance).toBeNull();
});
it("ending during correct feedback cancels automatic advance without an extra question", async () => {
  const app = await timedApp();
  app.q!.entry = answer(app.q!.item);
  await app.submit();
  await app.click(app.root.querySelector<HTMLElement>('[data-action="end"]')!);
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.screen).toBe("practice");
  expect(app.q).not.toBeNull();
  expect(app.session!.itemIds).toHaveLength(1);
  expect(app.data.attempts).toHaveLength(1);
  expect(app.session!.ended).not.toBeNull();
});
it.each(["answer", "preview", "paused"] as const)(
  "End drill works during %s and preserves a skipped record",
  async (phase) => {
    const app = await timedApp();
    app.q!.phase = phase;
    if (phase === "paused") app.q!.previousPhase = "answer";
    app.render();
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="end"]')!,
    );
    expect(app.screen).toBe("practice");
    expect(app.data.attempts).toHaveLength(1);
    expect(app.data.attempts[0].result).toBe("skipped");
  },
);
it("does not auto-advance an answer submitted exactly at expiry", async () => {
  const app = await timedApp();
  const id = app.q!.id;
  app.session!.activeMs = app.limitMs;
  app.q!.entry = answer(app.q!.item);
  await app.submit();
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.q!.id).toBe(id);
  expect(app.expired).toBe(true);
  expect(app.data.attempts[0].cause).toBe("expiry");
});
it("backgrounding and save failure prevent automatic advancement", async () => {
  const app = await timedApp();
  const id = app.q!.id;
  app.q!.entry = answer(app.q!.item);
  await app.submit();
  app.background();
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.q!.id).toBe(id);
  await app.next();
  const second = app.q!.id;
  mocks.save.mockRejectedValueOnce(Error("disk full"));
  app.q!.entry = answer(app.q!.item);
  await app.submit();
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.q!.id).toBe(second);
  expect(app.saveFailed).toBe(true);
});
it("starts at the board and ends without changing page or scrolling away", async () => {
  const app = await timedApp();
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
  vi.mocked(window.scrollTo).mockClear();
  await app.end();
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(app.screen).toBe("practice");
});

it("opens with advanced settings collapsed and retains a saved mixed drill", async () => {
  const data = newData();
  Object.assign(data.settings, {
    skills: ["diagonal", "color", "line"],
    orientation: "black",
    visibility: "preview",
    previewSeconds: 2,
    anchor: "g6",
    order: "reverse",
    strategy: "sweep",
    challengeSeconds: 120,
  });
  const saved = structuredClone(data.settings);
  mocks.load.mockResolvedValue({ data, edition: "Test", revision: 0 });
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  expect(app.data.settings).toEqual(saved);
  expect(
    app.root.querySelector<HTMLDetailsElement>("#advanced-settings")!.open,
  ).toBe(false);
  expect(app.root.querySelectorAll('input[name="skill"]')).toHaveLength(7);
  expect(app.root.querySelector('[data-action="cold"]')).not.toBeNull();
  expect(
    app.root.querySelector('[data-action="begin"]')!.textContent,
  ).toContain("Start mixed drill");
  await app.begin(false);
  expect(app.session!.scope).toMatchObject({
    skills: saved.skills,
    orientation: "black",
    visibility: "preview",
  });
  expect(app.data.settings).toEqual(saved);
});

it.each(["name", "neighbor", "diagonal"])(
  "quick %s selection preserves other practice settings",
  async (skill) => {
    const data = newData();
    Object.assign(data.settings, {
      orientation: "black",
      visibility: "preview",
      previewSeconds: 2,
      anchor: "g6",
      order: "reverse",
      strategy: "sweep",
      challengeSeconds: 120,
    });
    const saved = structuredClone(data.settings);
    mocks.load.mockResolvedValue({ data, edition: "Test", revision: 0 });
    const app = new App(document.getElementById("test-app")!);
    await app.start();
    await app.click(
      app.root.querySelector<HTMLElement>(`[data-preset="${skill}"]`)!,
    );
    expect(app.data.settings).toEqual({ ...saved, skills: [skill] });
    expect(
      app.root
        .querySelector(`[data-preset="${skill}"]`)!
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(app.data.attempts).toHaveLength(0);
    await app.begin(false);
    expect(app.q!.item.skill).toBe(skill);
  },
);

it("makes Squares usable when supporting drills were off and the board was hidden", async () => {
  const data = newData();
  Object.assign(data.settings, {
    supporting: false,
    visibility: "hidden",
    strategy: "neighbors",
  });
  mocks.load.mockResolvedValue({ data, edition: "Test", revision: 0 });
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  await app.click(app.root.querySelector<HTMLElement>('[data-preset="name"]')!);
  expect(app.data.settings).toMatchObject({
    skills: ["name"],
    supporting: true,
    visibility: "visible",
    strategy: "sweep",
  });
  expect(app.root.querySelector('[role="status"]')).not.toBeNull();
  await app.begin(false);
  expect(app.q!.item.skill).toBe("name");
});

it("perspective and timer buttons update the board and the next drill", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  await app.click(app.root.querySelector<HTMLElement>('[data-view="black"]')!);
  expect(
    app.root.querySelector(".board")!.getAttribute("aria-label"),
  ).toContain("black perspective");
  await app.click(
    app.root.querySelector<HTMLElement>('[data-timing="timed"]')!,
  );
  expect(app.data.settings.challengeSeconds).toBe(300);
  const minutes =
    app.root.querySelector<HTMLInputElement>("#challengeMinutes")!;
  minutes.value = "1.5";
  minutes.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(app.data.settings.challengeSeconds).toBe(90));
  await vi.waitFor(() => expect(app.busy).toBe(false));
  await app.begin(false);
  expect(app.limitMs).toBe(90000);
  expect(app.q!.item.orientation).toBe("black");
  await app.end();
  await app.click(app.root.querySelector<HTMLElement>('[data-action="home"]')!);
  await app.click(
    app.root.querySelector<HTMLElement>('[data-timing="untimed"]')!,
  );
  expect(app.data.settings.challengeSeconds).toBe(0);
  expect(
    app.root.querySelector<HTMLElement>(".countdown-setting")!.hidden,
  ).toBe(true);
});

it("keeps advanced choices open while editing and saves an all-neighbors round", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  const advanced =
    app.root.querySelector<HTMLDetailsElement>("#advanced-settings")!;
  advanced.open = true;
  advanced.dispatchEvent(new Event("toggle"));
  const strategy = app.root.querySelector<HTMLSelectElement>("#strategy")!;
  strategy.value = "neighbors";
  strategy.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(app.data.settings.strategy).toBe("neighbors"));
  await vi.waitFor(() => expect(app.busy).toBe(false));
  expect(
    app.root.querySelector<HTMLDetailsElement>("#advanced-settings")!.open,
  ).toBe(true);
  await app.click(
    app.root.querySelector<HTMLElement>('[data-preset="neighbor"]')!,
  );
  expect(app.data.settings.strategy).toBe("neighbors");
  await app.begin(false);
  expect(app.q!.item.skill).toBe("neighbor");
});

it("Timed clicked in the UI starts a visible countdown that ticks and pauses", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  app.root.querySelector<HTMLButtonElement>('[data-timing="timed"]')!.click();
  await vi.waitFor(() =>
    expect(
      app.root
        .querySelector('[data-timing="timed"]')!
        .getAttribute("aria-pressed"),
    ).toBe("true"),
  );
  app.root.querySelector<HTMLInputElement>("#challengeMinutes")!.value = "1";
  app.root.querySelector<HTMLButtonElement>('[data-action="begin"]')!.click();
  await vi.waitFor(() => expect(app.screen).toBe("practice"));
  const clock = () => app.root.querySelector("#remaining-time")!.textContent;
  expect(clock()).toBe("1:00");
  app.lastTick = performance.now() - 1100;
  app.tick();
  expect(clock()).toBe("0:59");
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="pause"]')!,
  );
  const frozen = clock();
  app.lastTick = performance.now() - 1500;
  app.tick();
  expect(clock()).toBe(frozen);
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="resume"]')!,
  );
  app.lastTick = performance.now() - 1100;
  app.tick();
  expect(clock()).toBe("0:58");
});

it("Untimed records no duration or speed samples and shows no feedback or summary time", async () => {
  const app = new App(document.getElementById("test-app")!);
  await app.start();
  await app.begin(false);
  for (let n = 0; n < 10; n++) {
    app.lastTick = performance.now() - 1000;
    app.tick();
  }
  expect(app.session!.activeMs).toBe(0);
  expect(app.q!.responseMs).toBe(0);
  expect(app.root.querySelector('[role="timer"]')).toBeNull();
  app.q!.entry = answer(app.q!.item);
  await app.submit();
  expect(app.data.attempts[0]).toMatchObject({
    timed: false,
    responseMs: 0,
    timingValid: false,
    result: "correct",
  });
  expect(app.data.progress[app.q!.item.id].validTimings).toEqual([]);
  expect(app.root.querySelector(".response-duration")).toBeNull();
  await app.end();
  expect(app.root.textContent).not.toContain("Active answer time");
  await app.click(app.root.querySelector<HTMLElement>('[data-action="home"]')!);
  expect(app.root.textContent).toContain(
    "No response or drill duration recorded",
  );
});

it("coverage reset requires confirmation, keeps settings, and does nothing on Cancel", async () => {
  const app = await timedApp();
  app.q!.entry = answer(app.q!.item);
  await app.submit();
  await app.end();
  const before = structuredClone(app.data);
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="dashboard"]')!,
  );
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="reset-coverage"]')!,
  );
  expect(mocks.reset).not.toHaveBeenCalled();
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="cancel-reset"]')!,
  );
  expect(app.data).toEqual(before);
  const cleared = newData();
  cleared.settings = structuredClone(before.settings);
  mocks.reset.mockResolvedValue({
    data: cleared,
    revision: 1,
  });
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="reset-coverage"]')!,
  );
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="confirm-reset"]')!,
  );
  expect(mocks.reset).toHaveBeenCalledOnce();
  expect(app.root.textContent).not.toContain("recovery");
  expect(app.data).toEqual(cleared);
  expect(app.pendingReset).toBe(false);
  expect(app.root.textContent).toContain("Settings kept");
});

it("a failed coverage reset leaves the current progress and settings available", async () => {
  const app = await timedApp();
  await app.end();
  const before = structuredClone(app.data);
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="dashboard"]')!,
  );
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="reset-coverage"]')!,
  );
  mocks.reset.mockRejectedValue(Error("Database write failed"));
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="confirm-reset"]')!,
  );
  expect(app.data).toEqual(before);
  expect(app.root.textContent).toContain("Reset failed");
});
