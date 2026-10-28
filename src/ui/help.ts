import readme from "../../README.md?raw";
import coverage from "../../docs/coverage-and-retention.md?raw";
import { esc } from "./answer-controls";

const guide = readme.slice(
  readme.indexOf("## Quick start"),
  readme.indexOf("## Build and verification"),
);
const headingId = (text: string) =>
  "help-" +
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");

// The bundled guide uses this small Markdown subset. Escape all source HTML;
// only the known, bundled documentation link is made interactive.
function inline(text: string): string {
  let html = "",
    offset = 0;
  for (const match of text.matchAll(
    /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g,
  )) {
    html += esc(text.slice(offset, match.index));
    const [, code, bold, label, href] = match;
    html +=
      code !== undefined
        ? `<code>${esc(code)}</code>`
        : bold !== undefined
          ? `<strong>${inline(bold)}</strong>`
          : href === "docs/coverage-and-retention.md"
            ? `<a href="#help-coverage-details">${esc(label)}</a>`
            : esc(label);
    offset = match.index + match[0].length;
  }
  return html + esc(text.slice(offset));
}

export function guideHtml(markdown: string): string {
  const lines = markdown.trim().split(/\r?\n/);
  const blocks: string[] = [];
  const cells = (line: string) =>
    line
      .trim()
      .slice(1, -1)
      .split("|")
      .map((s) => inline(s.trim()));
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const heading = /^(#{1,4}) (.+)$/.exec(line);
    if (heading) {
      const level = Math.max(2, heading[1].length);
      blocks.push(
        `<h${level} id="${headingId(heading[2])}">${inline(heading[2])}</h${level}>`,
      );
      i++;
    } else if (
      line.startsWith("|") &&
      /^\|[ :|\-]+\|$/.test(lines[i + 1] ?? "")
    ) {
      const headers = cells(line)
        .map((c) => `<th scope="col">${c}</th>`)
        .join("");
      const rows: string[] = [];
      i += 2;
      while (lines[i]?.startsWith("|")) {
        rows.push(
          `<tr>${cells(lines[i++])
            .map((c) => `<td>${c}</td>`)
            .join("")}</tr>`,
        );
      }
      blocks.push(
        `<div class="help-table" tabindex="0" role="region" aria-label="Guide table"><table><thead><tr>${headers}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`,
      );
    } else if (/^(?:- |\d+\. )/.test(line)) {
      const ordered = /^\d/.test(line),
        items: string[] = [];
      const pattern = ordered ? /^\d+\. / : /^- /;
      while (pattern.test(lines[i] ?? ""))
        items.push(`<li>${inline(lines[i++].replace(pattern, ""))}</li>`);
      const tag = ordered ? "ol" : "ul";
      blocks.push(`<${tag}>${items.join("")}</${tag}>`);
    } else {
      const paragraph: string[] = [line];
      i++;
      while (lines[i]?.trim() && !/^(?:#|\||- |\d+\. )/.test(lines[i]))
        paragraph.push(lines[i++]);
      blocks.push(`<p>${inline(paragraph.join(" "))}</p>`);
    }
  }
  return blocks.join("");
}

export function showHelp(onClose: () => void, paused: boolean) {
  const dialog = document.createElement("dialog");
  dialog.className = "help-dialog";
  dialog.setAttribute("aria-labelledby", "help-title");
  const topics = Array.from(
    guide.matchAll(/^## (.+)$/gm),
    (match) => `<a href="#${headingId(match[1])}">${esc(match[1])}</a>`,
  ).join("");
  dialog.innerHTML = `<header class="help-header"><h1 id="help-title">Help</h1><button type="button" data-close-help autofocus>Close</button></header><div class="help-content"><p class="help-intro">${paused ? "Your question is paused. Close Help, then choose Resume when you’re ready." : "Your guide to Board Recall. Available offline."}</p><div class="help-topics" role="navigation" aria-label="Help topics">${topics}</div>${guideHtml(guide)}<details id="help-coverage-details"><summary>Detailed coverage and retention rules</summary>${guideHtml(coverage)}</details></div>`;
  dialog.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>(
      "button,a",
    );
    if (target?.hasAttribute("data-close-help")) dialog.close();
    if (target?.matches('a[href^="#"]')) {
      event.preventDefault();
      const section = dialog.querySelector<HTMLElement>(
        target.getAttribute("href")!,
      );
      if (section instanceof HTMLDetailsElement) section.open = true;
      section?.scrollIntoView({ block: "start" });
    }
  });
  dialog.addEventListener(
    "close",
    () => {
      dialog.remove();
      onClose();
    },
    { once: true },
  );
  document.body.append(dialog);
  dialog.showModal();
}
