import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync, spawn } from "node:child_process";
import { build } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, ".build", "android-keypad-layout");
fs.mkdirSync(output, { recursive: true });
const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index < 0 ? undefined : args[index + 1];
};
const capture = args.includes("--screenshot");
const selectedScenario = option("--scenario");
const selectedViewport = option("--viewport");
if (capture && (!selectedScenario || !selectedViewport))
  throw new Error(
    "Use --screenshot --viewport 390x780 --scenario Android/neighbor/visible/untimed/white/empty",
  );
if (selectedViewport && !/^\d+x\d+$/.test(selectedViewport))
  throw new Error("Viewport must be WIDTHxHEIGHT.");
const artifactName = selectedScenario
  ? `${selectedViewport ?? "all"}-${selectedScenario.replaceAll(/[^a-zA-Z0-9-]/g, "-")}`
  : "fixture";
const browser = [
  process.env.BOARD_RECALL_HEADLESS_BROWSER,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find((value) => value && fs.existsSync(value));
if (!browser)
  throw new Error(
    "Installed Chrome or Edge is required for the server-free layout check.",
  );

const result = await build({
  configFile: false,
  root,
  logLevel: "error",
  build: {
    write: false,
    minify: false,
    target: "es2022",
    lib: {
      entry: path.join(root, "tests/android-layout-fixture.ts"),
      formats: ["iife"],
      name: "BoardRecallLayout",
    },
  },
});
const bundle = (Array.isArray(result) ? result : [result])
  .flatMap((item) => item.output)
  .filter((item) => item.type === "chunk")
  .map((item) => item.code)
  .join("\n");
// Match the application's stylesheet import order, including header/theme rules.
// Keep the comparison stable after this keypad change is committed; HEAD would
// otherwise become the new layout and cease to represent the former keypad.
const baselineRef =
  process.env.BOARD_RECALL_LAYOUT_BASELINE ||
  "8c194483ae7e5a4b4a2c9130bb19a0706ecec67b";
const stylesheets = [
  "src/styles.css",
  "src/home.css",
  "src/themes.css",
  "src/help.css",
];
const baselineCss = stylesheets
  .map((file) =>
    execFileSync("git", ["show", `${baselineRef}:${file}`], {
      cwd: root,
      encoding: "utf8",
      windowsHide: true,
    }),
  )
  .join("\n");
const currentCss = stylesheets
  .map((file) => fs.readFileSync(path.join(root, file), "utf8"))
  .join("\n");
const viewports = selectedViewport
  ? [selectedViewport.split("x").map(Number)]
  : [
      [360, 640],
      [390, 780],
      [412, 860],
      [320, 568],
      [640, 360],
      [780, 390],
      [860, 412],
    ];
const payload = JSON.stringify({
  bundle,
  baselineCss,
  currentCss,
  viewports,
  capture,
  selectedScenario,
}).replaceAll("<", "\\u003c");
const html = `<!doctype html><meta charset="utf-8"><title>Board Recall isolated layout verification</title>
<style>html,body{margin:0}iframe{border:0;display:block;position:absolute;left:0;top:0}</style>
<pre id="layout-report">pending</pre><script>
const config=${payload}; const results=[];
let index=0; let frame;
function next(){
  if(index===config.viewports.length){
    if(frame && !config.capture)frame.remove();
    if(config.capture)document.getElementById('layout-report').style.display='none';
    document.getElementById('layout-report').textContent=btoa(unescape(encodeURIComponent(JSON.stringify(results))));
    return;
  }
  if(frame)frame.remove();
  const [width,height]=config.viewports[index++];
  frame=document.createElement('iframe');frame.style.width=width+'px';frame.style.height=height+'px';
  frame.srcdoc='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<style id="baseline-css">'+config.baselineCss+'</style><style id="current-css">'+config.currentCss+'</style><div id="app"></div>'+
    '<script>window.__BOARD_RECALL_LAYOUT__='+JSON.stringify({width,height,scenario:config.selectedScenario,capture:config.capture})+';</'+'script>'+
    '<script>'+config.bundle.replaceAll('</'+'script','<\\\\/'+'script')+'</'+'script>';
  document.body.append(frame);
}
window.addEventListener('message',event=>{
 if(event.source===frame?.contentWindow && event.data?.type==='board-recall-layout'){
  results.push(event.data);setTimeout(next,0);
 }
});next();
</script>`;
const fixture = path.join(output, `${artifactName}.html`);
fs.writeFileSync(fixture, html);
const stdout = await new Promise((resolve, reject) => {
  const process = spawn(
    browser,
    [
      "--headless",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-component-update",
      "--disable-sync",
      "--disable-extensions",
      `--user-data-dir=${path.join(output, capture ? "chromium-screenshot-profile" : "chromium-profile")}`,
      "--force-device-scale-factor=1",
      capture
        ? `--window-size=${Math.max(500, viewports[0][0])},${viewports[0][1] + 120}`
        : "--window-size=1000,1000",
      "--virtual-time-budget=60000",
      "--dump-dom",
      ...(capture
        ? [`--screenshot=${path.join(output, `${artifactName}.png`)}`]
        : []),
      pathToFileURL(fixture).href,
    ],
    { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
  );
  let text = "",
    errors = "";
  process.stdout.on("data", (chunk) => {
    text += chunk;
  });
  process.stderr.on("data", (chunk) => {
    errors += chunk;
  });
  process.on("error", reject);
  process.on("exit", (code) =>
    code === 0
      ? resolve(text)
      : reject(
          new Error(`Headless browser exited ${code}: ${errors.slice(-2000)}`),
        ),
  );
});
const match = /<pre id="layout-report"[^>]*>([A-Za-z0-9+/=]+)<\/pre>/.exec(
  stdout,
);
if (!match || match[1] === "pending") {
  fs.writeFileSync(path.join(output, "incomplete-dom.html"), stdout);
  throw new Error(
    "The isolated layout fixture did not complete. See .build/android-keypad-layout/incomplete-dom.html.",
  );
}
const reports = JSON.parse(Buffer.from(match[1], "base64").toString("utf8"));
const report = {
  engine: path.basename(browser),
  baselineRef,
  server: false,
  viewports: reports,
  scenarios: reports.reduce((total, item) => total + item.scenarios, 0),
  checks: reports.reduce((total, item) => total + item.checks, 0),
  failed: reports.reduce((total, item) => total + item.failures.length, 0),
};
fs.writeFileSync(
  path.join(output, selectedScenario ? `${artifactName}.json` : "report.json"),
  JSON.stringify(report, null, 2),
);
for (const item of reports)
  console.log(
    `${item.viewport.width}×${item.viewport.height}: ${item.scenarios} scenarios, ${item.checks} checks, ${item.failures.length} failures`,
  );
console.log(
  `Report: ${path.join(output, selectedScenario ? `${artifactName}.json` : "report.json")}`,
);
if (capture)
  console.log(`Screenshot: ${path.join(output, `${artifactName}.png`)}`);
if (report.failed) {
  for (const item of reports)
    for (const failure of item.failures.slice(0, 3))
      console.error(JSON.stringify({ viewport: item.viewport, ...failure }));
  process.exitCode = 1;
}
