import { listen } from "@tauri-apps/api/event";
export async function onBackground(callback: () => void) {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) callback();
  });
  window.addEventListener("blur", callback);
  window.addEventListener("board-recall-background", callback);
  await listen("app-background", callback);
}
