import { App } from "../src/app";
import { makeItem } from "../src/core/inventory";
import { newQuestion } from "../src/core/question-state";
import { answer, color } from "../src/core/geometry";
import type { Orientation, Skill, Visibility } from "../src/types";

interface FixtureConfig {
  width: number;
  height: number;
  scenario?: string;
  capture?: boolean;
}
declare global {
  interface Window {
    __BOARD_RECALL_LAYOUT__: FixtureConfig;
  }
}

const config = window.__BOARD_RECALL_LAYOUT__;
const app = new App(document.getElementById("app")!);
app.ready = true;
app.screen = "practice";
const baseline = document.getElementById("baseline-css") as HTMLStyleElement;
const current = document.getElementById("current-css") as HTMLStyleElement;
const failures: { scenario: string; check: string; details?: unknown }[] = [];
let checks = 0;
let scenarios = 0;
let scenario = "viewport";
let selected: unknown;
const counts: Record<string, number> = {};
const check = (ok: boolean, name: string, details?: unknown) => {
  checks++;
  counts[name] = (counts[name] ?? 0) + 1;
  if (!ok) failures.push({ scenario, check: name, details });
};
const rect = (element: Element) => {
  const r = element.getBoundingClientRect();
  return {
    x: r.x,
    y: r.y,
    width: r.width,
    height: r.height,
    right: r.right,
    bottom: r.bottom,
  };
};
const inViewport = (element: Element) => {
  const r = rect(element);
  return (
    r.width > 0 &&
    r.height > 0 &&
    r.x >= -0.75 &&
    r.y >= -0.75 &&
    r.right <= innerWidth + 0.75 &&
    r.bottom <= innerHeight + 0.75
  );
};
const selectors = [
  ".app-header",
  ".session-bar",
  ".board",
  ".board-placeholder",
  ".question-panel",
  ".question-panel h1",
  ".anchor-prompt",
  ".chips",
  ".partial",
  "[data-file]",
  "[data-rank]",
  "[data-color]",
  ".entry-actions",
  ".question-actions",
];
const snapshot = () =>
  Object.fromEntries(
    selectors.map((selector) => [
      selector,
      [...document.querySelectorAll(selector)].map((element) => ({
        ...rect(element),
        fontSize: parseFloat(getComputedStyle(element).fontSize),
      })),
    ]),
  );

function render(old: boolean) {
  baseline.disabled = !old;
  current.disabled = old;
  app.render();
  // The former DOM had two sibling pads, without the new grouping element.
  if (old) {
    document
      .querySelectorAll(
        ".question-heading,.answer-area,.answer-tools,.coordinate-pads",
      )
      .forEach((group) => group.replaceWith(...group.childNodes));
    if (app.edition === "Android") {
      const keyboard =
        document.querySelector<HTMLDetailsElement>(".keyboard-entry");
      if (keyboard)
        keyboard.open =
          innerWidth > 650 &&
          !(
            ["neighbor-color", "neighbors-all"].includes(
              app.q?.item.skill ?? "",
            ) && innerHeight <= 650
          );
    }
  }
  window.scrollTo(0, 0);
}

function androidChecks(before: ReturnType<typeof snapshot>) {
  check(
    document.documentElement.scrollHeight <= innerHeight + 1,
    "No vertical page scrolling",
    { scroll: document.documentElement.scrollHeight, viewport: innerHeight },
  );
  check(
    document.documentElement.scrollWidth <= innerWidth + 1,
    "No horizontal page scrolling",
    { scroll: document.documentElement.scrollWidth, viewport: innerWidth },
  );
  const controls = document.querySelectorAll(
    ".question-panel h1,.anchor-prompt,.chips,.chip,.partial,.keyboard-entry>summary," +
      "[data-file],[data-rank],[data-color],.entry-actions button,.question-actions button," +
      '[data-action="end"],[data-action="help"],.theme-buttons button,#remaining-time',
  );
  for (const element of controls) {
    check(inViewport(element), "Entry controls are visible without scrolling", {
      element: element.outerHTML.slice(0, 180),
      bounds: rect(element),
    });
  }
  const board = document.querySelector(".board");
  if (board) {
    const now = rect(board),
      old = before[".board"][0];
    check(inViewport(board), "Visible board fits viewport", now);
    check(
      !!old &&
        Math.abs(now.width - old.width) < 0.75 &&
        Math.abs(now.height - old.height) < 0.75,
      "Visible board dimensions are preserved",
      { before: old, after: now },
    );
  }
  for (const [selector, characters] of [
    ["[data-file]", "abcdefgh"],
    ["[data-rank]", "12345678"],
  ]) {
    const keys = [...document.querySelectorAll<HTMLButtonElement>(selector)];
    if (!keys.length) continue;
    check(
      keys.map((key) => key.textContent?.trim().toLowerCase()).join("") ===
        characters,
      "Pad character order is preserved",
      selector,
    );
    const boxes = keys.map(rect);
    check(
      boxes.length === 8 &&
        boxes.every(
          (box, index) =>
            Math.abs(box.x - boxes[Math.floor(index / 4) * 4].x) < 0.75 &&
            Math.abs(box.y - boxes[index % 4].y) < 0.75 &&
            (index % 4 === 0 || box.y >= boxes[index - 1].bottom - 0.75),
        ),
      "Each pad fills down four rows before its second column",
      { selector, boxes },
    );
    check(
      boxes[0].width > before[selector][0].width + 1,
      "Coordinate buttons are wider",
      { before: before[selector][0], after: boxes[0] },
    );
    check(
      parseFloat(getComputedStyle(keys[0]).fontSize) >
        before[selector][0].fontSize,
      "Coordinate labels are larger",
      {
        before: before[selector][0].fontSize,
        after: getComputedStyle(keys[0]).fontSize,
      },
    );
  }
  const letters = document.querySelector('[aria-label="File buttons"]');
  const numbers = document.querySelector('[aria-label="Rank buttons"]');
  if (letters && numbers) {
    const left = rect(letters),
      right = rect(numbers);
    check(
      left.right <= right.x + 0.75 && Math.abs(left.y - right.y) < 0.75,
      "Letters are left and numbers right",
      { left, right },
    );
    const colors = document.querySelector(".neighbor-color-answer");
    if (colors)
      check(
        rect(colors).y >= Math.max(left.bottom, right.bottom) - 0.75,
        "Light and Dark remain below the pads",
        { pads: left, colors: rect(colors) },
      );
  }
}

const skills: Skill[] = [
  "name",
  "color",
  "neighbor",
  "neighbor-color",
  "neighbors-all",
  "diagonal",
  "line",
];
check(
  innerWidth === config.width && innerHeight === config.height,
  "Exact CSS viewport",
  {
    requested: config,
    actual: { width: innerWidth, height: innerHeight },
  },
);
for (const edition of ["Android", "Windows installed", "Windows portable"]) {
  app.edition = edition;
  for (const cold of [false, true]) {
    for (const skill of skills) {
      if (cold && !["neighbor", "diagonal", "line"].includes(skill)) continue;
      const visibilities: Visibility[] = cold
        ? ["hidden"]
        : skill === "name"
          ? ["visible", "preview"]
          : ["color", "neighbor-color", "neighbors-all"].includes(skill)
            ? ["hidden"]
            : ["visible", "preview", "hidden"];
      for (const visibility of visibilities)
        for (const timed of cold ? [false] : [false, true]) {
          for (const orientation of ["white", "black"] as Orientation[]) {
            const states = [
              "empty",
              "filled",
              ...(visibility === "preview" ? ["preview"] : []),
              ...(visibility !== "visible"
                ? ["revealed", "revealed-filled"]
                : []),
            ];
            for (const state of states) {
              scenario = `${edition}/${cold ? "cold-" : ""}${skill}/${visibility}/${timed ? "timed" : "untimed"}/${orientation}/${state}`;
              if (config.scenario && config.scenario !== scenario) continue;
              scenarios++;
              const anchor = ["line", "diagonal"].includes(skill) ? "a1" : "d4";
              const direction = [
                "neighbor",
                "neighbor-color",
                "diagonal",
              ].includes(skill)
                ? "NE"
                : skill === "line"
                  ? "N"
                  : null;
              const item = makeItem(
                anchor,
                skill,
                direction,
                ["line", "diagonal"].includes(skill) ? "reverse" : null,
                skill === "color" ? null : orientation,
                visibility,
              );
              app.q = newQuestion(item, 2, timed);
              app.q.phase = state === "preview" ? "preview" : "answer";
              app.q.revealed = state.startsWith("revealed");
              app.q.assisted = app.q.revealed;
              if (state.includes("filled")) {
                if (skill === "color") app.q.colorChoice = color(anchor);
                else {
                  app.q.entry = (
                    skill === "neighbor-color"
                      ? answer(item).slice(0, 1)
                      : answer(item)
                  ).map((value) => value.split(" ")[0]);
                  if (skill === "neighbors-all") {
                    app.q.entryColors = app.q.entry.map((square) =>
                      color(square),
                    );
                    app.q.colorIndex = app.q.entry.length - 1;
                  }
                  if (skill === "neighbor-color")
                    app.q.colorChoice = color(app.q.entry[0]);
                  app.q.partial = "h";
                }
              }
              Object.assign(app.data.settings, {
                orientation,
                skills: [skill],
                visibility,
                theme: orientation === "white" ? "light" : "dark",
                challengeSeconds: timed ? 600 : 0,
              });
              app.session = {
                id: "layout-session",
                started: "2026-01-01T00:00:00Z",
                ended: null,
                activeMs: 8000,
                kind: cold ? "cold" : "practice",
                scope: app.scope(),
                itemIds: [item.id],
                timed,
              };
              app.limitMs = timed ? 600000 : 0;
              render(true);
              const before = snapshot();
              render(false);
              if (config.scenario) {
                selected = {
                  scenario,
                  before,
                  after: snapshot(),
                  scrollHeight: document.documentElement.scrollHeight,
                  elements: [
                    ...document.querySelectorAll(
                      "html,body,#app,.app-header,main,.session-bar,.practice-layout,.board-column,.question-panel,.question-panel>*,.question-heading>*,.answer-area>*,.answer-tools>*",
                    ),
                  ].map((element) => {
                    const style = getComputedStyle(element);
                    return {
                      tag: element.tagName,
                      class: element.className,
                      text: element.textContent?.trim().slice(0, 100),
                      ...rect(element),
                      display: style.display,
                      position: style.position,
                      margin: style.margin,
                      padding: style.padding,
                      gap: style.gap,
                      minHeight: style.minHeight,
                      maxHeight: style.maxHeight,
                      computedHeight: style.height,
                      flex: style.flex,
                      lineHeight: style.lineHeight,
                      fontSize: style.fontSize,
                      overflow: style.overflow,
                    };
                  }),
                };
              }
              if (edition === "Android") androidChecks(before);
              else {
                const after = snapshot();
                for (const selector of selectors)
                  check(
                    JSON.stringify(before[selector]) ===
                      JSON.stringify(after[selector]),
                    "Windows geometry and labels are unchanged",
                    {
                      selector,
                      before: before[selector],
                      after: after[selector],
                    },
                  );
              }
            }
          }
        }
    }
  }
}
check(scenarios > 0, "Requested scenarios were rendered", config.scenario);
window.parent.postMessage(
  {
    type: "board-recall-layout",
    viewport: config,
    scenarios,
    checks,
    counts,
    failures,
    selected,
  },
  "*",
);
