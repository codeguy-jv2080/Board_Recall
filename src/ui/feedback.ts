import type { Attempt } from "../types";
import { differences } from "../core/grading";
import { esc } from "./answer-controls";
export function feedback(a: Attempt) {
  const combined = a.itemId.split("|")[1] === "neighbor-color";
  const format = (values: string[]) =>
    combined
      ? `Square: ${values[0] || "missing"} · Color: ${values[1] || "missing"}`
      : values.join(", ") || "No answer";
  return `<section class="feedback ${a.result}" aria-live="polite"><h2>${{ correct: "✓ Correct", incorrect: "× Review this answer", incomplete: "… Incomplete", skipped: "↷ Skipped" }[a.result]}</h2><p>${a.first ? "First attempt" : "Retry"}${a.assisted ? " · Assisted" : ""}${a.interrupted ? " · Interrupted" : ""}</p><dl><dt>You entered</dt><dd>${esc(format(a.response))}</dd><dt>Correct answer</dt><dd>${esc(format(a.expected))}</dd></dl>${
    differences(a).length
      ? `<ul>${differences(a)
          .map((s) => `<li>${esc(s)}</li>`)
          .join("")}</ul>`
      : ""
  }${a.timed === false ? "" : `<p class="muted response-duration">${(a.responseMs / 1000).toFixed(1)} s${!a.timingValid ? " · Excluded from comparable first-attempt timing" : ""}</p>`}${a.assisted ? '<p class="muted">Does not count as unaided recall.</p>' : ""}</section>`;
}
