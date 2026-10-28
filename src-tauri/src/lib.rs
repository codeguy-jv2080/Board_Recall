pub mod backup;
mod commands;
pub mod database;
mod lifecycle;
pub mod migrations;
pub mod models;
pub mod paths;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Configure the bundled runtime before Tauri creates its Windows runtime.
    #[cfg(target_os = "windows")]
    if !cfg!(debug_assertions) {
        if let Ok(executable) = std::env::current_exe() {
            if let Some(parent) = executable.parent() {
                std::env::set_var(
                    "WEBVIEW2_BROWSER_EXECUTABLE_FOLDER",
                    parent.join("WebViewRuntime"),
                );
            }
        }
    }
    #[cfg(target_os="windows")]
 std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disable-background-networking --disable-component-update --disable-sync --disable-domain-reliability --disable-breakpad --no-first-run --disable-features=AutofillServerCommunication,OptimizationHints,MediaRouter");
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            commands::load_state,
            commands::save_state,
            commands::validate_backup,
            commands::restore_backup,
            commands::reset_progress,
            commands::smoke_mode,
            commands::fit_smoke_viewport,
            commands::render_smoke_preview,
            commands::complete_smoke
        ])
        .setup(|app| {
            let arguments: Vec<String> = std::env::args().collect();
            let smoke_root = arguments
                .iter()
                .position(|a| a == "--smoke-test")
                .and_then(|n| arguments.get(n + 1))
                .map(std::path::PathBuf::from);
            let root = smoke_root
                .clone()
                .map(Ok)
                .unwrap_or_else(|| paths::storage_root(app));
            app.manage(commands::SmokeReport(
                smoke_root.as_ref().map(|p| p.join("report.json")),
            ));
            let database = root
                .as_ref()
                .map_err(Clone::clone)
                .and_then(|p| database::Database::open(p));
            app.manage(commands::Store(std::sync::Mutex::new(database)));
            if let Some(test_root) = &smoke_root {
                let report = test_root.join("report.json");
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(40));
                    if !report.exists() {
                        let _ = std::fs::write(report, "{\"passed\":false,\"error\":\"Packaged renderer self-test timed out\"}");
                        handle.exit(1);
                    }
                });
            }
            #[cfg(desktop)]
            {
                let test_size = |flag: &str, fallback: f64| -> f64 {
                    if smoke_root.is_none() { return fallback; }
                    arguments.iter().position(|a| a == flag)
                        .and_then(|n| arguments.get(n + 1))
                        .and_then(|v| v.parse::<f64>().ok())
                        .filter(|v| v.is_finite() && *v >= 320.0 && *v <= 2560.0)
                        .unwrap_or(fallback)
                };
                let mut builder = tauri::WebviewWindowBuilder::new(
                    app,
                    "main",
                    tauri::WebviewUrl::App("index.html".into()),
                )
                .title("Board Recall")
                .inner_size(test_size("--smoke-width", 1024.0), test_size("--smoke-height", 720.0))
                .min_inner_size(if smoke_root.is_some() { 320.0 } else { 680.0 }, 480.0)
                .visible(smoke_root.is_none())
                .skip_taskbar(smoke_root.is_some());
                if let Ok(root) = root {
                    builder = builder.data_directory(root.join("WebViewProfile"));
                }
                #[cfg(target_os = "windows")]
                {
                    if !cfg!(debug_assertions) {
                        let exe = std::env::current_exe()?;
                        let parent = exe.parent().unwrap();
                        let local = parent.join("WebViewRuntime");
                        if local.is_dir() {
                            std::env::set_var("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", &local);
                        }
                    }
                }
                builder.build()?;
            }
            lifecycle::install(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Board Recall could not start");
}
