import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newData, newProgress } from "../src/defaults";
import { scoped } from "../src/core/inventory";
import { answer, squares } from "../src/core/geometry";
import { pickNoRepeat } from "../src/core/scheduler";
import { present } from "../src/core/coverage";
import type { Skill } from "../src/types";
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
import { persist } from "../src/platform/native";

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const skills: Skill[] = [
  "name",
  "color",
  "neighbor",
  "neighbor-color",
  "neighbors-all",
  "diagonal",
  "line",
];
it.each(skills)(
  "presents every anchor once in each of three %s cycles, regardless of due reviews",
  (skill) => {
    let data = newData();
    const items = scoped({ ...data.settings, skills: [skill] });
    for (const item of items)
      data.progress[item.id] = {
        ...newProgress(),
        completed: 1,
        nextReview: "2000-01-01T00:00:00Z",
      };
    let previous = "";
    for (let cycle = 1; cycle <= 3; cycle++) {
      const anchors: string[] = [];
      for (let n = 0; n < 64; n++) {
        const item = pickNoRepeat(data, items, n === 0)!;
        expect(item.anchor).not.toBe(previous);
        anchors.push(item.anchor);
        previous = item.anchor;
        present(data, item);
        if (n % 7 === 0) data = JSON.parse(JSON.stringify(data));
      }
      expect([...anchors].sort()).toEqual([...squares].sort());
      expect(data.anchorCycle).toMatchObject({ pending: [], cycle });
      expect(pickNoRepeat(data, items)).toBeNull();
      expect(data.anchorCycle).toMatchObject({ pending: [], cycle });
      expect(data.attempts).toEqual([]);
      expect(data.sweeps).toEqual({});
    }
  },
);
it("shares the anchor cycle across mixed drills, perspectives and visibility changes", () => {
  const data = newData();
  const anchors = Array.from({ length: 64 }, (_, n) => {
    const items = scoped({
      ...data.settings,
      skills: n % 2 ? skills : ["neighbors-all"],
      orientation: n % 3 ? "black" : "white",
      visibility: n % 4 ? "hidden" : "visible",
    });
    return pickNoRepeat(data, items)!.anchor;
  });
  expect(new Set(anchors).size).toBe(64);
});
it("does not advance the saved cycle when the selection cannot cover all anchors", () => {
  const data = newData();
  expect(pickNoRepeat(data, [])).toBeNull();
  expect(
    pickNoRepeat(data, scoped({ ...data.settings, anchor: "a1" })),
  ).toBeNull();
  expect(data.anchorCycle).toBeUndefined();
});
it("chooses a least-presented question at each anchor without adding a review", () => {
  const data = newData();
  const items = scoped({ ...data.settings, skills: ["neighbor"] });
  const preferred = new Map(
    squares.map((a) => [a, items.find((i) => i.anchor === a)!.id]),
  );
  for (const item of items)
    data.progress[item.id] = {
      ...newProgress(),
      presentations: preferred.get(item.anchor) === item.id ? 0 : 5,
    };
  for (let n = 0; n < 64; n++) {
    const item = pickNoRepeat(data, items)!;
    expect(item.id).toBe(preferred.get(item.anchor));
  }
});
it("avoids an immediate repeat at the boundary even when shuffle selects the previous anchor first", () => {
  const data = newData();
  vi.spyOn(Math, "random").mockReturnValue(0);
  const items = scoped({ ...data.settings, skills: ["neighbors-all"] });
  const first = pickNoRepeat(data, items)!.anchor;
  data.anchorCycle = { pending: [], cycle: 1, lastAnchor: first };
  expect(pickNoRepeat(data, items, true)!.anchor).not.toBe(first);
  expect(data.anchorCycle.cycle).toBe(2);
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  document.body.innerHTML = '<div id="app"></div>';
});
it("overrides single-anchor focus only while selected and preserves the saved focus", async () => {
  const app = new App(document.getElementById("app")!);
  app.ready = true;
  Object.assign(app.data.settings, {
    anchor: "d4",
    strategy: "anchors",
    skills: ["neighbors-all"],
  });
  app.render();
  const focus = app.root.querySelector<HTMLSelectElement>("#anchor")!;
  expect(focus.disabled).toBe(true);
  expect(focus.value).toBe("all");
  await app.begin(false);
  expect(app.session!.scope.anchor).toBe("all");
  expect(app.data.settings.anchor).toBe("d4");
  await app.end();
  app.screen = "home";
  app.render();
  app.root.querySelector<HTMLSelectElement>("#strategy")!.value = "sweep";
  await app.readSettings();
  app.render();
  expect(app.root.querySelector<HTMLSelectElement>("#anchor")!.value).toBe(
    "d4",
  );
  expect(app.scope().anchor).toBe("d4");
});
it("keeps 64 unique presented anchors through skips and retries within one round", async () => {
  let app = new App(document.getElementById("app")!);
  app.ready = true;
  Object.assign(app.data.settings, {
    strategy: "anchors",
    skills: ["neighbors-all"],
  });
  await app.begin(false);
  const seen: string[] = [];
  for (let n = 0; n < 64; n++) {
    seen.push(app.q!.item.anchor);
    await app.submit("skip");
    if (n === 63) break;
    const pending = [...app.data.anchorCycle!.pending];
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="retry"]')!,
    );
    expect(app.data.anchorCycle!.pending).toEqual(pending);
    expect(app.q!.item.anchor).toBe(seen.at(-1));
    if (n < 63) await app.next();
  }
  expect(new Set(seen).size).toBe(64);
  expect(app.data.anchorCycle!.pending).toEqual([]);
  const finalId = app.q!.id;
  expect(app.session!.ended).not.toBeNull();
  expect(app.screen).toBe("practice");
  expect(app.root.querySelector(".last-round-report")).toBeNull();
  await app.next();
  expect(app.q!.id).toBe(finalId);
  expect(app.data.anchorCycle!.cycle).toBe(1);
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="restart"]')!,
  );
  expect(app.data.anchorCycle!.cycle).toBe(2);
  expect(app.data.anchorCycle!.pending).toHaveLength(63);
});

it.each([0, 60])(
  "ends after the 64th correct answer with a %s-second timer and waits for explicit restart",
  async (seconds) => {
    const app = new App(document.getElementById("app")!);
    app.ready = true;
    Object.assign(app.data.settings, {
      strategy: "anchors",
      skills: ["color"],
      challengeSeconds: seconds,
    });
    await app.begin(false);
    const anchors: string[] = [];
    for (let n = 0; n < 64; n++) {
      anchors.push(app.q!.item.anchor);
      app.q!.entry = answer(app.q!.item);
      if (seconds) {
        await app.checkTimedAnswer();
        await vi.advanceTimersByTimeAsync(300);
      } else {
        await app.checkTimedAnswer();
        expect(app.q!.phase).toBe("answer");
        await app.submit();
        if (n < 63) await app.next();
      }
    }
    expect(new Set(anchors).size).toBe(64);
    expect(app.data.attempts).toHaveLength(64);
    expect(app.session!.itemIds).toHaveLength(64);
    expect(app.session!.ended).not.toBeNull();
    expect(app.screen).toBe("practice");
    expect(
      app.root.querySelector('[data-action="restart"]')!.textContent,
    ).toContain("Start another round");
    expect(app.root.querySelector(".last-round-report")).toBeNull();
    expect(app.autoAdvance).toBeNull();
    if (seconds) expect(app.session!.activeMs).toBeLessThan(app.limitMs);
    const finalId = app.q!.id;
    const duration = app.session!.activeMs;
    await vi.advanceTimersByTimeAsync(65000);
    app.tick();
    await app.next();
    expect(app.q!.id).toBe(finalId);
    expect(app.session!.activeMs).toBe(duration);
    expect(app.data.anchorCycle!.cycle).toBe(1);
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="restart"]')!,
    );
    expect(app.session!.ended).toBeNull();
    expect(app.session!.itemIds).toHaveLength(1);
    expect(app.session!.activeMs).toBe(0);
    expect(app.data.anchorCycle!.cycle).toBe(2);
  },
);

async function finalQuestion() {
  const app = new App(document.getElementById("app")!);
  app.ready = true;
  Object.assign(app.data.settings, {
    strategy: "anchors",
    skills: ["color"],
    challengeSeconds: 60,
  });
  await app.begin(false);
  app.data.anchorCycle!.pending = [app.data.anchorCycle!.pending.at(-1)!];
  await app.next();
  return app;
}

it("holds the final wrong answer for review and Finish round stays on the drill page", async () => {
  const app = await finalQuestion();
  app.q!.entry = [answer(app.q!.item)[0] === "light" ? "dark" : "light"];
  await app.checkTimedAnswer();
  await vi.advanceTimersByTimeAsync(1000);
  expect(app.session!.ended).toBeNull();
  expect(app.q!.lastAttempt!.result).toBe("incorrect");
  expect(app.root.querySelector('[data-action="continue"]')!.textContent).toBe(
    "Finish round",
  );
  const finalId = app.q!.id;
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="continue"]')!,
  );
  expect(app.session!.ended).not.toBeNull();
  expect(app.screen).toBe("practice");
  expect(app.q!.id).toBe(finalId);
  expect(app.data.anchorCycle!.cycle).toBe(1);
});

it("correcting the final answer ends the round without consuming another anchor", async () => {
  const app = await finalQuestion();
  await app.submit();
  expect(app.q!.lastAttempt!.result).toBe("incomplete");
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="retry"]')!,
  );
  app.q!.entry = answer(app.q!.item);
  await app.checkTimedAnswer();
  expect(app.session!.ended).not.toBeNull();
  expect(app.session!.itemIds).toHaveLength(2);
  expect(app.data.anchorCycle!.pending).toHaveLength(0);
  expect(app.data.anchorCycle!.cycle).toBe(1);
});

it("a failed final save cannot start another cycle or report the round finished", async () => {
  const app = await finalQuestion();
  vi.mocked(persist).mockRejectedValueOnce(new Error("disk full"));
  app.q!.entry = answer(app.q!.item);
  await app.checkTimedAnswer();
  expect(app.saveFailed).toBe(true);
  expect(app.session!.ended).toBeNull();
  await app.next();
  expect(app.data.anchorCycle!.cycle).toBe(1);
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="retry-save"]')!,
  );
  await app.click(
    app.root.querySelector<HTMLElement>('[data-action="continue"]')!,
  );
  expect(app.session!.ended).not.toBeNull();
});

it.each(["end", "timeout", "reopen"])(
  "a new round after %s starts all 64 again, never the unfinished remainder",
  async (reason) => {
    let app = new App(document.getElementById("app")!);
    app.ready = true;
    Object.assign(app.data.settings, {
      strategy: "anchors",
      skills: ["color"],
      challengeSeconds: 60,
    });
    await app.begin(false);
    const oldAnchors = [app.q!.item.anchor];
    for (let n = 0; n < 4; n++) {
      await app.submit("skip");
      await app.next();
      oldAnchors.push(app.q!.item.anchor);
    }
    expect(app.data.anchorCycle!.pending).toHaveLength(59);
    if (reason === "timeout") {
      app.session!.activeMs = app.limitMs;
      app.tick();
      await vi.waitFor(() => expect(app.session!.ended).not.toBeNull());
      expect(app.root.textContent).toContain("Time is up");
      expect(app.root.querySelector(".last-round-report")).toBeNull();
      expect(app.screen).toBe("practice");
    } else if (reason === "end") await app.end();
    if (reason === "reopen") {
      const data = JSON.parse(JSON.stringify(app.data));
      app = new App(document.getElementById("app")!);
      app.data = data;
      app.ready = true;
      app.render();
      await app.begin(false);
    } else
      await app.click(
        app.root.querySelector<HTMLElement>('[data-action="restart"]')!,
      );
    expect(app.data.anchorCycle!.pending).toHaveLength(63);
    expect(app.data.anchorCycle!.cycle).toBe(2);
    expect(app.session!.activeMs).toBe(0);
    expect(app.expired).toBe(false);
    const newAnchors: string[] = [];
    for (let n = 0; n < 64; n++) {
      newAnchors.push(app.q!.item.anchor);
      await app.submit("skip");
      if (n < 63) await app.next();
    }
    expect([...newAnchors].sort()).toEqual([...squares].sort());
    expect(oldAnchors.every((a) => newAnchors.includes(a))).toBe(true);
    expect(app.session!.itemIds).toHaveLength(64);
    expect(app.session!.ended).not.toBeNull();
  },
);
