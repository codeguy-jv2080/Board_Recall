import type { Question } from "../types";
export function advance(q: Question, elapsed: number): number {
  if (elapsed < 0 || !Number.isFinite(elapsed)) return 0;
  if (q.phase === "preview") {
    q.previewLeft = Math.max(0, q.previewLeft - elapsed);
    if (!q.previewLeft) q.phase = "answer";
    return 0;
  }
  if (q.phase === "answer" && q.timed) {
    q.responseMs += elapsed;
    return elapsed;
  }
  return 0;
}
export const clockText = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const countdownText = (ms: number) =>
  clockText(Math.ceil(Math.max(0, ms) / 1000) * 1000);
