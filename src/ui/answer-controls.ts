import type { Question } from "../types";
import { answer } from "../core/geometry";
import { selectedColor, canChooseColor } from "../core/answer-entry";
export const esc = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function chips(q: Question) {
  if (q.item.skill === "neighbors-all")
    return (
      q.entry
        .map(
          (square, n) =>
            `<button class="chip ${q.colorIndex === n ? "selected" : ""}" data-edit="${n}" ${q.phase !== "answer" ? "disabled" : ""} aria-label="Edit ${esc(square)}, color ${q.entryColors[n] ?? "not chosen"}">${esc(square)} <small>${q.entryColors[n] === "light" ? "Light" : q.entryColors[n] === "dark" ? "Dark" : "Color?"}</small></button>`,
        )
        .join("") ||
      '<span class="muted empty-pairs">Enter each square, then choose its color.</span>'
    );
  return (
    q.entry
      .map(
        (s, n) =>
          `<button class="chip ${q.editing === n ? "selected" : ""}" data-edit="${n}" ${q.phase !== "answer" ? "disabled" : ""} aria-label="Edit entry ${n + 1}, ${esc(s)}"><small>${n + 1}</small> ${esc(s)}</button>`,
      )
      .join("") || '<span class="muted">Your answer</span>'
  );
}
export function answerControls(q: Question) {
  const disabled = q.phase !== "answer";
  const d = disabled ? "disabled" : "";
  if (q.item.skill === "color") return colorChoices(q);
  return `<details class="keyboard-entry"><summary>Keyboard entry</summary><label class="field"><span class="sr-only">Enter coordinates</span><input id="answer-text" maxlength="512" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${q.timed ? "Enter coordinates · checks automatically" : "Type coordinates, then Submit"}" value="${esc([...q.entry, ...(q.partial ? [q.partial] : [])].join(" "))}" ${d}></label></details><div id="chips" class="chips">${chips(q)}</div><p id="partial" class="partial" aria-live="polite">${esc(entryHint(q))}</p><div class="coordinate-pads"><div class="coordinate-pad" role="group" aria-label="File buttons">${"abcdefgh"
    .split("")
    .map(
      (f) =>
        `<button data-file="${f}" ${d} class="${q.partial === f ? "selected" : ""}">${f}</button>`,
    )
    .join(
      "",
    )}</div><div class="coordinate-pad" role="group" aria-label="Rank buttons">${"12345678"
    .split("")
    .map((r) => `<button data-rank="${r}" ${d}>${r}</button>`)
    .join(
      "",
    )}</div></div><div class="answer-tools">${["neighbor-color", "neighbors-all"].includes(q.item.skill) ? `<div class="neighbor-color-answer"><span id="neighbor-color-label">${esc(colorLabel(q))}</span>${colorChoices(q)}</div>` : ""}<div class="entry-actions"><button data-action="backspace" ${d}>⌫ Backspace</button><button data-action="clear" ${d}>Clear</button></div></div>`;
}

function colorChoices(q: Question) {
  const selected = selectedColor(q);
  return `<div class="color-choices" role="group" aria-label="Square color answer">${(["light", "dark"] as const).map((color) => `<button data-color="${color}" ${canChooseColor(q) ? "" : "disabled"} aria-pressed="${selected === color}" class="${selected === color ? "selected" : ""}">${color === "light" ? "Light" : "Dark"}</button>`).join("")}</div>`;
}

export function colorLabel(q: Question) {
  return q.item.skill === "neighbors-all"
    ? `Color for ${q.entry[q.colorIndex ?? -1] ?? "this square"}`
    : "Neighbor’s color";
}
export function entryHint(q: Question) {
  if (q.partial) return `File ${q.partial} selected · choose a rank`;
  if (q.item.skill === "neighbors-all") {
    if (q.editing !== null)
      return `Editing ${q.entry[q.editing]} · choose a color or change its file and rank`;
    return `${q.entry.filter((_, n) => q.entryColors[n]).length}/${answer(q.item).length} pairs entered · any order`;
  }
  return q.editing !== null
    ? "Editing an earlier coordinate"
    : "Choose a file, then a rank";
}
