import { invoke } from "@tauri-apps/api/core";
import { App } from "./app";
import { answer } from "./core/geometry";
import {
  load,
  validateBackup,
  restoreBackup,
  resetProgress,
} from "./platform/native";
export async function smoke(app: App) {
  const checks: string[] = [];
  const layout: Record<string, unknown> = {
    width: innerWidth,
    height: innerHeight,
  };
  const check = (condition: unknown, label: string) => {
    if (!condition) throw Error(label);
    checks.push(label);
  };
  const visible = (selector: string, root: ParentNode = app.root) => {
    const element = root.querySelector<HTMLElement>(selector);
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    layout[selector] = {
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      width: rect.width,
      height: rect.height,
    };
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= innerHeight + 1 &&
      rect.right <= innerWidth + 1
    );
  };
  try {
    const dimensions = await invoke<[number, number]>("fit_smoke_viewport", {
      viewportWidth: innerWidth,
      viewportHeight: innerHeight,
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    layout.width = innerWidth;
    layout.height = innerHeight;
    check(
      Math.abs(innerWidth - dimensions[0]) <= 2 &&
        Math.abs(innerHeight - dimensions[1]) <= 2,
      "Actual CSS viewport matches requested test dimensions",
    );
    check(
      app.ready && !app.saveFailed,
      "Packaged UI opened with native SQLite",
    );
    check(
      app.data.attempts.length === 0,
      "Isolated first launch has empty user storage",
    );
    check(
      app.data.settings.strategy === "sweep" &&
        Array.from(
          app.root.querySelector<HTMLSelectElement>("#strategy")!.options,
        )
          .map((o) => o.value)
          .join() === "sweep,balanced,neighbors,anchors",
      "Existing schedule order and default remain; no-repeat is available",
    );
    check(
      !app.root.querySelector<HTMLDetailsElement>("#advanced-settings")!.open,
      "Advanced settings start collapsed",
    );
    check(
      visible(".launch .board") &&
        visible(".launch-start") &&
        visible(".drill-choices") &&
        visible(".launch-timing") &&
        visible("#advanced-settings > summary"),
      "Setup board, drill choices, timing, Start and advanced disclosure fit viewport",
    );
    check(
      document.documentElement.scrollWidth <= innerWidth,
      "Setup has no horizontal overflow",
    );
    check(
      visible('[data-action="help"]') && visible('[data-theme="dark"]'),
      "Help and appearance buttons fit the setup header",
    );
    await invoke("render_smoke_preview", { name: "home-light" });
    await app.click(
      app.root.querySelector<HTMLElement>('[data-theme="dark"]')!,
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    await invoke("render_smoke_preview", { name: "home-dark" });
    check(
      visible(".launch .board") && visible(".launch-start"),
      "Dark setup keeps board and Start in view",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-theme="light"]')!,
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-timing="timed"]')!,
    );
    check(
      visible(".countdown-setting") && visible(".launch-start"),
      "Timed setup keeps countdown and Start in view",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-timing="untimed"]')!,
    );
    Object.assign(app.data.settings, {
      skills: ["diagonal"],
      anchor: "a1",
      order: "reverse",
      visibility: "visible",
    });
    app.render();
    await app.begin(false);
    for (const key of ["v", "h", "d"]) {
      app.root.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true }),
      );
      app.root.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "8",
          code: "Numpad8",
          location: 3,
          bubbles: true,
        }),
      );
      check(
        app.q!.entry.join() === `${key === "d" ? "d" : "h"}8`,
        `Windows ${key.toUpperCase()} shortcut selects ${key === "d" ? "d" : "h"}-file with numpad rank`,
      );
      app.root.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }),
      );
    }
    check(
      visible(".board"),
      "Entire practice board fits viewport without scrolling",
    );
    check(visible('[data-action="end"]'), "End drill remains visible");
    check(
      visible('[data-action="submit"]') && visible('[data-rank="8"]'),
      "Submit and coordinate controls fit viewport",
    );
    check(
      document.documentElement.scrollWidth <= innerWidth,
      "Practice has no horizontal overflow",
    );
    await invoke("render_smoke_preview", { name: "practice" });
    check(
      !app.root.querySelector("#remaining-time") &&
        !app.root.querySelector("#response-time"),
      "Untimed practice hides clocks",
    );
    await new Promise((resolve) => setTimeout(resolve, 1100));
    check(
      app.q!.responseMs === 0 && app.session!.activeMs === 0,
      "Untimed practice records no response or drill duration",
    );
    app.q!.entry = answer(app.q!.item);
    await app.submit();
    check(
      !app.saveFailed && app.q!.lastAttempt?.result === "correct",
      "Practice submission persisted through native bridge",
    );
    check(
      app.data.attempts[0].timed === false &&
        !app.data.attempts[0].timingValid &&
        !app.root.querySelector(".response-duration"),
      "Untimed feedback omits duration and speed samples",
    );
    const persisted = await load();
    check(
      persisted.data?.attempts.length === 1,
      "SQLite reload retains the attempt",
    );
    const retryQuestionId = app.q!.id;
    app.root.dispatchEvent(
      new KeyboardEvent("keydown", { key: "r", bubbles: true }),
    );
    check(
      app.q!.id === retryQuestionId &&
        app.q!.phase === "answer" &&
        app.q!.entry.length === 0,
      "Windows R shortcut retries the same question and clears its answer",
    );
    app.q!.entry = ["a1", "h8", "a2"];
    await app.submit();
    check(
      app.data.attempts[1].first === false &&
        app.data.attempts[0].result === "correct",
      "Retry preserves first attempt",
    );
    await app.end();
    check(
      !app.root.textContent!.includes("Active answer time"),
      "Untimed summary omits elapsed duration",
    );
    const text = JSON.stringify({
      format: "board-recall-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: app.data,
    });
    check(
      (await validateBackup(text)).attempts === 2,
      "Versioned export accepted by native validation",
    );
    const restored = await restoreBackup(text);
    app.data = restored.data;
    check(
      !("recovery" in restored) && restored.data.attempts.length === 2,
      "Manual restore loads the selected data without a recovery backup",
    );
    let rejected = false;
    try {
      await validateBackup('{"format":"bad"}');
    } catch {
      rejected = true;
    }
    check(rejected, "Malformed restore rejected");
    app.data.settings.challengeSeconds = 60;
    await app.begin(false);
    const questionId = app.q!.id;
    check(
      visible("#remaining-time") &&
        parseFloat(
          getComputedStyle(app.root.querySelector("#remaining-time")!).fontSize,
        ) >= 22,
      "Timed countdown is prominent and visible in the viewport",
    );
    const beforeClock = app.root.querySelector("#remaining-time")!.textContent;
    await new Promise((resolve) => setTimeout(resolve, 1250));
    layout.countdown = {
      before: beforeClock,
      after: app.root.querySelector("#remaining-time")!.textContent,
      activeMs: app.session!.activeMs,
    };
    check(
      app.root.querySelector("#remaining-time")!.textContent !== beforeClock &&
        app.session!.activeMs > 700,
      "Visible countdown ticks during timed answering",
    );
    await invoke("render_smoke_preview", { name: "practice" });
    check(
      visible(".board") &&
        visible('[data-action="end"]') &&
        visible('[data-action="submit"]'),
      "Timed drill keeps board and actions in view",
    );
    check(
      visible('[data-action="help"]'),
      "Help stays available during a drill",
    );
    app.openHelp();
    const help = document.querySelector<HTMLDialogElement>(".help-dialog")!;
    const helpContent = help.querySelector<HTMLElement>(".help-content")!;
    const pausedTime = app.session!.activeMs;
    check(
      help.matches(":modal") &&
        visible(".help-dialog", document) &&
        visible("[data-close-help]", help) &&
        app.q!.phase === "paused",
      "Offline Help opens as a viewport-fitting modal and pauses the question",
    );
    help
      .querySelector<HTMLAnchorElement>(
        'a[href="#help-rays-where-to-start-and-which-order-to-use"]',
      )!
      .click();
    await new Promise((resolve) => setTimeout(resolve, 400));
    check(
      help.textContent!.includes("e5, f6, g7, h8") &&
        help.textContent!.includes("h8, g7, f6, e5") &&
        visible("#help-rays-where-to-start-and-which-order-to-use", help) &&
        visible("[data-close-help]", help) &&
        helpContent.scrollWidth <= helpContent.clientWidth,
      "Ray order examples are bundled, topic links work, and Close stays visible",
    );
    await invoke("render_smoke_preview", { name: "help" });
    helpContent.scrollTop = helpContent.scrollHeight;
    check(
      visible("#help-coverage-details > summary", help) &&
        visible("[data-close-help]", help),
      "The end of the Help guide is reachable without covering Close",
    );
    check(
      app.session!.activeMs === pausedTime,
      "Help reading time is not charged to the drill",
    );
    help.querySelector<HTMLButtonElement>("[data-close-help]")!.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    check(
      !app.helpOpen &&
        !document.querySelector(".help-dialog") &&
        app.screen === "practice" &&
        app.q!.id === questionId &&
        app.q!.phase === "paused",
      "Closing Help returns to the same paused question",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="resume"]')!,
    );
    for (const square of answer(app.q!.item)) {
      await app.click(
        app.root.querySelector<HTMLElement>(`[data-file="${square[0]}"]`)!,
      );
      await app.click(
        app.root.querySelector<HTMLElement>(`[data-rank="${square[1]}"]`)!,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 900));
    check(
      app.q!.id !== questionId && app.q!.phase === "answer",
      "Completed correct timed entry advances without Submit",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="pause"]')!,
    );
    check(visible('[data-action="end"]'), "End drill is visible while paused");
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="end"]')!,
    );
    check(
      app.screen === "practice" &&
        !!app.session?.ended &&
        !app.root.querySelector(".last-round-report") &&
        visible(".board") &&
        visible('[data-action="restart"]'),
      "End stays on the drill page with board and restart visible",
    );
    await invoke("render_smoke_preview", { name: "practice" });
    const previous = app.session!.id;
    const frozen = app.session!.activeMs;
    await new Promise((resolve) => setTimeout(resolve, 1100));
    check(app.session!.activeMs === frozen, "Ended drill clock stays stopped");
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="restart"]')!,
    );
    check(
      app.screen === "practice" &&
        !app.session!.ended &&
        app.session!.id !== previous &&
        app.session!.activeMs < 500,
      "Restart begins a new round on the drill page with a fresh clock",
    );
    const wrong = answer(app.q!.item).map((s) => (s === "a1" ? "h8" : "a1"));
    const input = app.root.querySelector<HTMLInputElement>("#answer-text")!;
    input.value = wrong.join(" ");
    input.dispatchEvent(new Event("input"));
    await new Promise((resolve) => setTimeout(resolve, 900));
    check(
      app.q!.phase === "feedback" &&
        app.q!.lastAttempt?.result === "incorrect" &&
        app.autoAdvance === null,
      "Incorrect completed timed entry stays for review",
    );
    const continuedQuestionId = app.q!.id;
    app.root.dispatchEvent(
      new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }),
    );
    const continueDeadline = performance.now() + 5000;
    while (app.busy && performance.now() < continueDeadline)
      await new Promise((resolve) => setTimeout(resolve, 20));
    check(
      app.q!.id !== continuedQuestionId &&
        app.q!.phase === "answer" &&
        !app.busy,
      "Windows Spacebar shortcut continues to the next question",
    );
    await app.end();
    const latest = app.session!.id;
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="home"]')!,
    );
    const report =
      app.root.querySelector<HTMLDetailsElement>(".last-round-report");
    check(
      !!report &&
        !report.open &&
        report.dataset.sessionId === latest &&
        app.root.querySelector("main")!.lastElementChild === report,
      "Latest report is collapsed only at the bottom of setup",
    );
    Object.assign(app.data.settings, {
      skills: ["color"],
      visibility: "hidden",
      supporting: true,
      strategy: "sweep",
      anchor: "a1",
      challengeSeconds: 0,
    });
    app.screen = "home";
    app.render();
    await app.begin(false);
    const untimedColorId = app.q!.id;
    const colorAttempts = app.data.attempts.length;
    const pressColorKey = (key: string, repeat = false) => {
      const event = new KeyboardEvent("keydown", {
        key,
        repeat,
        bubbles: true,
        cancelable: true,
      });
      app.root.dispatchEvent(event);
      return event;
    };
    for (const [key, choice] of [
      ["l", "light"],
      ["D", "dark"],
      ["L", "light"],
      ["d", "dark"],
    ]) {
      const event = pressColorKey(key);
      check(
        event.defaultPrevented &&
          app.q!.entry.join() === choice &&
          app.root
            .querySelector(`[data-color="${choice}"]`)!
            .getAttribute("aria-pressed") === "true" &&
          app.q!.id === untimedColorId &&
          app.q!.phase === "answer" &&
          app.data.attempts.length === colorAttempts,
        `Windows ${key} selects ${choice} through the existing button without submitting untimed practice`,
      );
    }
    pressColorKey("L", true);
    check(
      app.q!.entry.join() === "dark" &&
        app.data.attempts.length === colorAttempts,
      "Held color shortcut does not change the selected answer",
    );
    await app.submit();
    check(
      app.q!.lastAttempt?.result === "correct" &&
        app.data.attempts.length === colorAttempts + 1,
      "Untimed keyboard color selection is graded only on Submit",
    );
    await app.end();
    for (const [anchor, key, expected] of [
      ["a2", "L", "light"],
      ["a1", "D", "dark"],
    ]) {
      Object.assign(app.data.settings, { anchor, challengeSeconds: 60 });
      await app.begin(false);
      const timedColorId = app.q!.id;
      const beforeCount = app.data.attempts.length;
      pressColorKey(key);
      const correctDeadline = performance.now() + 5000;
      while (
        (app.q!.id === timedColorId || app.busy) &&
        performance.now() < correctDeadline
      )
        await new Promise((resolve) => setTimeout(resolve, 20));
      check(
        app.q!.id !== timedColorId &&
          app.q!.phase === "answer" &&
          !app.busy &&
          app.data.attempts.length === beforeCount + 1 &&
          app.data.attempts.at(-1)?.result === "correct" &&
          app.data.attempts.at(-1)?.response.join() === expected,
        `Windows ${key} grades the correct timed color and advances automatically`,
      );
      const nextColorId = app.q!.id;
      pressColorKey(key, true);
      check(
        app.q!.entry.length === 0 &&
          app.q!.id === nextColorId &&
          app.data.attempts.length === beforeCount + 1,
        `Held ${key} cannot answer the next question after automatic advance`,
      );
      pressColorKey(expected === "light" ? "d" : "l");
      const wrongDeadline = performance.now() + 5000;
      while (
        (app.busy || app.q!.phase !== "feedback") &&
        performance.now() < wrongDeadline
      )
        await new Promise((resolve) => setTimeout(resolve, 20));
      await new Promise((resolve) => setTimeout(resolve, 350));
      check(
        app.q!.id === nextColorId &&
          app.q!.phase === "feedback" &&
          app.autoAdvance === null &&
          app.q!.lastAttempt?.result === "incorrect" &&
          app.data.attempts.length === beforeCount + 2,
        `Incorrect keyboard color answer stays on the same question for review (${expected} expected)`,
      );
      await app.end();
    }
    app.screen = "home";
    app.render();
    const settingsBeforeReset = JSON.stringify(app.data.settings);
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="dashboard"]')!,
    );
    check(
      !app.root.querySelector(".last-round-report"),
      "Coverage has no duplicate round report",
    );
    check(
      visible('[data-action="reset-coverage"]'),
      "Reset coverage is visible at the top of Coverage",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="reset-coverage"]')!,
    );
    check(
      app.data.attempts.length > 0 &&
        !!app.root.querySelector('[data-action="cancel-reset"]'),
      "Requesting reset preserves history until confirmed",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="cancel-reset"]')!,
    );
    check(
      app.data.attempts.length > 0,
      "Cancel reset leaves progress unchanged",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="reset-coverage"]')!,
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="confirm-reset"]')!,
    );
    const resetState = await load();
    check(
      resetState.data?.attempts.length === 0 &&
        Object.keys(resetState.data.progress).length === 0 &&
        resetState.data.sessions.length === 0 &&
        Object.keys(resetState.data.sweeps).length === 0,
      "Confirmed reset clears coverage, history, sessions and sweeps in SQLite",
    );
    check(
      JSON.stringify(resetState.data?.settings) === settingsBeforeReset &&
        !app.notice.includes("recovery"),
      "Reset keeps settings without a recovery-backup message",
    );
    Object.assign(app.data.settings, {
      skills: ["neighbor-color"],
      visibility: "visible",
      supporting: false,
      strategy: "neighbors",
      anchor: "a1",
      challengeSeconds: 0,
    });
    app.screen = "home";
    app.notice = "";
    app.render();
    const combinedOption = app.root.querySelector<HTMLInputElement>(
      'input[value="neighbor-color"]',
    )!;
    check(
      combinedOption.checked &&
        !combinedOption.disabled &&
        visible(".launch-start"),
      "Combined neighbor drill is selectable without supporting drills and keeps Start visible",
    );
    await app.begin(false);
    check(
      app.q!.item.skill === "neighbor-color" &&
        app.q!.item.visibility === "hidden" &&
        !app.root.querySelector(".board") &&
        !!app.root.querySelector(".board-placeholder"),
      "Combined neighbor drill always hides the board while retaining anchor and direction",
    );
    await invoke("render_smoke_preview", { name: "neighbor-color" });
    check(
      visible('[data-file="a"]') &&
        visible('[data-rank="8"]') &&
        visible('[data-color="light"]') &&
        visible('[data-color="dark"]') &&
        visible('[data-action="submit"]') &&
        visible('[data-action="end"]'),
      "Combined square and color controls, Submit and End fit the viewport",
    );
    const combinedAnswer = answer(app.q!.item);
    for (const [key, value] of [
      ["file", combinedAnswer[0][0]],
      ["rank", combinedAnswer[0][1]],
      ["color", combinedAnswer[1]],
    ]) {
      await app.click(
        app.root.querySelector<HTMLElement>(`[data-${key}="${value}"]`)!,
      );
    }
    check(
      app.q!.phase === "answer" && app.data.attempts.length === 0,
      "Untimed combined answer requires Submit even after both parts are entered",
    );
    await invoke("render_smoke_preview", { name: "neighbor-color" });
    await app.submit();
    const combinedState = await load();
    check(
      combinedState.data?.attempts[0].result === "correct" &&
        combinedState.data.attempts[0].response.join() ===
          combinedAnswer.join(),
      "Combined square and color persist together through native SQLite",
    );
    check(
      (
        await validateBackup(
          JSON.stringify({
            format: "board-recall-backup",
            version: 1,
            exportedAt: new Date().toISOString(),
            data: app.data,
          }),
        )
      ).attempts === 1,
      "Manual export validation accepts combined progress and settings",
    );
    await app.end();
    app.data.settings.challengeSeconds = 60;
    await app.begin(false);
    const combinedId = app.q!.id,
      timedAnswer = answer(app.q!.item);
    await app.click(
      app.root.querySelector<HTMLElement>(
        `[data-file="${timedAnswer[0][0]}"]`,
      )!,
    );
    await app.click(
      app.root.querySelector<HTMLElement>(
        `[data-rank="${timedAnswer[0][1]}"]`,
      )!,
    );
    check(
      app.q!.phase === "answer",
      "Timed combined drill waits for the color after the square",
    );
    await app.click(
      app.root.querySelector<HTMLElement>(
        `[data-color="${timedAnswer[1] === "light" ? "dark" : "light"}"]`,
      )!,
    );
    await new Promise((resolve) => setTimeout(resolve, 400));
    check(
      app.q!.id === combinedId &&
        app.q!.phase === "feedback" &&
        app.q!.lastAttempt?.result === "incorrect",
      "A correct square with a wrong color stays for review in timed mode",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="retry"]')!,
    );
    await app.click(
      app.root.querySelector<HTMLElement>(`[data-color="${timedAnswer[1]}"]`)!,
    );
    check(
      app.q!.phase === "answer",
      "Timed combined drill also waits for the square after the color",
    );
    await app.click(
      app.root.querySelector<HTMLElement>(
        `[data-file="${timedAnswer[0][0]}"]`,
      )!,
    );
    await app.click(
      app.root.querySelector<HTMLElement>(
        `[data-rank="${timedAnswer[0][1]}"]`,
      )!,
    );
    await new Promise((resolve) => setTimeout(resolve, 500));
    check(
      app.q!.id !== combinedId &&
        app.q!.phase === "answer" &&
        app.q!.colorChoice === null,
      "Timed combined drill advances only when both answers are correct",
    );
    await app.end();
    Object.assign(app.data.settings, {
      skills: ["neighbors-all"],
      anchor: "d4",
      strategy: "sweep",
      challengeSeconds: 0,
    });
    app.screen = "home";
    app.notice = "";
    app.render();
    const allOption = app.root.querySelector<HTMLInputElement>(
      'input[value="neighbors-all"]',
    )!;
    check(
      allOption.checked && !allOption.disabled && visible(".launch-start"),
      "All-neighbors-at-once option is available and setup Start stays visible",
    );
    await app.begin(false);
    check(
      app.q!.item.skill === "neighbors-all" &&
        !app.root.querySelector(".board,.direction") &&
        app.root.textContent!.includes("8 squares") &&
        app.root.textContent!.includes("Any order"),
      "All neighbors at once shows one anchor and count with the board hidden and no direction arrow",
    );
    const allAnswers = answer(app.q!.item).reverse();
    const beforeAll = app.data.attempts.length;
    const enterPair = async (pair: string) => {
      const [square, color] = pair.split(" ");
      for (const [key, value] of [
        ["file", square[0]],
        ["rank", square[1]],
        ["color", color],
      ])
        await app.click(
          app.root.querySelector<HTMLElement>(`[data-${key}="${value}"]`)!,
        );
    };
    for (const pair of allAnswers) await enterPair(pair);
    await invoke("render_smoke_preview", { name: "neighbors-all" });
    check(
      app.q!.phase === "answer" &&
        app.data.attempts.length === beforeAll &&
        app.root.querySelectorAll(".chip[data-edit]").length === 8,
      "Untimed all-neighbor set keeps all eight pairs editable until Submit",
    );
    check(
      visible('[data-edit="0"]') &&
        visible('[data-edit="7"]') &&
        visible('[data-color="dark"]') &&
        visible('[data-action="submit"]') &&
        visible('[data-action="end"]'),
      "All eight pair chips, color controls, Submit and End fit without page scrolling",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-theme="dark"]')!,
    );
    await invoke("render_smoke_preview", { name: "neighbors-all-dark" });
    check(
      visible('[data-edit="7"]') && visible('[data-action="submit"]'),
      "Dark mode keeps the all-neighbor answer controls in view",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-theme="light"]')!,
    );
    await app.submit();
    const allState = await load();
    check(
      allState.data?.attempts.at(-1)?.result === "correct" &&
        allState.data.attempts.at(-1)!.response.join() === allAnswers.join(),
      "Unordered eight-pair answer grades correctly and persists through native SQLite",
    );
    check(
      app.root.querySelectorAll(".square.path").length === 8 &&
        !app.root.querySelector(".anchor.path") &&
        [...app.root.querySelectorAll(".path-number")].every(
          (n) => n.textContent === "✓",
        ),
      "Correction highlights neighbors without numbering or including the anchor",
    );
    check(
      (
        await validateBackup(
          JSON.stringify({
            format: "board-recall-backup",
            version: 1,
            exportedAt: new Date().toISOString(),
            data: app.data,
          }),
        )
      ).attempts === app.data.attempts.length,
      "Manual export validation accepts eight-pair answers",
    );
    await app.end();
    app.data.settings.challengeSeconds = 60;
    await app.begin(false);
    const allId = app.q!.id;
    check(
      visible('[data-color="dark"]') && visible('[data-action="submit"]'),
      "Timed all-neighbor controls also fit the viewport",
    );
    for (const pair of allAnswers.slice(0, -1)) await enterPair(pair);
    const [lastSquare, lastColor] = allAnswers.at(-1)!.split(" ");
    await app.click(
      app.root.querySelector<HTMLElement>(`[data-file="${lastSquare[0]}"]`)!,
    );
    await app.click(
      app.root.querySelector<HTMLElement>(`[data-rank="${lastSquare[1]}"]`)!,
    );
    check(
      app.q!.phase === "answer",
      "Timed all-neighbor drill waits for the eighth color",
    );
    await app.click(
      app.root.querySelector<HTMLElement>(
        `[data-color="${lastColor === "dark" ? "light" : "dark"}"]`,
      )!,
    );
    await new Promise((resolve) => setTimeout(resolve, 400));
    check(
      app.q!.id === allId &&
        app.q!.lastAttempt?.result === "incorrect" &&
        app.q!.phase === "feedback",
      "One wrong color holds the entire all-neighbor answer for review",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="retry"]')!,
    );
    check(
      app.q!.entry.length === 0 && app.q!.entryColors.length === 0,
      "Retry clears every square and color in the all-neighbor answer",
    );
    for (const pair of allAnswers) await enterPair(pair);
    await new Promise((resolve) => setTimeout(resolve, 500));
    check(
      app.q!.id !== allId && app.q!.phase === "answer",
      "Timed all-neighbor drill advances after a complete correct set in arbitrary order",
    );
    await app.end();
    Object.assign(app.data.settings, {
      strategy: "anchors",
      skills: ["neighbors-all"],
      anchor: "d4",
      challengeSeconds: 60,
    });
    app.screen = "home";
    app.render();
    check(
      app.root.querySelector<HTMLSelectElement>("#strategy")!.value ===
        "anchors" &&
        app.root.querySelector<HTMLSelectElement>("#anchor")!.disabled,
      "No-repeat option uses all anchors while preserving the saved focus",
    );
    await app.begin(false);
    const anchors: string[] = [];
    for (let n = 0; n < 64; n++) {
      anchors.push(app.q!.item.anchor);
      if (n === 63) {
        const pairs = answer(app.q!.item);
        app.q!.entry = pairs.map((pair) => pair.split(" ")[0]);
        app.q!.entryColors = pairs.map(
          (pair) => pair.split(" ")[1] as "light" | "dark",
        );
        await app.checkTimedAnswer();
      } else await app.submit("skip");
      if (n < 63) await app.next();
    }
    check(
      new Set(anchors).size === 64 &&
        app.data.anchorCycle?.pending.length === 0,
      "No-repeat presents exactly 64 unique anchors within one round, including skipped anchors",
    );
    check(
      app.data.attempts.slice(-64, -1).every((a) => a.result === "skipped") &&
        app.data.attempts.at(-1)?.result === "correct",
      "Skipped anchors receive no tested credit and the final whole-set answer is graded correctly",
    );
    const finalQuestionId = app.q!.id;
    await new Promise((resolve) => setTimeout(resolve, 500));
    await app.next();
    check(
      !!app.session!.ended &&
        app.session!.activeMs < app.limitMs &&
        String(app.screen) === "practice" &&
        app.q!.id === finalQuestionId &&
        app.data.anchorCycle?.cycle === 1 &&
        app.autoAdvance === null,
      "Finishing all 64 ends No-repeat with time left and never schedules a 65th question",
    );
    check(
      visible('[data-action="restart"]') &&
        !app.root.querySelector(".last-round-report"),
      "Start another round is visible on the drill page after completing No-repeat",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="restart"]')!,
    );
    check(
      app.data.anchorCycle?.cycle === 2 &&
        !app.session!.ended &&
        app.session!.activeMs === 0,
      "Only explicit Start another round starts a fresh cycle and countdown",
    );
    for (let n = 0; n < 4; n++) {
      await app.submit("skip");
      await app.next();
    }
    app.session!.activeMs = app.limitMs;
    app.tick();
    // End sets the timestamp before saving and rendering the finished round.
    for (let n = 0; n < 100 && (!app.session!.ended || app.ending); n++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    check(
      !!app.session!.ended &&
        app.root.textContent!.includes("Time is up") &&
        visible('[data-action="restart"]'),
      "Running out of time ends No-repeat on the drill page",
    );
    await app.click(
      app.root.querySelector<HTMLElement>('[data-action="restart"]')!,
    );
    check(
      app.data.anchorCycle?.cycle === 3 &&
        app.data.anchorCycle.pending.length === 63 &&
        app.session!.itemIds.length === 1 &&
        app.session!.activeMs === 0,
      "Restart after time runs out resets all 64 anchors and the timer instead of resuming the failed round",
    );
    const cycleState = (await load()).data!;
    check(
      cycleState.anchorCycle?.pending.length === 63 &&
        cycleState.settings.anchor === "d4",
      "SQLite persists the no-repeat cycle and original anchor preference",
    );
    await validateBackup(
      JSON.stringify({
        format: "board-recall-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        data: cycleState,
      }),
    );
    check(
      true,
      "Manual export validation accepts the new schedule and saved anchor cycle",
    );
    await app.end();
    const resetCycle = await resetProgress();
    check(
      !resetCycle.data.anchorCycle &&
        resetCycle.data.settings.strategy === "anchors",
      "Explicit coverage reset clears the cycle and retains the chosen schedule",
    );
    await invoke("complete_smoke", {
      result: {
        passed: true,
        checks,
        edition: app.edition,
        userAgent: navigator.userAgent,
        layout,
      },
    });
  } catch (e) {
    await invoke("complete_smoke", {
      result: {
        passed: false,
        checks,
        layout,
        error: String(e),
        diagnostics: {
          appError: app.error,
          phase: app.q?.phase,
          saveFailed: app.saveFailed,
          busy: app.busy,
          result: app.q?.lastAttempt?.result,
          attemptCount: app.data.attempts.length,
        },
      },
    });
  }
}
