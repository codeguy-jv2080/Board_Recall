import type {
  AppData,
  Question,
  Item,
  Scope,
  SessionRecord,
  Skill,
} from "./types";
import { newData } from "./defaults";
import {
  load,
  persist,
  validateBackup,
  restoreBackup,
  resetProgress,
} from "./platform/native";
import { readBackup, writeBackup } from "./platform/files";
import { onBackground } from "./platform/lifecycle";
import { scoped } from "./core/inventory";
import {
  newQuestion,
  pause,
  resume,
  reveal,
  retry,
} from "./core/question-state";
import { advance, clockText, countdownText } from "./core/timers";
import {
  parseEntry,
  applyParsedEntry,
  chooseColor,
  selectedColor,
  canChooseColor,
  completeEntry,
  chooseFile,
  chooseRank,
  backspace,
  clearEntry,
  editChip,
} from "./core/answer-entry";
import { grade } from "./core/grading";
import { present, record } from "./core/coverage";
import {
  pickBalanced,
  pickNoRepeat,
  pickSweep,
  finishSweep,
  neighborRound,
} from "./core/scheduler";
import { coldSample } from "./core/cold-recall";
import { practice } from "./ui/practice";
import { home } from "./ui/home";
import { sessionBar } from "./ui/session-bar";
import { dashboard } from "./ui/dashboard";
import { lastRoundReport } from "./ui/session-summary";
import { backups } from "./ui/backup-restore";
import { esc, chips, entryHint, colorLabel } from "./ui/answer-controls";
import { showHelp } from "./ui/help";

export class App {
  data: AppData = newData();
  screen: "home" | "practice" | "dashboard" | "backups" = "home";
  q: Question | null = null;
  session: SessionRecord | null = null;
  edition = "";
  busy = false;
  error = "";
  notice = "";
  ready = false;
  expired = false;
  limitMs = 0;
  recent: string[] = [];
  turn = 0;
  queue: Item[] = [];
  coldIndex = 0;
  selectedAnchor: string | null = null;
  backupText = "";
  pendingBackup: { attempts: number; exportedAt: string } | null = null;
  lastTick = performance.now();
  saveFailed = false;
  autoAdvance: ReturnType<typeof setTimeout> | null = null;
  ending = false;
  backgrounded = false;
  renderedScreen = "";
  renderedQuestion = "";
  advancedOpen = false;
  pendingReset = false;
  setupNote = "";
  composing = false;
  helpOpen = false;
  constructor(public root: HTMLElement) {}
  async start() {
    this.root.innerHTML = '<main class="loading">Opening local storage…</main>';
    try {
      const r = await load();
      this.data = r.data ?? newData();
      this.edition = r.edition;
      for (const s of this.data.sessions)
        if (!s.ended) s.ended = new Date().toISOString();
      this.ready = true;
      await this.save();
      await onBackground(() => this.background());
      this.render();
      setInterval(() => this.tick(), 100);
      document.addEventListener("keydown", (e) => this.key(e));
    } catch (e) {
      this.root.innerHTML = `<main class="panel"><h1>Storage could not be opened</h1><p>${esc(e)}</p><p>No replacement database has been created. Preserve the data folder and resolve this error before practicing.</p></main>`;
    }
  }
  scope(): Scope {
    const s = this.data.settings;
    return {
      skills: s.skills.filter(
        (k) =>
          s.supporting ||
          ["neighbor", "neighbor-color", "neighbors-all", "diagonal"].includes(
            k,
          ),
      ),
      orientation: s.orientation,
      visibility: s.visibility,
      order: s.order,
      anchor: s.strategy === "anchors" ? "all" : s.anchor,
    };
  }
  async save() {
    for (const session of this.data.sessions)
      session.activeMs = Math.round(session.activeMs);
    this.busy = true;
    try {
      await persist(this.data);
      this.saveFailed = false;
      this.error = "";
      return true;
    } catch (e) {
      this.error = `Save failed: ${String(e)}. Practice is stopped until this is resolved. Your current answer remains in memory.`;
      this.saveFailed = true;
      if (this.q) pause(this.q);
      return false;
    } finally {
      this.busy = false;
    }
  }
  async begin(cold: boolean) {
    if (!(await this.readSettings())) return;
    const scope: Scope = cold
      ? {
          skills: ["neighbor", "diagonal", "line"],
          orientation: this.data.settings.orientation,
          visibility: "hidden",
          order: "both",
          anchor: "all",
        }
      : this.scope();
    if (!cold && !scoped(scope).length) {
      this.error =
        "No valid questions match these settings. Square naming requires Visible or Preview then hide.";
      this.render();
      return;
    }
    if (
      !cold &&
      this.data.settings.strategy === "neighbors" &&
      !scope.skills.some((skill) =>
        ["neighbor", "neighbor-color", "neighbors-all"].includes(skill),
      )
    ) {
      this.error =
        "All-neighbors rounds require Neighbor naming, Neighbor name + color, or All neighbors at once to be selected.";
      this.render();
      return;
    }
    this.session = {
      id: crypto.randomUUID(),
      started: new Date().toISOString(),
      ended: null,
      activeMs: 0,
      kind: cold ? "cold" : "practice",
      scope,
      itemIds: [],
      timed: !cold && this.data.settings.challengeSeconds > 0,
    };
    this.data.sessions.push(this.session);
    this.limitMs = cold ? 0 : this.data.settings.challengeSeconds * 1000;
    this.expired = false;
    this.composing = false;
    this.turn = 0;
    this.recent = [];
    this.queue = cold
      ? coldSample(this.data, scope.orientation, this.data.settings.coldCount)
      : [];
    this.coldIndex = 0;
    this.screen = "practice";
    await this.next();
  }
  noRepeatComplete() {
    return (
      this.session?.kind === "practice" &&
      this.data.settings.strategy === "anchors" &&
      this.session.itemIds.length > 0 &&
      this.data.anchorCycle?.pending.length === 0
    );
  }
  async next() {
    this.cancelAutoAdvance();
    this.backgrounded = false;
    if (
      !this.session ||
      this.session.ended ||
      this.busy ||
      this.saveFailed ||
      this.ending
    )
      return;
    if (this.expired || this.noRepeatComplete()) {
      await this.end();
      return;
    }
    let item: Item | null = null;
    if (this.session.kind === "cold") {
      item = this.queue[this.coldIndex++] ?? null;
      if (!item) {
        await this.end();
        return;
      }
    } else {
      const scope = this.scope();
      this.session.scope = scope;
      const items = scoped(scope);
      if (this.data.settings.strategy === "anchors")
        item = pickNoRepeat(
          this.data,
          items,
          this.session.itemIds.length === 0,
        );
      else if (this.data.settings.strategy === "sweep")
        item = pickSweep(this.data, items, scope, this.recent, this.turn);
      else if (this.data.settings.strategy === "neighbors") {
        if (!this.queue.length)
          this.queue = neighborRound(
            items,
            scope.anchor === "all"
              ? pickBalanced(
                  this.data,
                  items.filter((i) =>
                    ["neighbor", "neighbor-color", "neighbors-all"].includes(
                      i.skill,
                    ),
                  ),
                  this.recent,
                  this.turn,
                )?.anchor
              : scope.anchor,
          );
        item = this.queue.shift() ?? null;
      } else item = pickBalanced(this.data, items, this.recent, this.turn);
    }
    if (!item) {
      this.notice = "No valid items remain in this scope.";
      await this.end();
      return;
    }
    this.q = newQuestion(
      item,
      this.data.settings.previewSeconds,
      this.limitMs > 0,
    );
    present(this.data, item);
    this.session.itemIds.push(item.id);
    this.recent.push(item.id);
    this.turn++;
    this.lastTick = performance.now();
    await this.save();
    this.lastTick = performance.now();
    this.render();
  }
  async submit(cause: "submit" | "expiry" | "skip" = "submit") {
    if (
      !this.q ||
      !this.session ||
      this.session.ended ||
      this.busy ||
      this.saveFailed
    )
      return;
    if (cause === "submit") this.backgrounded = false;
    this.syncTime();
    if (
      cause === "submit" &&
      this.limitMs > 0 &&
      this.session.activeMs >= this.limitMs
    ) {
      this.expired = true;
      cause = "expiry";
    }
    const a = grade(this.q, this.session.id, cause);
    if (!a) return;
    record(this.data, a);
    if (this.data.settings.strategy === "sweep" && a.result !== "skipped")
      finishSweep(this.data, this.session.scope, a.itemId);
    const saved = await this.save();
    if (
      saved &&
      !this.ending &&
      ((cause === "expiry" &&
        this.session.kind === "practice" &&
        this.data.settings.strategy === "anchors") ||
        (!this.helpOpen &&
          !this.backgrounded &&
          this.noRepeatComplete() &&
          (a.result === "correct" || a.result === "skipped")))
    ) {
      await this.end();
      return;
    }
    if (
      saved &&
      !this.helpOpen &&
      !this.backgrounded &&
      this.limitMs > 0 &&
      !this.expired &&
      cause === "submit" &&
      a.result === "correct"
    ) {
      const questionId = this.q.id;
      this.autoAdvance = setTimeout(() => {
        this.autoAdvance = null;
        if (
          this.screen === "practice" &&
          this.q?.id === questionId &&
          this.q.phase === "feedback" &&
          !this.busy &&
          !this.saveFailed &&
          !this.session?.ended &&
          !this.ending &&
          !this.helpOpen &&
          !this.backgrounded
        )
          void this.next();
      }, 250);
    }
    this.render();
  }
  async checkTimedAnswer() {
    if (
      !this.q ||
      !this.session ||
      this.session.ended ||
      this.screen !== "practice" ||
      this.session.kind !== "practice" ||
      this.limitMs <= 0 ||
      this.busy ||
      this.saveFailed ||
      this.ending ||
      this.helpOpen ||
      this.composing
    )
      return;
    if (completeEntry(this.q)) await this.submit();
  }
  cancelAutoAdvance() {
    if (this.autoAdvance !== null) clearTimeout(this.autoAdvance);
    this.autoAdvance = null;
  }
  openHelp() {
    if (this.helpOpen) return;
    this.syncTime();
    this.cancelAutoAdvance();
    // Like backgrounding, Help also cancels advance from a save still in flight.
    this.backgrounded = true;
    const scrollY = window.scrollY;
    if (this.screen === "practice" && this.q && !this.session?.ended) {
      pause(this.q);
      this.render();
    }
    this.helpOpen = true;
    showHelp(
      () => {
        this.helpOpen = false;
        this.lastTick = performance.now();
        this.root
          .querySelector<HTMLButtonElement>('[data-action="help"]')
          ?.focus({ preventScroll: true });
        window.scrollTo(0, scrollY);
      },
      this.screen === "practice" &&
        this.q?.phase === "paused" &&
        !this.session?.ended,
    );
  }
  async end() {
    if (!this.session || this.session.ended || this.busy || this.ending) return;
    this.ending = true;
    this.cancelAutoAdvance();
    this.syncTime();
    try {
      if (this.q?.phase === "paused")
        resume(this.q, this.data.settings.previewSeconds);
      if (this.q && ["answer", "preview"].includes(this.q.phase))
        await this.submit("skip");
      if (this.saveFailed) return;
      this.session.ended = new Date().toISOString();
      if (!(await this.save())) {
        this.session.ended = null;
        this.render();
        return;
      }
      this.composing = false;
      this.notice = "";
      this.render();
    } finally {
      this.ending = false;
    }
  }
  syncTime() {
    const now = performance.now(),
      delta = now - this.lastTick;
    this.lastTick = now;
    if (
      !this.q ||
      !this.session ||
      this.session.ended ||
      this.screen !== "practice" ||
      this.helpOpen ||
      this.busy ||
      this.saveFailed
    )
      return;
    if (delta > 2000) {
      pause(this.q);
      this.render();
      return;
    }
    const phase = this.q.phase;
    const remaining = this.limitMs
      ? Math.max(0, this.limitMs - this.session.activeMs)
      : Infinity;
    this.session.activeMs += advance(this.q, Math.min(delta, remaining));
    if (phase !== this.q.phase) this.render();
  }
  tick() {
    this.syncTime();
    if (
      !this.q ||
      !this.session ||
      this.session.ended ||
      this.helpOpen ||
      this.screen !== "practice"
    )
      return;
    if (
      this.limitMs &&
      this.session.activeMs >= this.limitMs &&
      !this.expired &&
      this.q.phase === "answer" &&
      !this.busy
    ) {
      this.expired = true;
      void this.submit("expiry");
      return;
    }
    const timer = this.root.querySelector("#session-time");
    if (timer) timer.textContent = clockText(this.session.activeMs);
    const response = this.root.querySelector("#response-time");
    if (response) response.textContent = clockText(this.q.responseMs);
    const remaining = this.root.querySelector("#remaining-time");
    if (remaining)
      remaining.textContent = countdownText(
        this.limitMs - this.session.activeMs,
      );
    void this.checkTimedAnswer();
    const preview = this.root.querySelector("#preview-time");
    if (preview)
      preview.textContent = `${Math.ceil(this.q.previewLeft / 1000)} s`;
  }
  background() {
    this.backgrounded = true;
    if (this.autoAdvance !== null) {
      this.cancelAutoAdvance();
      this.render();
    }
    if (
      this.q &&
      !this.session?.ended &&
      this.screen === "practice" &&
      ["preview", "answer"].includes(this.q.phase)
    ) {
      this.syncTime();
      pause(this.q);
      this.render();
      if (!this.busy) void this.save().then(() => this.render());
    }
  }
  key(e: KeyboardEvent) {
    if (
      this.helpOpen ||
      !this.q ||
      this.session?.ended ||
      this.busy ||
      this.saveFailed ||
      this.screen !== "practice" ||
      (e.target as HTMLElement)?.matches("input,textarea,select") ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    let k = e.key.toLowerCase();
    const windows = ["Windows installed", "Windows portable"].includes(
      this.edition,
    );
    if (windows && this.q.phase === "feedback" && (k === " " || k === "r")) {
      const button = this.root.querySelector<HTMLButtonElement>(
        `[data-action="${k === " " ? "continue" : "retry"}"]`,
      );
      if (button && !button.disabled) {
        e.preventDefault();
        if (!e.repeat) void this.click(button);
      }
      return;
    }
    if (this.q.phase !== "answer") return;
    if (windows && this.q.item.skill === "color" && (k === "l" || k === "d")) {
      const button = this.root.querySelector<HTMLButtonElement>(
        `[data-color="${k === "l" ? "light" : "dark"}"]`,
      );
      if (button && !button.disabled) {
        e.preventDefault();
        if (!e.repeat) void this.click(button);
      }
      return;
    }
    if (k === "v" && windows) k = "h";
    if (/^[a-h]$/.test(k) && this.q.item.skill !== "color") {
      chooseFile(this.q, k);
      e.preventDefault();
      this.refreshEntry();
    } else if (/^[1-8]$/.test(k) && this.q.item.skill !== "color") {
      chooseRank(this.q, k);
      e.preventDefault();
      this.refreshEntry();
    } else if (k === "backspace") {
      backspace(this.q);
      e.preventDefault();
      this.refreshEntry();
    }
  }
  refreshEntry(check = true) {
    if (!this.q) return;
    const input = this.root.querySelector<HTMLInputElement>("#answer-text");
    if (input && document.activeElement !== input)
      input.value = [
        ...this.q.entry,
        ...(this.q.partial ? [this.q.partial] : []),
      ].join(" ");
    const c = this.root.querySelector("#chips");
    if (c) c.innerHTML = chips(this.q);
    const p = this.root.querySelector("#partial");
    if (p) p.textContent = entryHint(this.q);
    this.root
      .querySelectorAll<HTMLButtonElement>("[data-file]")
      .forEach((b) =>
        b.classList.toggle("selected", b.dataset.file === this.q?.partial),
      );
    this.refreshColorChoice();
    if (check) void this.checkTimedAnswer();
  }
  refreshColorChoice() {
    if (!this.q) return;
    const selected = selectedColor(this.q);
    const label = this.root.querySelector("#neighbor-color-label");
    if (label) label.textContent = colorLabel(this.q);
    this.root
      .querySelectorAll<HTMLButtonElement>("[data-color]")
      .forEach((button) => {
        const pressed = button.dataset.color === selected;
        button.classList.toggle("selected", pressed);
        button.setAttribute("aria-pressed", String(pressed));
        button.disabled = !canChooseColor(this.q!);
      });
  }
  async readSettings() {
    const get = (id: string) =>
      this.root.querySelector<HTMLInputElement>(`#${id}`)?.value;
    if (!get("orientation")) return true;
    const s = this.data.settings;
    const chosen = Array.from(
      this.root.querySelectorAll<HTMLInputElement>("input[name=skill]:checked"),
    ).map((e) => e.value as Skill);
    if (!chosen.length) {
      this.error = "Select at least one practice mode.";
      this.render();
      return false;
    }
    const seconds = Number(get("previewSeconds")),
      minutes =
        get("timingMode") === "timed" ? Number(get("challengeMinutes")) : 0;
    if (
      !Number.isFinite(seconds) ||
      seconds < 0.5 ||
      seconds > 30 ||
      !Number.isFinite(minutes) ||
      (get("timingMode") === "timed" && minutes < 0.1) ||
      minutes > 1440
    ) {
      this.error =
        "Preview must be 0.5–30 seconds; timed drills must be 0.1–1440 minutes.";
      this.render();
      return false;
    }
    s.skills = chosen;
    s.orientation = get("orientation") as typeof s.orientation;
    s.visibility = get("visibility") as typeof s.visibility;
    s.order = get("order") as typeof s.order;
    if (!this.root.querySelector<HTMLSelectElement>("#anchor")?.disabled)
      s.anchor = get("anchor")!;
    s.strategy = get("strategy") as typeof s.strategy;
    s.previewSeconds = seconds;
    s.challengeSeconds = Math.round(minutes * 60);
    return this.save();
  }
  render() {
    if (!this.ready) return;
    document.documentElement.dataset.theme = this.data.settings.theme;
    document.documentElement.dataset.platform =
      this.edition === "Android" ? "android" : "windows";
    const active = this.screen === "practice" && !this.session?.ended;
    const scrollToStart =
      this.renderedScreen !== this.screen ||
      this.renderedQuestion !== (this.q?.id ?? "");
    this.renderedScreen = this.screen;
    this.renderedQuestion = this.q?.id ?? "";
    document.documentElement.dataset.screen = this.screen;
    document.documentElement.dataset.timed = String(
      this.screen === "practice" && this.limitMs > 0,
    );
    this.root.innerHTML = `<header class="app-header"><div class="brand"><span class="brand-mark" aria-hidden="true">▦</span><div><strong>Board Recall</strong><small>Know the board by heart.</small></div></div><nav aria-label="Main navigation"><button data-action="home" ${active ? "disabled" : ""} class="${this.screen === "home" ? "selected" : ""}">Practice</button><button data-action="dashboard" ${active ? "disabled" : ""} class="${this.screen === "dashboard" ? "selected" : ""}">Coverage</button><button data-action="backups" ${active ? "disabled" : ""} class="${this.screen === "backups" ? "selected" : ""}">Backups</button></nav><div class="header-actions"><button type="button" data-action="help" aria-haspopup="dialog">Help</button><div class="theme-buttons" aria-label="Appearance"><button data-theme="light" aria-pressed="${this.data.settings.theme === "light"}">Light</button><button data-theme="dark" aria-pressed="${this.data.settings.theme === "dark"}">Dark</button></div></div></header><main>${this.error ? `<div class="error" role="alert">${esc(this.error)}${this.saveFailed ? '<button data-action="retry-save">Retry save</button>' : ""}</div>` : ""}${this.notice ? `<p class="notice" role="status">${esc(this.notice)}</p>` : ""}${this.screen === "home" ? home(this.data.settings, this.advancedOpen, this.setupNote) + lastRoundReport(this.data) : this.screen === "practice" && this.q && this.session ? `${sessionBar(this.session, this.q, this.limitMs, this.data.settings.orientation)}${this.expired && !this.session.ended ? '<p class="notice">Time is up. Your entry has been frozen and graded.</p>' : ""}${practice(this.q, this.data.settings.orientation, this.session.kind === "cold", this.autoAdvance !== null, !!this.session.ended, this.session.kind === "practice" && this.data.settings.strategy === "anchors" ? (this.expired ? "time-up" : this.noRepeatComplete() ? "complete" : null) : null)}` : this.screen === "dashboard" ? dashboard(this.data, this.scope(), this.selectedAnchor, this.pendingReset) : this.screen === "backups" ? backups(this.pendingBackup) : ""}</main><footer><span>Local & offline · ${esc(this.edition)}</span><span>${this.busy ? "Saving…" : this.saveFailed ? "Save needs attention" : "Progress saved locally"} · v1.0.10</span></footer>`;
    if (scrollToStart) window.scrollTo(0, 0);
    const keyboard =
      this.root.querySelector<HTMLDetailsElement>(".keyboard-entry");
    if (keyboard)
      keyboard.open =
        this.edition !== "Android" &&
        window.innerWidth > 650 &&
        !(
          ["neighbor-color", "neighbors-all"].includes(
            this.q?.item.skill ?? "",
          ) && window.innerHeight <= 650
        );
    if (this.noRepeatComplete() && !this.session?.ended) {
      const finish = this.root.querySelector<HTMLButtonElement>(
        '[data-action="continue"]',
      );
      if (finish) finish.textContent = "Finish round";
    }
    if (this.expired) {
      const retryButton = this.root.querySelector<HTMLButtonElement>(
        "[data-action=retry]",
      );
      if (retryButton) retryButton.disabled = true;
      const nextButton = this.root.querySelector<HTMLButtonElement>(
        '[data-action="continue"]',
      );
      if (nextButton) {
        nextButton.dataset.action = "restart";
        nextButton.textContent = "Start another round";
      }
    }
    this.root.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("button");
      if (!b || (b as HTMLButtonElement).disabled) return;
      void this.click(b);
    };
    const input = this.root.querySelector<HTMLInputElement>("#answer-text");
    if (input)
      input.onkeydown = (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          void this.submit();
        }
      };
    if (input) {
      input.addEventListener("compositionstart", () => {
        this.composing = true;
      });
      input.addEventListener("compositionend", () => {
        this.composing = false;
        void this.checkTimedAnswer();
      });
    }
    if (input)
      input.oninput = () => {
        if (!this.q || this.q.phase !== "answer") return;
        const p = parseEntry(input.value);
        applyParsedEntry(this.q, p);
        this.refreshEntry();
      };
    const next =
      this.root.querySelector<HTMLSelectElement>("#next-orientation");
    if (next)
      next.onchange = () => {
        this.data.settings.orientation = next.value as "white" | "black";
        this.queue = [];
        void this.save().then(() => this.render());
      };
    const advanced =
      this.root.querySelector<HTMLDetailsElement>("#advanced-settings");
    if (advanced)
      advanced.ontoggle = () => {
        this.advancedOpen = advanced.open;
      };
    const supporting = this.root.querySelector<HTMLInputElement>("#supporting");
    if (supporting)
      supporting.onchange = () => {
        this.data.settings.supporting = supporting.checked;
        if (!supporting.checked) {
          this.root
            .querySelectorAll<HTMLInputElement>('input[name="skill"]')
            .forEach((input) => {
              if (
                ![
                  "neighbor",
                  "neighbor-color",
                  "neighbors-all",
                  "diagonal",
                ].includes(input.value)
              )
                input.checked = false;
            });
          if (!this.root.querySelector('input[name="skill"]:checked'))
            this.root.querySelector<HTMLInputElement>(
              'input[value="neighbor"]',
            )!.checked = true;
        }
        void this.readSettings().then(() => this.render());
      };
    const controls = this.root.querySelectorAll<
      HTMLSelectElement | HTMLInputElement
    >(".launch select,.launch input:not(#supporting):not([type=hidden])");
    controls.forEach((c) =>
      c.addEventListener("change", () => {
        if (c.id === "timingMode") {
          const duration =
            this.root.querySelector<HTMLElement>(".countdown-setting");
          if (duration) duration.hidden = c.value !== "timed";
        }
        void this.readSettings().then(() => {
          this.render();
        });
      }),
    );
  }
  async click(b: HTMLElement) {
    if (b.dataset.action === "help") {
      this.openHelp();
      return;
    }
    if (this.helpOpen) return;
    if (this.busy) return;
    const d = b.dataset;
    if (d.theme) {
      this.data.settings.theme = d.theme as "light" | "dark";
      await this.save();
      this.render();
      return;
    }
    if (d.anchorDetail) {
      this.selectedAnchor = d.anchorDetail;
      this.render();
      return;
    }
    if (this.saveFailed && d.action !== "retry-save") return;
    if (this.screen === "home" && (d.preset || d.view || d.timing)) {
      if (!(await this.readSettings())) return;
      const s = this.data.settings;
      this.setupNote = "";
      if (d.preset && ["name", "neighbor", "diagonal"].includes(d.preset)) {
        s.skills = [d.preset as Skill];
        if (d.preset === "name") {
          s.supporting = true;
          if (s.visibility === "hidden") {
            s.visibility = "visible";
            this.setupNote =
              "Squares use a visible board. Preview is available in Advanced settings.";
          }
        }
        if (d.preset !== "neighbor" && s.strategy === "neighbors") {
          s.strategy = "sweep";
          this.setupNote = "Coverage Sweep selected for this drill.";
        }
      }
      if (d.view === "white" || d.view === "black") s.orientation = d.view;
      if (d.timing)
        s.challengeSeconds =
          d.timing === "timed"
            ? Math.round(
                Number(
                  this.root.querySelector<HTMLInputElement>(
                    "#challengeMinutes",
                  )!.value,
                ) * 60,
              )
            : 0;
      await this.save();
      this.render();
      return;
    }
    if (this.q?.phase === "answer") {
      if (d.file) {
        chooseFile(this.q, d.file);
        this.refreshEntry();
        return;
      }
      if (d.rank) {
        chooseRank(this.q, d.rank);
        this.refreshEntry();
        return;
      }
      if (d.edit !== undefined) {
        editChip(this.q, Number(d.edit));
        this.refreshEntry();
        return;
      }
      if (d.color === "light" || d.color === "dark") {
        chooseColor(this.q, d.color);
        this.refreshEntry(false);
        await this.checkTimedAnswer();
        return;
      }
    }
    switch (d.action) {
      case "reset-coverage":
        if (this.screen !== "dashboard") return;
        this.pendingReset = true;
        this.render();
        break;
      case "cancel-reset":
        this.pendingReset = false;
        this.render();
        break;
      case "confirm-reset":
        if (!this.pendingReset || this.screen !== "dashboard") return;
        this.busy = true;
        try {
          const result = await resetProgress();
          this.data = result.data;
          this.session = null;
          this.q = null;
          this.selectedAnchor = null;
          this.pendingReset = false;
          this.notice = "Coverage and practice history reset. Settings kept.";
          this.error = "";
        } catch (error) {
          this.error = `Reset failed: ${error}. Existing progress was not replaced.`;
        } finally {
          this.busy = false;
        }
        this.render();
        break;
      case "home":
        this.pendingReset = false;
        this.screen = "home";
        this.notice = "";
        this.render();
        break;
      case "dashboard":
        this.screen = "dashboard";
        this.render();
        break;
      case "backups":
        this.pendingReset = false;
        this.screen = "backups";
        this.render();
        break;
      case "restart": {
        const cold = this.session?.kind === "cold";
        if (this.session && !this.session.ended) await this.end();
        if (this.saveFailed || !this.session?.ended) return;
        await this.begin(cold);
        break;
      }
      case "begin":
        await this.begin(false);
        break;
      case "cold":
        await this.begin(true);
        break;
      case "submit":
        await this.submit();
        break;
      case "skip":
        await this.submit("skip");
        break;
      case "continue":
        await this.next();
        break;
      case "end":
        await this.end();
        break;
      case "backspace":
        if (this.q) backspace(this.q);
        this.refreshEntry();
        break;
      case "clear":
        if (this.q) clearEntry(this.q);
        this.refreshEntry();
        break;
      case "reveal":
        if (this.q) reveal(this.q);
        this.render();
        break;
      case "pause":
        this.syncTime();
        if (this.q) pause(this.q);
        await this.save();
        this.render();
        break;
      case "resume":
        if (this.q) resume(this.q, this.data.settings.previewSeconds);
        this.lastTick = performance.now();
        this.render();
        break;
      case "retry":
        if (this.q && !this.expired) {
          this.cancelAutoAdvance();
          retry(this.q, this.data.settings.previewSeconds);
          this.lastTick = performance.now();
          this.render();
        }
        break;
      case "retry-save":
        await this.save();
        this.render();
        break;
      case "export":
        try {
          const ok = await writeBackup(
            JSON.stringify(
              {
                format: "board-recall-backup",
                version: 1,
                exportedAt: new Date().toISOString(),
                data: this.data,
              },
              null,
              2,
            ),
          );
          if (ok) this.notice = "Backup exported.";
        } catch (e) {
          this.error = `Export failed: ${e}`;
        }
        this.render();
        break;
      case "import":
        try {
          const text = await readBackup();
          if (text) {
            this.pendingBackup = await validateBackup(text);
            this.backupText = text;
          }
        } catch (e) {
          this.error = `Restore rejected: ${e}`;
          this.pendingBackup = null;
          this.backupText = "";
        }
        this.render();
        break;
      case "cancel-restore":
        this.pendingBackup = null;
        this.backupText = "";
        this.render();
        break;
      case "confirm-restore":
        if (!this.pendingBackup) return;
        try {
          const r = await restoreBackup(this.backupText);
          this.data = r.data;
          this.notice = "Progress restored.";
          this.pendingBackup = null;
          this.backupText = "";
          this.error = "";
        } catch (e) {
          this.error = `Restore failed: ${e}. Previous progress is preserved unless replacement already completed.`;
        }
        this.render();
        break;
    }
  }
}
