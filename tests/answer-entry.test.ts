import { it, expect } from "vitest";
import {
  parseEntry,
  chooseFile,
  chooseRank,
  editChip,
  backspace,
  clearEntry,
} from "../src/core/answer-entry";
import { newQuestion } from "../src/core/question-state";
import { makeItem } from "../src/core/inventory";
it("normalizes keyboard input and rejects malformed tokens", () => {
  expect(parseEntry(" F5, G6 h7 ")).toEqual({
    coordinates: ["f5", "g6", "h7"],
    partial: "",
    valid: true,
  });
  expect(parseEntry("e4 f")).toEqual({
    coordinates: ["e4"],
    partial: "f",
    valid: true,
  });
  expect(parseEntry("e9")).toMatchObject({ valid: false });
  expect(parseEntry("e4ZZ")).toMatchObject({ valid: false });
});
it("shares partial button state and supports earlier edits without clearing the rest", () => {
  const q = newQuestion(
    makeItem("e4", "diagonal", "NE", "outward", "white", "visible"),
    3,
  );
  chooseRank(q, "5");
  expect(q.entry).toEqual([]);
  for (const s of ["f5", "g6", "h7"]) {
    chooseFile(q, s[0]);
    chooseRank(q, s[1]);
  }
  editChip(q, 1);
  chooseFile(q, "a");
  chooseRank(q, "1");
  expect(q.entry).toEqual(["f5", "a1", "h7"]);
  backspace(q);
  expect(q.entry).toEqual(["f5", "a1"]);
  chooseFile(q, "b");
  backspace(q);
  expect(q.partial).toBe("");
  clearEntry(q);
  expect(q.entry).toEqual([]);
});
