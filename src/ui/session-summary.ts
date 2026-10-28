import type { AppData, SessionRecord } from "../types";
import { clockText } from "../core/timers";
import { itemMap } from "../core/inventory";
import { newQuestion } from "../core/question-state";
import { scopeLabel } from "./scope";
import { esc } from "./answer-controls";
import { feedback } from "./feedback";
import { board } from "./board";

export function lastRoundReport(data: AppData) {
  const session = data.sessions.filter((s) => s.ended).at(-1);
  if (!session) return "";
  return `<details class="panel last-round-report" data-session-id="${esc(session.id)}"><summary>Last round report <span>${esc(new Date(session.started).toLocaleString())}</span></summary><div class="round-report-content">${sessionSummary(data, session)}</div></details>`;
}
function sessionSummary(data: AppData, s: SessionRecord) {
  const attempts = data.attempts.filter((a) => a.sessionId === s.id);
  const first = attempts.filter(
    (a) => a.first && !a.assisted && a.result !== "skipped",
  );
  const correct = first.filter((a) => a.result === "correct").length;
  return `<section class="page-intro"><div class="eyebrow">${s.kind === "cold" ? "Cold-recall sample" : "Session report"}</div><h1>${s.kind === "cold" ? "Your starting point." : "Practice report"}</h1><p>${esc(new Date(s.started).toLocaleString())} · ${esc(scopeLabel(s.scope))}</p></section><div class="metrics"><div class="panel"><strong>${first.length ? Math.round((correct / first.length) * 100) + "%" : "—"}</strong><span>Unaided first-attempt accuracy · ${correct}/${first.length}</span></div>${s.timed === false ? '<div class="panel"><strong>Untimed</strong><span>No response or drill duration recorded</span></div>' : `<div class="panel"><strong>${clockText(s.activeMs)}</strong><span>Active answer time · preview, feedback, pauses excluded</span></div>`}<div class="panel"><strong>${new Set(s.itemIds).size}</strong><span>Distinct task variants presented</span></div></div><div class="panel"><p>${attempts.filter((a) => a.assisted).length} assisted · ${attempts.filter((a) => !a.first).length} retries · ${attempts.filter((a) => a.result === "incomplete").length} incomplete · ${attempts.filter((a) => a.result === "skipped").length} skipped · ${attempts.filter((a) => a.interrupted).length} interrupted.</p>${s.kind === "cold" ? `<p>This hidden-board check sampled ${s.itemIds.length} neighbor/line questions across ${new Set(s.itemIds.map((id) => itemMap.get(id)?.anchor)).size} anchors in ${s.scope.orientation} view. It does not establish whole-curriculum coverage.</p>` : ""}</div>${s.kind === "cold" ? attempts.map((a) => `<details class="panel"><summary>${esc(a.itemId.split("|").slice(0, 4).join(" · "))} · ${a.result}</summary>${feedback(a)}${board({ ...newQuestion(itemMap.get(a.itemId)!, 3), phase: "feedback", lastAttempt: a }, s.scope.orientation)}</details>`).join("") : ""}`;
}
