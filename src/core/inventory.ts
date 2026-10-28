import type {
  Item,
  Skill,
  Scope,
  Visibility,
  Order,
  Orientation,
} from "../types";
import { squares, directions, ray, answer } from "./geometry";
export function makeItem(
  anchor: string,
  skill: Skill,
  direction: Item["direction"],
  order: Item["order"],
  orientation: Item["orientation"],
  visibility: Visibility,
): Item {
  const id = [
    anchor,
    skill,
    direction ?? "-",
    order ?? "-",
    orientation ?? "-",
    visibility,
  ].join("|");
  const i: Item = {
    id,
    contentId: id,
    anchor,
    skill,
    direction,
    order,
    orientation,
    visibility,
  };
  if ((skill === "diagonal" || skill === "line") && answer(i).length === 1)
    i.contentId = [
      anchor,
      skill,
      direction,
      "single",
      orientation,
      visibility,
    ].join("|");
  return i;
}
export function generateInventory(): Item[] {
  const out: Item[] = [];
  for (const a of squares) {
    out.push(makeItem(a, "color", null, null, null, "hidden"));
    for (const o of ["white", "black"] as Orientation[]) {
      out.push(makeItem(a, "neighbors-all", null, null, o, "hidden"));
      for (const v of ["visible", "preview", "hidden"] as Visibility[]) {
        if (v !== "hidden") out.push(makeItem(a, "name", null, null, o, v));
        for (const d of directions) {
          if (!ray(a, d).length) continue;
          out.push(makeItem(a, "neighbor", d, null, o, v));
          if (v === "hidden")
            out.push(makeItem(a, "neighbor-color", d, null, o, v));
          for (const order of ["outward", "reverse"] as Order[])
            out.push(
              makeItem(a, d.length === 2 ? "diagonal" : "line", d, order, o, v),
            );
        }
      }
    }
  }
  return out;
}
export const inventory = generateInventory();
export const itemMap = new Map(inventory.map((i) => [i.id, i]));
export function inScope(i: Item, s: Scope): boolean {
  return (
    s.skills.includes(i.skill) &&
    (s.anchor === "all" || s.anchor === i.anchor) &&
    (i.orientation === null || i.orientation === s.orientation) &&
    (["color", "neighbor-color", "neighbors-all"].includes(i.skill) ||
      i.visibility === s.visibility) &&
    (i.order === null || s.order === "both" || i.order === s.order)
  );
}
export const scoped = (s: Scope) => inventory.filter((i) => inScope(i, s));
export function distinct(items: Item[]): Item[] {
  return [...new Map(items.map((i) => [i.contentId, i])).values()];
}
export const scopeKey = (s: Scope) =>
  JSON.stringify({ ...s, skills: [...s.skills].sort() });
