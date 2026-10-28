import type { Progress } from "../types";
export function retained(p: Progress | undefined): boolean {
  if (!p || p.successDays.length < 3) return false;
  return (
    Date.parse(p.successDays.at(-1)!) - Date.parse(p.successDays[0]) >=
    7 * 86400000
  );
}
