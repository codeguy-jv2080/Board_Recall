import type { Direction, Orientation, Square, Item } from "../types";
export const directions: Direction[] = [
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SW",
  "W",
  "NW",
];
export const vectors: Record<Direction, [number, number]> = {
  N: [0, 1],
  NE: [1, 1],
  E: [1, 0],
  SE: [1, -1],
  S: [0, -1],
  SW: [-1, -1],
  W: [-1, 0],
  NW: [-1, 1],
};
export const squares = Array.from(
  { length: 64 },
  (_, i) => String.fromCharCode(97 + (i % 8)) + (Math.floor(i / 8) + 1),
);
export function xy(s: Square): [number, number] {
  if (!/^[a-h][1-8]$/.test(s)) throw Error("Invalid square");
  return [s.charCodeAt(0) - 97, Number(s[1]) - 1];
}
export function ray(anchor: Square, d: Direction): Square[] {
  const [x, y] = xy(anchor),
    [dx, dy] = vectors[d];
  const a: Square[] = [];
  for (let n = 1; n < 8; n++) {
    const xx = x + n * dx,
      yy = y + n * dy;
    if (xx < 0 || xx > 7 || yy < 0 || yy > 7) break;
    a.push(String.fromCharCode(97 + xx) + (yy + 1));
  }
  return a;
}
export const color = (s: Square) => {
  const [x, y] = xy(s);
  return (x + y) % 2 ? "light" : "dark";
};
export function boardSquares(o: Orientation) {
  return Array.from({ length: 64 }, (_, i) => {
    const col = i % 8,
      row = Math.floor(i / 8);
    return o === "white"
      ? String.fromCharCode(97 + col) + (8 - row)
      : String.fromCharCode(104 - col) + (row + 1);
  });
}
export function displayDirection(d: Direction, o: Orientation): Direction {
  return directions[(directions.indexOf(d) + (o === "black" ? 4 : 0)) % 8];
}
export const arrows: Record<Direction, string> = {
  N: "↑",
  NE: "↗",
  E: "→",
  SE: "↘",
  S: "↓",
  SW: "↙",
  W: "←",
  NW: "↖",
};
export function answer(item: Item): string[] {
  if (item.skill === "name") return [item.anchor];
  if (item.skill === "color") return [color(item.anchor)];
  if (item.skill === "neighbors-all")
    return directions
      .flatMap((d) => ray(item.anchor, d).slice(0, 1))
      .map((square) => `${square} ${color(square)}`);
  const r = ray(item.anchor, item.direction!);
  if (item.skill === "neighbor") return r.slice(0, 1);
  if (item.skill === "neighbor-color")
    return r.length ? [r[0], color(r[0])] : [];
  return item.order === "reverse" ? r.reverse() : r;
}
