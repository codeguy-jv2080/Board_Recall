import type { Settings } from "../types";
import { squares } from "../core/geometry";
import { skillNames } from "./practice";

export function settings(s: Settings) {
  return `<div class="settings-grid">
    <fieldset><legend>Build a mixed drill</legend>${(["neighbor", "neighbor-color", "neighbors-all", "diagonal", "name", "color", "line"] as const).map((k) => `<label class="check"><input type="checkbox" name="skill" value="${k}" ${s.skills.includes(k) ? "checked" : ""} ${!s.supporting && ["name", "color", "line"].includes(k) ? "disabled" : ""}>${skillNames[k]}${["neighbor-color", "neighbors-all"].includes(k) ? " · hidden board" : ""}</label>`).join("")}
    <label class="check supporting"><input id="supporting" type="checkbox" ${s.supporting ? "checked" : ""}>Include supporting drills</label></fieldset>
    <div><label class="field">Board visibility<select id="visibility"><option value="visible" ${s.visibility === "visible" ? "selected" : ""}>Visible</option><option value="preview" ${s.visibility === "preview" ? "selected" : ""}>Preview then hide</option><option value="hidden" ${s.visibility === "hidden" ? "selected" : ""}>Hidden</option></select></label>
    <label class="field">Preview seconds<input id="previewSeconds" type="number" min="0.5" max="30" step="0.5" value="${s.previewSeconds}"></label>
    <label class="field">Sequence order<select id="order"><option value="both" ${s.order === "both" ? "selected" : ""}>Both orders</option><option value="outward" ${s.order === "outward" ? "selected" : ""}>Anchor toward edge</option><option value="reverse" ${s.order === "reverse" ? "selected" : ""}>Edge toward anchor</option></select></label></div>
    <div><label class="field">Anchor focus<select id="anchor" ${s.strategy === "anchors" ? "disabled" : ""}><option value="all">All 64 anchors</option>${squares.map((a) => `<option ${s.strategy !== "anchors" && s.anchor === a ? "selected" : ""}>${a}</option>`).join("")}</select></label>
    <label class="field">Question schedule<select id="strategy"><option value="sweep" ${s.strategy === "sweep" ? "selected" : ""}>Coverage Sweep · resumable</option><option value="balanced" ${s.strategy === "balanced" ? "selected" : ""}>Balanced learning & review</option><option value="neighbors" ${s.strategy === "neighbors" ? "selected" : ""}>All-neighbors rounds</option><option value="anchors" ${s.strategy === "anchors" ? "selected" : ""}>No-repeat · all 64 anchors</option></select></label></div>
    ${s.strategy === "anchors" ? '<p class="settings-help">One question per anchor across all 64 squares, with no review repeats. The round ends after 64, even with time left. Every new round starts fresh with all 64 anchors and a fresh timer. Skipping moves on; Retry stays on the same question.</p>' : ""}
    <p class="settings-help">Square naming needs a visible board or a preview. Square color, Neighbor name + color, and All neighbors at once always hide the board until Reveal or checking.</p>
    <div class="cold-option"><button data-action="cold">Cold recall check →</button><p>Sample ${s.coldCount} hidden neighbor/line questions before warming up. Corrections are saved in the optional Last round report.</p></div>
  </div>`;
}
