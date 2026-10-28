import { it, expect } from "vitest";
import { inventory, distinct, scoped } from "../src/core/inventory";
import { answer } from "../src/core/geometry";
import type { Orientation, Skill, Visibility } from "../src/types";
it("has independently derived valid totals and unique stable IDs", () => {
  expect(new Set(inventory.map((i) => i.id)).size).toBe(inventory.length);
  expect(inventory.length).toBe(
    64 * 2 * 2 +
      64 +
      420 * 2 * 3 +
      420 * 2 +
      64 * 2 +
      196 * 2 * 2 * 3 +
      224 * 2 * 2 * 3,
  );
  expect(distinct(inventory).length).toBe(
    64 * 2 * 2 +
      64 +
      420 * 6 +
      420 * 2 +
      64 * 2 +
      (196 * 2 - 52) * 6 +
      (224 * 2 - 32) * 6,
  );
  expect(inventory.every((i) => answer(i).length > 0)).toBe(true);
  expect(inventory.filter((i) => i.skill === "color")).toHaveLength(64);
  expect(
    inventory.some((i) => i.skill === "name" && i.visibility === "hidden"),
  ).toBe(false);
});
it("scope is explicit and color is orientation-independent", () => {
  const s = {
    skills: ["color", "name"] as const,
    orientation: "black" as const,
    visibility: "hidden" as const,
    anchor: "all",
    order: "both" as const,
  };
  expect(scoped({ ...s, skills: [...s.skills] })).toHaveLength(64);
});
it("every valid curriculum item is reachable through supported practice filters", () => {
  const reachable = new Set<string>();
  for (const orientation of ["white", "black"] as Orientation[]) {
    for (const visibility of ["visible", "preview", "hidden"] as Visibility[]) {
      for (const skill of [
        "name",
        "color",
        "neighbor",
        "neighbor-color",
        "neighbors-all",
        "diagonal",
        "line",
      ] as Skill[]) {
        for (const item of scoped({
          skills: [skill],
          orientation,
          visibility,
          order: "both",
          anchor: "all",
        })) {
          expect(answer(item).length).toBeGreaterThan(0);
          reachable.add(item.id);
        }
      }
    }
  }
  expect([...reachable].sort()).toEqual(
    inventory.map((item) => item.id).sort(),
  );
});
