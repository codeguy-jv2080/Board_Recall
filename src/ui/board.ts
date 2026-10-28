import type { Question, Orientation } from "../types";
import { boardSquares, color, answer } from "../core/geometry";
import { boardVisible } from "../core/question-state";
export function board(
  q: Question | null,
  orientation: Orientation,
  cold = false,
): string {
  const visible = q
    ? boardVisible(q) && !(cold && q.phase === "feedback")
    : true;
  if (!visible)
    return `<div class="board-placeholder" role="status"><span class="hidden-symbol">◇</span><strong>${q?.phase === "paused" ? "Practice paused" : "Board hidden"}</strong><span>${q?.phase === "paused" ? "Resume when you are ready." : "Keep the position in your mind."}</span></div>`;
  const showPath = q && (q.phase === "feedback" || q.revealed) && !cold;
  const path = showPath
    ? answer(q!.item).map((pair) => pair.split(" ")[0])
    : [];
  return `<div class="board" role="img" aria-label="Unlabeled chessboard, ${orientation} perspective${showPath ? ", correction displayed" : ""}">${boardSquares(
    orientation,
  )
    .map((s) => {
      const target = q && s === q.item.anchor;
      const idx = path.indexOf(s);
      return `<div aria-hidden="true" class="square ${color(s)} ${target ? "anchor" : ""} ${idx >= 0 ? "path" : ""}">${target ? '<span class="anchor-ring"></span>' : ""}${idx >= 0 ? `<span class="path-number">${q?.item.skill === "neighbors-all" ? "✓" : idx + 1}</span>` : ""}</div>`;
    })
    .join("")}</div>`;
}
