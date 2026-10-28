import type { Attempt, Question } from "../types";
import { answer } from "./geometry";
export function localDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function grade(
  q: Question,
  sessionId: string,
  cause: Attempt["cause"],
  now = new Date(),
): Attempt | null {
  if (q.phase !== "answer" && !(cause === "skip" && q.phase === "preview"))
    return null;
  const expected = answer(q.item);
  let response = [...q.entry];
  if (q.partial) response.push(q.partial);
  const combined = q.item.skill === "neighbor-color";
  const allNeighbors = q.item.skill === "neighbors-all";
  if (combined) response = [response.join(" "), q.colorChoice ?? ""];
  if (allNeighbors) {
    response = q.entry.map((square, n) =>
      `${square} ${q.entryColors[n] ?? ""}`.trim(),
    );
    if (q.partial) response.push(q.partial);
  }
  const incomplete = allNeighbors
    ? q.entry.length < expected.length ||
      q.partial !== "" ||
      q.entry.some((_, n) => !q.entryColors[n])
    : combined
      ? !q.entry.length || q.partial !== "" || !q.colorChoice
      : response.length < expected.length || q.partial !== "";
  const same =
    response.length === expected.length &&
    (allNeighbors
      ? [...response].sort().every((s, n) => s === [...expected].sort()[n])
      : response.every((s, n) => s === expected[n]));
  const result =
    cause === "skip"
      ? "skipped"
      : same
        ? "correct"
        : incomplete
          ? "incomplete"
          : "incorrect";
  const a: Attempt = {
    id: crypto.randomUUID(),
    itemId: q.item.id,
    questionId: q.id,
    sessionId,
    at: now.toISOString(),
    localDay: localDay(now),
    response,
    expected,
    result,
    first: q.attemptNumber === 0,
    assisted: q.assisted,
    interrupted: q.interrupted,
    responseMs: Math.round(q.responseMs),
    timingValid:
      q.timed &&
      !q.interrupted &&
      !q.assisted &&
      q.attemptNumber === 0 &&
      cause !== "skip",
    cause,
    timed: q.timed,
  };
  q.lastAttempt = a;
  q.phase = "feedback";
  q.revealed = true;
  return a;
}
export function differences(a: Attempt): string[] {
  const out: string[] = [];
  if (a.itemId.split("|")[1] === "neighbors-all") {
    const expected = new Map(
      a.expected.map((pair) => pair.split(" ") as [string, string]),
    );
    const seen = new Set<string>();
    for (const pair of a.response) {
      const [square, color] = pair.split(" ");
      if (seen.has(square)) out.push(`Duplicate square: ${square}`);
      seen.add(square);
      if (!expected.has(square))
        out.push(
          square === a.itemId.split("|")[0]
            ? `Exclude the anchor: ${square}`
            : `Not a touching square: ${square}`,
        );
      else if (color !== expected.get(square))
        out.push(
          `${square} color: ${color || "missing"} → ${expected.get(square)}`,
        );
    }
    for (const [square, color] of expected)
      if (!seen.has(square)) out.push(`Missing square: ${square} · ${color}`);
    return out;
  }
  const combined = a.itemId.split("|")[1] === "neighbor-color";
  for (let n = 0; n < Math.max(a.response.length, a.expected.length); n++)
    if (a.response[n] !== a.expected[n])
      out.push(
        `${combined ? ["Square", "Color"][n] : `Position ${n + 1}`}: ${a.response[n] || "missing"} → ${a.expected[n] ?? "remove extra entry"}`,
      );
  return out;
}
