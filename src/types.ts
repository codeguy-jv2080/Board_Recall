export type Square = string;
export type Direction = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";
export type Skill =
  | "name"
  | "color"
  | "neighbor"
  | "neighbor-color"
  | "neighbors-all"
  | "diagonal"
  | "line";
export type Orientation = "white" | "black";
export type Visibility = "visible" | "preview" | "hidden";
export type Order = "outward" | "reverse";
export interface Item {
  id: string;
  contentId: string;
  anchor: Square;
  skill: Skill;
  direction: Direction | null;
  order: Order | null;
  orientation: Orientation | null;
  visibility: Visibility;
}
export interface Scope {
  skills: Skill[];
  orientation: Orientation;
  visibility: Visibility;
  order: Order | "both";
  anchor: string;
}
export interface Settings extends Scope {
  theme: "light" | "dark";
  previewSeconds: number;
  challengeSeconds: number;
  strategy: "balanced" | "sweep" | "neighbors" | "anchors";
  supporting: boolean;
  coldCount: number;
}
export interface Progress {
  presentations: number;
  completed: number;
  firstCorrect: number;
  firstIncorrect: number;
  assisted: number;
  retries: number;
  skipped: number;
  interrupted: number;
  validTimings: number[];
  lastAttempt: string | null;
  lastUnassistedCorrect: string | null;
  successDays: string[];
  nextReview: string | null;
  streak: number;
  lastFailure: string | null;
}
export interface Attempt {
  id: string;
  itemId: string;
  sessionId: string;
  questionId: string;
  at: string;
  localDay: string;
  response: string[];
  expected: string[];
  result: "correct" | "incorrect" | "incomplete" | "skipped";
  first: boolean;
  assisted: boolean;
  interrupted: boolean;
  responseMs: number;
  timingValid: boolean;
  cause: "submit" | "expiry" | "skip";
  timed?: boolean;
}
export interface Sweep {
  pending: string[];
  completed: string[];
  cycle: number;
  sinceUnseen: number;
}
export interface AnchorCycle {
  pending: Square[];
  cycle: number;
  lastAnchor: Square;
}
export interface SessionRecord {
  id: string;
  started: string;
  ended: string | null;
  activeMs: number;
  kind: "practice" | "cold";
  scope: Scope;
  itemIds: string[];
  timed?: boolean;
}
export interface AppData {
  format: "board-recall";
  schemaVersion: 1;
  settings: Settings;
  progress: Record<string, Progress>;
  attempts: Attempt[];
  sweeps: Record<string, Sweep>;
  anchorCycle?: AnchorCycle;
  sessions: SessionRecord[];
}
export interface Backup {
  format: "board-recall-backup";
  version: 1;
  exportedAt: string;
  data: AppData;
}
export type Phase = "preview" | "answer" | "feedback" | "paused";
export interface Question {
  id: string;
  item: Item;
  phase: Phase;
  previousPhase: Phase | null;
  previewLeft: number;
  responseMs: number;
  timed: boolean;
  assisted: boolean;
  interrupted: boolean;
  attemptNumber: number;
  entry: string[];
  colorChoice: "light" | "dark" | null;
  entryColors: ("light" | "dark" | null)[];
  colorIndex: number | null;
  partial: string;
  editing: number | null;
  revealed: boolean;
  lastAttempt: Attempt | null;
}
