import type { Orientation, Question, SessionRecord } from "../types";
import { clockText, countdownText } from "../core/timers";

export function sessionBar(
  session: SessionRecord,
  question: Question,
  limitMs: number,
  nextView: Orientation,
) {
  return `<div class="session-bar" aria-label="Drill controls">
    <div class="session-clocks">${session.ended ? '<span class="untimed-label">Round ended</span>' : limitMs ? `<div class="countdown"><span>Time left</span><strong id="remaining-time" role="timer" aria-label="Time left">${countdownText(limitMs - session.activeMs)}</strong></div><span class="response-clock">${question.phase === "preview" ? "Starts after preview" : question.phase === "paused" ? "Paused" : question.phase === "feedback" ? "Review · clock paused" : `Response <strong id="response-time">${clockText(question.responseMs)}</strong>`}</span>` : '<span class="untimed-label">Untimed</span>'}</div>
    <label>Next view <select id="next-orientation" ${session.kind === "cold" ? "disabled" : ""}><option value="white" ${nextView === "white" ? "selected" : ""}>White</option><option value="black" ${nextView === "black" ? "selected" : ""}>Black</option></select></label>
    ${session.ended ? "" : '<button data-action="end" class="end-drill">End drill</button>'}
  </div>`;
}
