import type { Question, Orientation } from "../types";
import { arrows, displayDirection, answer } from "../core/geometry";
import { board } from "./board";
import { answerControls, esc } from "./answer-controls";
import { feedback } from "./feedback";
export const skillNames = {
  name: "Square naming",
  color: "Square color",
  neighbor: "Neighbor naming",
  "neighbor-color": "Neighbor name + color",
  "neighbors-all": "All neighbors at once",
  diagonal: "Diagonal naming",
  line: "Rank / file naming",
};
export function practice(
  q: Question,
  o: Orientation,
  cold: boolean,
  autoAdvance = false,
  ended = false,
  outcome: "time-up" | "complete" | null = null,
) {
  const i = q.item;
  const all = i.skill === "neighbors-all";
  if (ended)
    return `<div class="practice-layout"><section class="board-column"><div class="board-heading"><span>${o === "white" ? "White" : "Black"} view</span><span>Ready</span></div>${board(null, o)}</section><section class="question-panel panel round-ended"><div class="eyebrow">${cold ? "Cold recall" : skillNames[i.skill]}</div><h1>${outcome === "time-up" ? "Time is up" : outcome === "complete" ? "64 anchors complete" : "Round ended"}</h1><p>${outcome === "time-up" ? "That round is over. Start another round with all 64 anchors and a fresh timer." : outcome === "complete" ? "All 64 anchors finished. Start another round when you are ready." : "Your progress is saved. Start again when you are ready."}</p><div class="button-row"><button data-action="restart" class="primary">Start another round →</button><button data-action="home">Change drill</button><button data-action="dashboard">Coverage</button></div></section></div>`;
  const showFeedback = q.phase === "feedback" && !cold;
  const prompt = all
    ? "Name all neighbors + colors."
    : i.skill === "name"
      ? "Name the highlighted square."
      : i.skill === "color"
        ? `Is ${i.anchor} light or dark?`
        : i.skill === "neighbor"
          ? "Name the adjacent square."
          : i.skill === "neighbor-color"
            ? "Name the neighbor + color."
            : "Name every square on the ray.";
  return `<div data-phase="${q.phase}" data-skill="${i.skill}" class="practice-layout ${all ? "combined-neighbor all-neighbors" : i.skill === "neighbor-color" ? "combined-neighbor" : ""}"><section class="board-column"><div class="board-heading"><span>${i.orientation ? `${i.orientation === "white" ? "White" : "Black"} view` : "Color recall · orientation independent"}</span><span>${i.skill === "color" ? "Board hidden" : i.visibility === "preview" ? "Preview then hide" : i.visibility === "hidden" ? "Hidden" : "Visible"}</span></div>${board(q, i.orientation ?? o, cold)}<p class="board-caption">${i.skill === "color" ? "A square’s color stays the same when the board rotates." : q.phase === "feedback" && !cold ? (all ? "Highlights show every touching square. Any order is accepted." : "Numbers show the correct answer order.") : i.skill === "name" ? "Use the visual location. The board has no labels." : i.skill === "neighbor-color" ? "Name the neighboring square and its color, not the anchor’s color." : all ? "Name every square touching the anchor and each square’s color." : "The ring marks your anchor. Enter square names using the controls."}</p></section><section class="question-panel panel"><div class="question-heading"><div class="eyebrow">${cold ? "Cold recall · correction deferred" : skillNames[i.skill]}</div><h1>${esc(prompt)}</h1>${all ? `<div class="anchor-prompt all-neighbor-prompt"><div><span class="muted">Anchor</span><strong>${i.anchor}</strong></div><div><strong>${answer(i).length} squares</strong><span>Any order · exclude the anchor</span></div></div>` : ""}${i.direction ? `<div class="anchor-prompt"><div><span class="muted">Anchor</span><strong>${i.anchor}</strong></div><div class="direction" aria-label="Requested direction: ${displayDirection(i.direction, i.orientation!)} in the displayed view">${arrows[displayDirection(i.direction, i.orientation!)]}</div><div><span class="muted">${["neighbor", "neighbor-color"].includes(i.skill) ? "Adjacent" : i.order === "reverse" ? "Edge → anchor" : "Anchor → edge"}</span><span>Exclude the anchor</span></div></div>` : ""}${i.skill === "color" ? `<div class="color-anchor">${i.anchor}</div>` : ""}${q.phase === "preview" ? '<p class="notice" role="status">Look at the board. Entry opens after the whole board hides. <span id="preview-time"></span></p>' : ""}${q.phase === "paused" ? '<div class="notice"><h2>Paused</h2><p>This attempt is marked interrupted. Resume explicitly to continue.</p><button data-action="resume" class="primary">Resume</button></div>' : ""}${q.revealed && q.phase === "answer" ? `<p class="notice">${cold ? "Board revealed · assisted. Correction is deferred until the check ends." : `Assisted attempt · answer: ${esc(answer(q.item).join(", "))}`}</p>` : ""}</div><div class="answer-area">${showFeedback ? feedback(q.lastAttempt!) : q.phase === "feedback" && cold ? '<div class="notice"><h2>Answer recorded</h2><p>Corrections are saved for the optional Last round report.</p></div>' : q.phase !== "paused" ? answerControls(q) : ""}<div class="question-actions">${q.phase === "feedback" ? `<button data-action="continue" class="primary">Continue →</button>${!cold ? '<button data-action="retry">Retry this question</button>' : ""}` : q.phase !== "paused" ? `<button data-action="submit" class="primary" ${q.phase !== "answer" ? "disabled" : ""}>${q.timed ? "Check now" : "Submit"}</button><button data-action="reveal" ${q.phase !== "answer" ? "disabled" : ""}>Reveal</button><button data-action="skip">Skip</button><button data-action="pause">Pause</button>` : ""}</div><p class="practice-hint muted small">${autoAdvance ? "Correct · advancing…" : q.attemptNumber ? "Retries do not replace the first result." : cold ? "This is a sample, not a test of the whole curriculum." : q.timed ? "Completed answers check automatically. Correct answers advance; others stay for review." : "Press Submit to check your answer."}</p></div></section></div>`;
}
