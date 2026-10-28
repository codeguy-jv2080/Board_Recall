import type { AppData, Item, Scope } from "../types";
import { scopeKey } from "./inventory";
import { squares } from "./geometry";

// Consume on presentation, so skipping or ending a round cannot repeat an anchor.
// A new round always replaces the cycle; only questions within that round share it.
export function pickNoRepeat(
  data: AppData,
  items: Item[],
  startNewCycle = false,
): Item | null {
  const byAnchor = new Map(
    squares.map((a) => [a, items.filter((i) => i.anchor === a)]),
  );
  if ([...byAnchor.values()].some((group) => !group.length)) return null;
  let cycle = data.anchorCycle;
  if (cycle && !cycle.pending.length && !startNewCycle) return null;
  if (!cycle || startNewCycle) {
    const pending = shuffle(squares);
    if (pending[0] === cycle?.lastAnchor)
      [pending[0], pending[1]] = [pending[1], pending[0]];
    cycle = { pending, cycle: (cycle?.cycle ?? 0) + 1, lastAnchor: pending[0] };
    data.anchorCycle = cycle;
  }
  const anchor = cycle.pending.shift()!;
  cycle.lastAnchor = anchor;
  const choices = byAnchor.get(anchor)!;
  const leastSeen = Math.min(
    ...choices.map((i) => data.progress[i.id]?.presentations ?? 0),
  );
  return shuffle(
    choices.filter(
      (i) => (data.progress[i.id]?.presentations ?? 0) === leastSeen,
    ),
  )[0];
}
export function shuffle<T>(a: T[], random = Math.random): T[] {
  a = [...a];
  for (let n = a.length - 1; n > 0; n--) {
    const j = Math.floor(random() * (n + 1));
    [a[n], a[j]] = [a[j], a[n]];
  }
  return a;
}
export function pickBalanced(
  data: AppData,
  items: Item[],
  recent: string[],
  turn: number,
  now = Date.now(),
): Item | null {
  if (!items.length) return null;
  const candidates = items.filter((i) => !recent.slice(-3).includes(i.id));
  const pool = candidates.length ? candidates : items;
  const unseen = pool.filter((i) => !data.progress[i.id]?.completed);
  const due = pool.filter((i) => {
    const p = data.progress[i.id];
    return p?.nextReview && Date.parse(p.nextReview) <= now;
  });
  const sorted = [...pool].sort((a, b) =>
    (data.progress[a.id]?.lastAttempt ?? "").localeCompare(
      data.progress[b.id]?.lastAttempt ?? "",
    ),
  );
  const group =
    turn % 3 === 0 && unseen.length
      ? unseen
      : turn % 3 === 1 && due.length
        ? due
        : turn % 5 === 4
          ? sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 4)))
          : unseen.length
            ? unseen
            : due.length
              ? due
              : pool;
  return shuffle(group)[0];
}
export function pickSweep(
  data: AppData,
  items: Item[],
  scope: Scope,
  recent: string[],
  turn: number,
): Item | null {
  if (!items.length) return null;
  const key = scopeKey(scope);
  let sweep = data.sweeps[key];
  if (!sweep || !sweep.pending.length) {
    sweep = {
      pending: shuffle(items.map((i) => i.id)),
      completed: [],
      cycle: (sweep?.cycle ?? 0) + 1,
      sinceUnseen: 0,
    };
    data.sweeps[key] = sweep;
  }
  const valid = new Set(items.map((i) => i.id));
  sweep.pending = sweep.pending.filter((id) => valid.has(id));
  if (turn % 4 === 3 && sweep.sinceUnseen < 1) {
    const review = pickBalanced(
      data,
      items.filter((i) => sweep!.completed.includes(i.id)),
      recent,
      1,
    );
    if (review) {
      sweep.sinceUnseen++;
      return review;
    }
  }
  sweep.sinceUnseen = 0;
  return items.find((i) => i.id === sweep.pending[0]) ?? null;
}
export function finishSweep(data: AppData, scope: Scope, id: string) {
  const s = data.sweeps[scopeKey(scope)];
  if (!s || !s.pending.includes(id)) return;
  s.pending = s.pending.filter((x) => x !== id);
  if (!s.completed.includes(id)) s.completed.push(id);
}
export function neighborRound(items: Item[], anchor?: string): Item[] {
  const anchors = [
    ...new Set(
      items
        .filter((i) =>
          ["neighbor", "neighbor-color", "neighbors-all"].includes(i.skill),
        )
        .map((i) => i.anchor),
    ),
  ];
  const chosen =
    anchor && anchors.includes(anchor) ? anchor : shuffle(anchors)[0];
  return shuffle(
    items.filter(
      (i) =>
        ["neighbor", "neighbor-color", "neighbors-all"].includes(i.skill) &&
        i.anchor === chosen,
    ),
  );
}
