import type { AppData, Item, Scope } from "../types";
import { inventory, scoped } from "../core/inventory";
import { totals } from "../core/coverage";
import { retained } from "../core/retention";
import { squares, answer } from "../core/geometry";
import { skillNames } from "./practice";
import { esc } from "./answer-controls";
import { scopeLabel } from "./scope";
function row(data: AppData, label: string, items: Item[]) {
  const t = totals(data, items);
  return `<tr><th>${esc(label)}</th><td>${t.encountered}/${t.total}</td><td>${t.tested}/${t.total}</td><td>${t.retained}/${t.total}</td><td>${t.due}</td></tr>`;
}
export function dashboard(
  data: AppData,
  scope: Scope,
  selectedAnchor: string | null,
  pendingReset = false,
) {
  const selected = scoped(scope),
    whole = totals(data, inventory),
    sel = totals(data, selected),
    unique = totals(data, inventory, true);
  const wholeRows = (
    [
      "name",
      "color",
      "neighbor",
      "neighbor-color",
      "neighbors-all",
      "diagonal",
      "line",
    ] as const
  )
    .map((k) =>
      row(
        data,
        skillNames[k],
        inventory.filter((i) => i.skill === k),
      ),
    )
    .join("");
  const rows = (
    [
      "name",
      "color",
      "neighbor",
      "neighbor-color",
      "neighbors-all",
      "diagonal",
      "line",
    ] as const
  )
    .map((k) =>
      row(
        data,
        skillNames[k],
        selected.filter((i) => i.skill === k),
      ),
    )
    .join("");
  const splitRows = (["white", "black"] as const)
    .flatMap((o) =>
      (["outward", "reverse"] as const).map((order) =>
        row(
          data,
          `Diagonals · ${o} · ${order} · ${scope.visibility}`,
          inventory.filter(
            (i) =>
              i.skill === "diagonal" &&
              i.orientation === o &&
              i.order === order &&
              i.visibility === scope.visibility &&
              (scope.anchor === "all" || i.anchor === scope.anchor),
          ),
        ),
      ),
    )
    .join("");
  const detail = selectedAnchor
    ? selected.filter((i) => i.anchor === selectedAnchor)
    : [];
  const timings = new Map<string, number[]>();
  for (const a of data.attempts) {
    if (
      !a.timingValid ||
      a.result !== "correct" ||
      !selected.some((i) => i.id === a.itemId)
    )
      continue;
    const i = inventory.find((i) => i.id === a.itemId)!;
    const k = `${skillNames[i.skill]} · ${i.orientation ?? "independent"} · ${i.visibility} · ${i.order ?? "single"} · ${answer(i).length} square(s)`;
    const v = timings.get(k) ?? [];
    v.push(a.responseMs);
    timings.set(k, v);
  }
  const first = data.attempts.filter(
    (a) =>
      a.first &&
      !a.assisted &&
      a.result !== "skipped" &&
      selected.some((i) => i.id === a.itemId),
  );
  return `<section class="page-intro"><div class="eyebrow">Coverage & retention</div><div class="coverage-heading"><h1>Every anchor. Every direction.</h1><button data-action="reset-coverage" class="danger">Reset coverage</button></div><p>Encountered means shown. Tested means a graded attempt. Retained means delayed, unaided recall under the rule below.</p></section>${pendingReset ? `<section class="notice reset-confirmation" role="alert"><h2>Reset all coverage and practice history?</h2><p>This clears attempts, sessions, retention, review schedules, Coverage Sweeps and no-repeat cycles for this edition. Your drill settings, board view and appearance stay the same.</p><div class="button-row"><button data-action="cancel-reset">Cancel</button><button data-action="confirm-reset" class="danger">Reset coverage and history</button></div></section>` : ""}<div class="metrics"><div class="panel"><strong>${whole.tested.toLocaleString()} / ${whole.total.toLocaleString()}</strong><span>Whole curriculum · tested variants</span></div><div class="panel"><strong>${sel.tested} / ${sel.total}</strong><span>Selected scope · tested variants</span></div><div class="panel"><strong>${sel.retained} / ${sel.total}</strong><span>Selected scope · retained</span></div></div><p class="scope-banner">Active filters: ${esc(scopeLabel(scope))}. Color ignores orientation and visibility filters. ${!data.settings.supporting ? "Supporting drills are disabled for practice but remain in curriculum totals." : ""}</p><div class="panel"><h2>Whole-curriculum coverage</h2><p class="muted">Both views, every valid visibility and order, including disabled supporting skills.</p><div class="table-scroll"><table><thead><tr><th>Skill</th><th>Encountered</th><th>Tested</th><th>Retained</th><th>Due</th></tr></thead><tbody>${wholeRows}</tbody></table></div></div><div class="panel"><h2>Selected-scope coverage</h2><div class="table-scroll"><table><thead><tr><th>Skill</th><th>Encountered</th><th>Tested</th><th>Retained</th><th>Due</th></tr></thead><tbody>${rows}</tbody></table></div><h3>Diagonal breakdown</h3><div class="table-scroll"><table><thead><tr><th>Order / view</th><th>Encountered</th><th>Tested</th><th>Retained</th><th>Due</th></tr></thead><tbody>${splitRows}</tbody></table></div><p class="muted">Whole-curriculum distinct content: ${unique.tested}/${unique.total} tested. One-square outward/reverse rays share a content total; requested-order attempts remain separately recorded.</p></div><div class="panel"><h2>64-anchor register</h2><p class="muted">Choose an anchor to inspect the selected scope. The register is never shown during a question.</p><div class="anchor-map">${squares
    .map((a) => {
      const t = totals(
        data,
        selected.filter((i) => i.anchor === a),
      );
      return `<button data-anchor-detail="${a}" class="${a === selectedAnchor ? "selected" : ""}" aria-label="${a}, ${t.tested} of ${t.total} tested, ${t.due} due"><strong>${a}</strong><small>${t.tested}/${t.total}</small></button>`;
    })
    .join("")}</div>${
    selectedAnchor
      ? `<h3>${selectedAnchor} · ${detail.length} valid task variants</h3><div class="item-list">${
          detail
            .map((i) => {
              const p = data.progress[i.id];
              return `<div><span>${skillNames[i.skill]} ${i.direction ?? ""} ${i.order ?? ""}</span><span>${!p?.completed ? "Untested" : retained(p) ? "Retained" : p.firstIncorrect ? "Tested · error history" : "Tested"}${p?.assisted ? " · assisted" : ""}${p?.nextReview && Date.parse(p.nextReview) <= Date.now() ? " · due" : ""}</span><small>${i.orientation ?? "independent"} · ${i.visibility} · last: ${p?.lastAttempt ? new Date(p.lastAttempt).toLocaleDateString() : "never"}</small></div>`;
            })
            .join("") || "<p>No items match this scope.</p>"
        }</div>`
      : ""
  }</div><div class="panel"><h2>Accuracy and speed</h2><p>Unaided first-attempt accuracy: ${first.length ? `${Math.round((first.filter((a) => a.result === "correct").length / first.length) * 100)}% (${first.filter((a) => a.result === "correct").length}/${first.length})` : "No tested attempts in this scope"}.</p><p class="muted">Timing groups use timed, correct, unaided, uninterrupted first attempts. Untimed drills do not add timing samples. Different sequence lengths are not compared.</p>${
    [...timings]
      .map(([k, v]) => {
        v.sort((a, b) => a - b);
        return `<p>${esc(k)}: <strong>${(v[Math.floor(v.length / 2)] / 1000).toFixed(1)} s median</strong> · ${v.length} samples</p>`;
      })
      .join("") || "<p>No comparable timing samples yet.</p>"
  }</div><div class="panel"><h2>What “retained” means here</h2><p>At least three unassisted first-attempt successes on separate local calendar days, with a successful retest at least seven days after the first. Later failures restart the review sequence. Immediate retries do not count. Each orientation and visibility mode is tracked independently.</p><p class="muted">This is a provisional application rule, not scientific proof of permanent mastery or guaranteed improvement.</p></div>`;
}
