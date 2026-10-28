import { invoke } from "@tauri-apps/api/core";
import type { AppData } from "../types";
export let revision = 0;
export async function load() {
  const r = await invoke<{
    data: AppData | null;
    revision: number;
    edition: string;
  }>("load_state");
  revision = r.revision;
  return r;
}
export async function persist(data: AppData) {
  revision = await invoke<number>("save_state", { data, revision });
}
export async function validateBackup(text: string) {
  return invoke<{ attempts: number; exportedAt: string }>("validate_backup", {
    text,
  });
}
export async function restoreBackup(text: string) {
  const r = await invoke<{ data: AppData; revision: number }>(
    "restore_backup",
    { text, revision },
  );
  revision = r.revision;
  return r;
}
export async function resetProgress() {
  const r = await invoke<{ data: AppData; revision: number }>(
    "reset_progress",
    { revision },
  );
  revision = r.revision;
  return r;
}
