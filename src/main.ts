import "./styles.css";
import "./home.css";
import "./themes.css";
import "./help.css";
import { App } from "./app";
import { invoke } from "@tauri-apps/api/core";
import { smoke } from "./smoke";
const app = new App(document.getElementById("app")!);
void app.start().then(async () => {
  if (await invoke<boolean>("smoke_mode")) await smoke(app);
});
