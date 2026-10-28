import type { AppData, Attempt, Item, Progress } from "../types";
import { newProgress } from "../defaults";
import { retained } from "./retention";
export function present(data: AppData, item: Item) {
  const p = (data.progress[item.id] ??= newProgress());
  p.presentations++;
}
export function record(data: AppData, a: Attempt) {
  if (data.attempts.some((x) => x.id === a.id)) return;
  data.attempts.push(a);
  const p = (data.progress[a.itemId] ??= newProgress());
  p.lastAttempt = a.at;
  if (a.interrupted) p.interrupted++;
  if (a.assisted) p.assisted++;
  if (!a.first) p.retries++;
  if (a.result === "skipped") {
    p.skipped++;
    return;
  }
  p.completed++;
  if (a.first) {
    if (a.result === "correct") p.firstCorrect++;
    else p.firstIncorrect++;
  }
  if (a.timingValid) p.validTimings.push(a.responseMs);
  if (a.first && !a.assisted && a.result === "correct") {
    p.lastUnassistedCorrect = a.at;
    if (!p.successDays.includes(a.localDay)) {
      p.successDays.push(a.localDay);
      p.successDays.sort();
      p.streak++;
    }
    const days = p.streak < 2 ? 1 : p.streak < 3 ? 3 : p.streak < 4 ? 7 : 14;
    p.nextReview = new Date(Date.parse(a.at) + days * 86400000).toISOString();
  } else if (a.result !== "correct") {
    p.successDays = [];
    p.streak = 0;
    p.lastFailure = a.at;
    p.nextReview = a.at;
  }
}
export interface Totals {
  total: number;
  encountered: number;
  tested: number;
  retained: number;
  assisted: number;
  due: number;
  incorrect: number;
}
export function totals(
  data: AppData,
  items: Item[],
  deduplicate = false,
): Totals {
  const groups = new Map<string, Progress[]>();
  for (const i of items) {
    const k = deduplicate ? i.contentId : i.id;
    const a = groups.get(k) ?? [];
    const p = data.progress[i.id];
    if (p) a.push(p);
    groups.set(k, a);
  }
  const out: Totals = {
    total: groups.size,
    encountered: 0,
    tested: 0,
    retained: 0,
    assisted: 0,
    due: 0,
    incorrect: 0,
  };
  for (const ps of groups.values()) {
    if (ps.some((p) => p.presentations > 0)) out.encountered++;
    if (ps.some((p) => p.completed > 0)) out.tested++;
    if (ps.some(retained)) out.retained++;
    if (ps.some((p) => p.assisted > 0)) out.assisted++;
    if (
      ps.some((p) => p.nextReview && p.nextReview <= new Date().toISOString())
    )
      out.due++;
    if (ps.some((p) => p.firstIncorrect > 0)) out.incorrect++;
  }
  return out;
}
