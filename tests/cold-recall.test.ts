import { it, expect } from "vitest";
import { newData, newProgress } from "../src/defaults";
import { inventory } from "../src/core/inventory";
import { coldSample } from "../src/core/cold-recall";
it("samples hidden valid tasks from weak and previously successful anchors", () => {
  const d = newData();
  const strong = inventory
    .filter(
      (i) =>
        i.visibility === "hidden" &&
        i.orientation === "black" &&
        i.skill === "neighbor",
    )
    .slice(0, 20);
  for (const i of strong)
    d.progress[i.id] = {
      ...newProgress(),
      lastUnassistedCorrect: "2026-01-01T00:00:00Z",
      completed: 1,
    };
  const sample = coldSample(d, "black", 8);
  expect(sample).toHaveLength(8);
  expect(new Set(sample.map((i) => i.id)).size).toBe(8);
  expect(
    sample.every(
      (i) =>
        i.visibility === "hidden" &&
        i.orientation === "black" &&
        !["name", "color"].includes(i.skill),
    ),
  ).toBe(true);
  expect(sample.some((i) => d.progress[i.id]?.lastUnassistedCorrect)).toBe(
    true,
  );
  expect(sample.some((i) => !d.progress[i.id])).toBe(true);
});
