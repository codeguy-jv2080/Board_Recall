import type { Settings, Skill } from "../types";
import { board } from "./board";
import { settings } from "./settings";
import { esc } from "./answer-controls";

const names: Record<Skill, string> = {
  name: "Squares",
  neighbor: "Neighbors",
  "neighbor-color": "Neighbors + color",
  "neighbors-all": "All neighbors at once",
  diagonal: "Diagonals",
  color: "Colors",
  line: "Ranks & files",
};
function icon(skill: Skill) {
  const marked =
    skill === "name" ? [4] : skill === "neighbor" ? [1, 3, 4, 5, 7] : [2, 4, 6];
  return `<svg viewBox="0 0 36 36" aria-hidden="true" focusable="false">${Array.from({ length: 9 }, (_, n) => `<rect x="${2 + (n % 3) * 11}" y="${2 + Math.floor(n / 3) * 11}" width="9" height="9" rx="1.5" fill="${marked.includes(n) ? "currentColor" : "none"}" stroke="currentColor" opacity="${marked.includes(n) ? 1 : 0.28}"/>`).join("")}</svg>`;
}
export function home(s: Settings, advancedOpen = false, note = "") {
  const skills = s.skills.filter(
    (k) =>
      s.supporting ||
      k === "neighbor" ||
      k === "neighbor-color" ||
      k === "neighbors-all" ||
      k === "diagonal",
  );
  const selected = skills.length === 1 ? skills[0] : null;
  const title = selected ? names[selected] : "Mixed drill";
  return `<section class="launch">
    <div class="launch-title"><h1>Know the board.</h1><p>Choose a drill. Make every square familiar.</p></div>
    <div class="launch-grid">
      <div class="launch-board">
        <div class="launch-board-top"><span>Your board</span><div class="segmented view-switch" role="group" aria-label="Board perspective"><button data-view="white" aria-pressed="${s.orientation === "white"}">White</button><button data-view="black" aria-pressed="${s.orientation === "black"}">Black</button></div></div>
        <div class="board-frame">${board(null, s.orientation)}</div>
        <p class="launch-board-caption">64 squares. A clearer picture with every session.</p>
      </div>
      <div class="launch-options">
        <h2 class="drill-heading">Choose your drill</h2>
        <div class="drill-choices" role="group" aria-label="Drill choices">${(["name", "neighbor", "diagonal"] as const).map((skill) => `<button class="drill-choice" data-preset="${skill}" aria-pressed="${selected === skill}"><span class="drill-icon">${icon(skill)}</span><span><strong>${names[skill]}</strong><small>${skill === "name" ? "Put a name to any square." : skill === "neighbor" ? "Know what sits beside it." : "Recall the whole diagonal."}</small></span><span class="choice-check" aria-hidden="true">${selected === skill ? "✓" : ""}</span></button>`).join("")}</div>
        <p class="launch-selection">${selected ? `${title} selected` : `Mixed: ${skills.map((k) => names[k]).join(" + ")}`}</p>
        <div class="launch-timing"><div class="segmented timing-switch" role="group" aria-label="Timing"><button data-timing="untimed" aria-pressed="${s.challengeSeconds === 0}">Untimed</button><button data-timing="timed" aria-pressed="${s.challengeSeconds > 0}">Timed</button></div><label class="countdown-setting" ${s.challengeSeconds === 0 ? "hidden" : ""}><input id="challengeMinutes" aria-label="Countdown minutes" type="number" min="0.1" max="1440" step="0.1" value="${s.challengeSeconds > 0 ? s.challengeSeconds / 60 : 5}"><span>min</span></label></div>
        <input id="orientation" type="hidden" value="${s.orientation}"><input id="timingMode" type="hidden" value="${s.challengeSeconds > 0 ? "timed" : "untimed"}">
        <button data-action="begin" class="primary launch-start">Start ${selected ? names[selected].toLowerCase() : "mixed drill"}<span aria-hidden="true">→</span></button>
        ${note ? `<p class="setup-note" role="status">${esc(note)}</p>` : ""}
        <details id="advanced-settings" class="advanced-settings" ${advancedOpen ? "open" : ""}><summary><span>Advanced settings</span><span aria-hidden="true" class="advanced-chevron">⌄</span></summary><div class="advanced-content">${settings(s)}</div></details>
      </div>
    </div>
  </section>`;
}
