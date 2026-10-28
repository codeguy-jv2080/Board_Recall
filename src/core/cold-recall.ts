import type { AppData, Item, Orientation } from "../types";
import { inventory } from "./inventory";
import { shuffle } from "./scheduler";
export function coldSample(
  data: AppData,
  orientation: Orientation,
  count: number,
): Item[] {
  const pool = inventory.filter(
    (i) =>
      ["neighbor", "diagonal", "line"].includes(i.skill) &&
      i.visibility === "hidden" &&
      i.orientation === orientation,
  );
  const weak = shuffle(
    pool.filter(
      (i) =>
        !data.progress[i.id]?.lastUnassistedCorrect ||
        data.progress[i.id]?.lastFailure,
    ),
  );
  const strong = shuffle(
    pool.filter((i) => data.progress[i.id]?.lastUnassistedCorrect),
  );
  const chosen: Item[] = [];
  const anchors = new Set<string>();
  const directions = new Set<string>();
  for (let n = 0; chosen.length < count && n < pool.length; n++) {
    const group = n % 2 ? strong : weak;
    const i =
      group.find(
        (i) =>
          !anchors.has(i.anchor) &&
          !directions.has(i.direction!) &&
          !chosen.includes(i),
      ) ??
      group.find((i) => !anchors.has(i.anchor) && !chosen.includes(i)) ??
      group.find((i) => !chosen.includes(i));
    if (i) {
      chosen.push(i);
      anchors.add(i.anchor);
      directions.add(i.direction!);
    } else if (
      !weak.some((i) => !chosen.includes(i)) &&
      !strong.some((i) => !chosen.includes(i))
    )
      break;
  }
  return chosen;
}
