import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
export async function readBackup() {
  const path = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Board Recall backup", extensions: ["json"] }],
  });
  return typeof path === "string" ? await readTextFile(path) : null;
}
export async function writeBackup(text: string) {
  const path = await save({
    defaultPath: "Board Recall Backup.json",
    filters: [{ name: "Board Recall backup", extensions: ["json"] }],
  });
  if (path) await writeTextFile(path, text);
  return !!path;
}
