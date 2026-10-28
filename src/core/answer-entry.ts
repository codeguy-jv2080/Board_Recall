import type { Question } from "../types";
import { answer } from "./geometry";

export function completeEntry(q: Question): boolean {
  if (q.item.skill === "neighbors-all")
    return (
      q.phase === "answer" &&
      q.partial === "" &&
      q.editing === null &&
      q.entry.length >= answer(q.item).length &&
      q.entry.every(
        (square, n) =>
          /^[a-h][1-8]$/.test(square) &&
          ["light", "dark"].includes(q.entryColors[n] ?? ""),
      )
    );
  if (q.item.skill === "neighbor-color")
    return (
      q.phase === "answer" &&
      q.partial === "" &&
      q.editing === null &&
      q.entry.length > 0 &&
      q.entry.every((value) => /^[a-h][1-8]$/.test(value)) &&
      (q.colorChoice === "light" || q.colorChoice === "dark")
    );
  return (
    q.phase === "answer" &&
    q.partial === "" &&
    q.editing === null &&
    q.entry.length >= answer(q.item).length &&
    q.entry.every((value) =>
      q.item.skill === "color"
        ? value === "light" || value === "dark"
        : /^[a-h][1-8]$/.test(value),
    )
  );
}
export function parseEntry(raw: string): {
  coordinates: string[];
  partial: string;
  valid: boolean;
} {
  const tokens = raw
    .toLowerCase()
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  const coordinates: string[] = [];
  let partial = "";
  for (let n = 0; n < tokens.length; n++) {
    const t = tokens[n];
    if (/^[a-h][1-8]$/.test(t)) coordinates.push(t);
    else if (n === tokens.length - 1 && /^[a-h]$/.test(t)) partial = t;
    else return { coordinates, partial: t, valid: false };
  }
  return { coordinates, partial, valid: true };
}
export function chooseFile(q: Question, f: string) {
  if (q.phase !== "answer" || !/^[a-h]$/.test(f)) return;
  q.partial = f;
}
export function chooseRank(q: Question, r: string) {
  if (q.phase !== "answer" || !/^[a-h]$/.test(q.partial) || !/^[1-8]$/.test(r))
    return;
  const s = q.partial + r;
  if (q.editing !== null) {
    if (q.item.skill === "neighbors-all") {
      q.entryColors[q.editing] = null;
      q.colorIndex = q.editing;
    }
    q.entry[q.editing] = s;
    q.editing = null;
  } else {
    q.entry.push(s);
    if (q.item.skill === "neighbors-all") {
      q.entryColors.push(null);
      q.colorIndex = q.entry.length - 1;
    }
  }
  q.partial = "";
}
export function backspace(q: Question) {
  if (q.phase !== "answer") return;
  if (q.partial) {
    q.partial = "";
    return;
  }
  if (q.item.skill === "neighbors-all" && q.colorIndex !== null) {
    q.entry.splice(q.colorIndex, 1);
    q.entryColors.splice(q.colorIndex, 1);
    q.editing = null;
    q.colorIndex = q.entry.length ? q.entry.length - 1 : null;
    return;
  }
  if (q.editing !== null) {
    q.entryColors.splice(q.editing, 1);
    q.entry.splice(q.editing, 1);
    q.editing = null;
    q.colorIndex = q.entry.length ? q.entry.length - 1 : null;
    return;
  }
  q.entry.pop();
  q.entryColors.pop();
  q.colorIndex = q.entry.length ? q.entry.length - 1 : null;
}
export function editChip(q: Question, n: number) {
  if (
    q.phase !== "answer" ||
    !Number.isInteger(n) ||
    n < 0 ||
    n >= q.entry.length
  )
    return;
  q.editing = n;
  q.partial = q.item.skill === "neighbors-all" ? "" : (q.entry[n]?.[0] ?? "");
  q.colorIndex = n;
}
export function clearEntry(q: Question) {
  if (q.phase !== "answer") return;
  q.entry = [];
  q.colorChoice = null;
  q.entryColors = [];
  q.colorIndex = null;
  q.partial = "";
  q.editing = null;
}

export function applyParsedEntry(
  q: Question,
  parsed: ReturnType<typeof parseEntry>,
) {
  if (q.item.skill === "neighbors-all") {
    // Keep only colors the user assigned, matched by square occurrence, when text is edited.
    const previous = q.entry.map((square, n) => ({
      square,
      color: q.entryColors[n] ?? null,
    }));
    q.entryColors = parsed.coordinates.map((square) => {
      const index = previous.findIndex((pair) => pair.square === square);
      return index < 0 ? null : previous.splice(index, 1)[0].color;
    });
    q.colorIndex = parsed.coordinates.length
      ? parsed.coordinates.length - 1
      : null;
  }
  q.entry = parsed.coordinates;
  q.partial = parsed.partial;
  q.editing = null;
}

export function selectedColor(q: Question) {
  return q.item.skill === "neighbors-all"
    ? (q.entryColors[q.colorIndex ?? -1] ?? null)
    : q.item.skill === "neighbor-color"
      ? q.colorChoice
      : q.entry[0];
}
export function canChooseColor(q: Question) {
  return (
    q.phase === "answer" &&
    (q.item.skill !== "neighbors-all" ||
      (q.colorIndex !== null && !!q.entry[q.colorIndex] && !q.partial))
  );
}
export function chooseColor(q: Question, value: "light" | "dark") {
  if (!canChooseColor(q)) return;
  if (q.item.skill === "neighbors-all") {
    q.entryColors[q.colorIndex!] = value;
    q.editing = null;
  } else if (q.item.skill === "neighbor-color") q.colorChoice = value;
  else if (q.item.skill === "color") q.entry = [value];
}
