import type { Scope } from "../types";
import { skillNames } from "./practice";
export const scopeLabel = (s: Scope) =>
  `${s.skills.map((k) => skillNames[k]).join(", ")} · ${s.orientation} view · ${s.skills.every((k) => ["color", "neighbor-color", "neighbors-all"].includes(k)) ? "hidden" : s.visibility} · ${s.order} order · ${s.anchor === "all" ? "all anchors" : s.anchor}`;
