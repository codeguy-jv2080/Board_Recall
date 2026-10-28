import type { Item, Question } from "../types";
export function newQuestion(
  item: Item,
  seconds: number,
  timed = true,
): Question {
  return {
    id: crypto.randomUUID(),
    item,
    phase: item.visibility === "preview" ? "preview" : "answer",
    previousPhase: null,
    previewLeft: seconds * 1000,
    responseMs: 0,
    timed,
    assisted: false,
    interrupted: false,
    attemptNumber: 0,
    entry: [],
    colorChoice: null,
    entryColors: [],
    colorIndex: null,
    partial: "",
    editing: null,
    revealed: false,
    lastAttempt: null,
  };
}
export function pause(q: Question) {
  if (q.phase === "paused" || q.phase === "feedback") return;
  q.previousPhase = q.phase;
  q.phase = "paused";
  q.interrupted = true;
}
export function resume(q: Question, previewSeconds: number) {
  if (q.phase !== "paused") return;
  q.phase = q.previousPhase ?? "answer";
  if (q.phase === "preview") q.previewLeft = previewSeconds * 1000;
  q.previousPhase = null;
}
export function reveal(q: Question) {
  if (q.phase !== "answer") return;
  q.assisted = true;
  q.revealed = true;
}
export function retry(q: Question, previewSeconds: number) {
  if (q.phase !== "feedback") return;
  q.attemptNumber++;
  q.entry = [];
  q.colorChoice = null;
  q.entryColors = [];
  q.colorIndex = null;
  q.partial = "";
  q.editing = null;
  q.responseMs = 0;
  q.revealed = false;
  q.assisted = false;
  q.interrupted = false;
  q.lastAttempt = null;
  q.phase = q.item.visibility === "preview" ? "preview" : "answer";
  q.previewLeft = previewSeconds * 1000;
}
export function boardVisible(q: Question) {
  return (
    q.phase !== "paused" &&
    (q.phase === "feedback" ||
      q.revealed ||
      (q.item.skill !== "color" &&
        (q.item.visibility === "visible" || q.phase === "preview")))
  );
}
