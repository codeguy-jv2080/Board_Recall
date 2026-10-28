import { describe, it, expect } from "vitest";
import {
  squares,
  directions,
  ray,
  xy,
  color,
  boardSquares,
  displayDirection,
  answer,
} from "../src/core/geometry";
import { makeItem } from "../src/core/inventory";
describe("independent board geometry", () => {
  it("enumerates every valid neighbor and ray against coordinate differences", () => {
    let neighbors = 0,
      diagonals = 0,
      lines = 0;
    for (const a of squares) {
      const [x, y] = xy(a);
      for (const d of directions) {
        const dx = d.includes("E") ? 1 : d.includes("W") ? -1 : 0,
          dy = d.includes("N") ? 1 : d.includes("S") ? -1 : 0;
        const independently = squares
          .filter((b) => {
            const [xx, yy] = xy(b),
              u = xx - x,
              v = yy - y;
            return (
              b !== a &&
              (dx === 0 ? u === 0 : Math.sign(u) === dx) &&
              (dy === 0 ? v === 0 : Math.sign(v) === dy) &&
              (dx === 0 || dy === 0 || Math.abs(u) === Math.abs(v))
            );
          })
          .sort((a, b) => {
            const aa = xy(a),
              bb = xy(b);
            return (
              Math.abs(aa[0] - x) +
              Math.abs(aa[1] - y) -
              Math.abs(bb[0] - x) -
              Math.abs(bb[1] - y)
            );
          });
        expect(ray(a, d)).toEqual(independently);
        if (independently.length) {
          neighbors++;
          if (dx && dy) diagonals++;
          else lines++;
        }
      }
    }
    expect({ neighbors, diagonals, lines }).toEqual({
      neighbors: 420,
      diagonals: 196,
      lines: 224,
    });
  });
  it("handles examples, corners, one-square and reversed rays", () => {
    expect(ray("a1", "SW")).toEqual([]);
    expect(ray("g7", "NE")).toEqual(["h8"]);
    expect(
      answer(makeItem("e4", "diagonal", "NE", "outward", "white", "hidden")),
    ).toEqual(["f5", "g6", "h7"]);
    expect(
      answer(makeItem("e4", "diagonal", "NE", "reverse", "white", "hidden")),
    ).toEqual(["h7", "g6", "f5"]);
  });
  it("rotates presentation only", () => {
    expect(boardSquares("white")[56]).toBe("a1");
    expect(boardSquares("black")[56]).toBe("h8");
    expect(boardSquares("black")).toEqual(boardSquares("white").reverse());
    for (const d of directions)
      expect(displayDirection(displayDirection(d, "black"), "black")).toBe(d);
    expect(displayDirection("NE", "black")).toBe("SW");
    for (const a of squares)
      expect(color(a)).toBe((xy(a)[0] + xy(a)[1]) % 2 ? "light" : "dark");
    expect(color("a1")).toBe("dark");
    expect(color("h8")).toBe("dark");
  });
});
