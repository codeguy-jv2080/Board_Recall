use crate::{database::Database, models::AppData};
use std::sync::Mutex;
pub struct Store(pub Mutex<Result<Database, String>>);
pub struct SmokeReport(pub Option<std::path::PathBuf>);
#[tauri::command]
pub fn smoke_mode(report: tauri::State<SmokeReport>) -> bool {
    report.0.is_some()
}
#[tauri::command]
pub async fn fit_smoke_viewport(
    app: tauri::AppHandle,
    report: tauri::State<'_, SmokeReport>,
    viewport_width: f64,
    viewport_height: f64,
) -> Result<[f64; 2], String> {
    if report.0.is_none() {
        return Err("Not in isolated smoke-test mode".into());
    }
    if !viewport_width.is_finite()
        || !viewport_height.is_finite()
        || viewport_width < 100.0
        || viewport_height < 100.0
    {
        return Err("Invalid test viewport".into());
    }
    #[cfg(desktop)]
    {
        use tauri::Manager;
        let args: Vec<String> = std::env::args().collect();
        let dimension = |flag: &str, default: f64| {
            args.iter()
                .position(|a| a == flag)
                .and_then(|n| args.get(n + 1))
                .and_then(|s| s.parse::<f64>().ok())
                .filter(|v| v.is_finite() && *v >= 320.0 && *v <= 2560.0)
                .unwrap_or(default)
        };
        let width = dimension("--smoke-width", 1024.0);
        let height = dimension("--smoke-height", 720.0);
        let window = app
            .get_webview_window("main")
            .ok_or("Test window not found")?;
        let size = window.inner_size().map_err(|e| e.to_string())?;
        window
            .set_size(tauri::PhysicalSize::new(
                (size.width as f64 * width / viewport_width).round() as u32,
                (size.height as f64 * height / viewport_height).round() as u32,
            ))
            .map_err(|e| e.to_string())?;
        Ok([width, height])
    }
    #[cfg(not(desktop))]
    {
        let _ = app;
        Err("Desktop test mode only".into())
    }
}
#[tauri::command]
pub async fn render_smoke_preview(
    app: tauri::AppHandle,
    report: tauri::State<'_, SmokeReport>,
    name: String,
) -> Result<(), String> {
    let path = report.0.as_ref().ok_or("Not in isolated smoke-test mode")?;
    if ![
        "home-light",
        "home-dark",
        "practice",
        "help",
        "neighbor-color",
        "neighbors-all",
        "neighbors-all-dark",
    ]
    .contains(&name.as_str())
    {
        return Err("Invalid test preview name".into());
    }
    // Render only this app's invisible, isolated test WebView, never the desktop.
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::OsStrExt;
        use tauri::Manager;
        use webview2_com::{
            CapturePreviewCompletedHandler,
            Microsoft::Web::WebView2::Win32::COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
        };
        use windows::{
            core::PCWSTR,
            Win32::{
                System::Com::{STGC_DEFAULT, STGM_CREATE, STGM_READWRITE, STGM_SHARE_EXCLUSIVE},
                UI::Shell::SHCreateStreamOnFileEx,
            },
        };
        let destination = path
            .parent()
            .ok_or("Invalid test directory")?
            .join(format!("{name}.png"));
        let (tx, rx) = std::sync::mpsc::channel();
        app.get_webview_window("main")
            .ok_or("Test window not found")?
            .with_webview(move |webview| {
                let error_tx = tx.clone();
                let result = (|| -> windows::core::Result<()> {
                    let wide: Vec<u16> = destination
                        .as_os_str()
                        .encode_wide()
                        .chain(Some(0))
                        .collect();
                    unsafe {
                        let stream = SHCreateStreamOnFileEx(
                            PCWSTR(wide.as_ptr()),
                            (STGM_CREATE | STGM_READWRITE | STGM_SHARE_EXCLUSIVE).0,
                            0,
                            true,
                            None,
                        )?;
                        let completion_stream = stream.clone();
                        let callback =
                            CapturePreviewCompletedHandler::create(Box::new(move |result| {
                                let result =
                                    result.and_then(|()| completion_stream.Commit(STGC_DEFAULT));
                                let _ = tx.send(result.map_err(|e| e.to_string()));
                                Ok(())
                            }));
                        webview.controller().CoreWebView2()?.CapturePreview(
                            COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
                            &stream,
                            &callback,
                        )
                    }
                })();
                if let Err(error) = result {
                    let _ = error_tx.send(Err(error.to_string()));
                }
            })
            .map_err(|e| e.to_string())?;
        tauri::async_runtime::spawn_blocking(move || {
            rx.recv_timeout(std::time::Duration::from_secs(8))
                .map_err(|e| e.to_string())?
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, path);
        Err("Windows test rendering only".into())
    }
}
#[tauri::command]
pub fn complete_smoke(
    app: tauri::AppHandle,
    report: tauri::State<SmokeReport>,
    result: serde_json::Value,
) -> Result<(), String> {
    let path = report.0.as_ref().ok_or("Not in isolated smoke-test mode")?;
    std::fs::write(
        path,
        serde_json::to_string_pretty(&result).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    app.exit(if result["passed"].as_bool() == Some(true) {
        0
    } else {
        1
    });
    Ok(())
}
#[tauri::command]
pub fn load_state(store: tauri::State<Store>) -> Result<serde_json::Value, String> {
    let mut guard = store.0.lock().map_err(|e| e.to_string())?;
    let db = guard.as_mut().map_err(|e| e.clone())?;
    db.apply_sweep_default()?;
    Ok(
        serde_json::json!({"data":db.load()?,"revision":db.revision()?,"edition":if cfg!(target_os="android"){"Android"}else if cfg!(feature="portable"){"Windows portable"}else if cfg!(debug_assertions){"Development"}else{"Windows installed"}}),
    )
}
#[tauri::command]
pub fn save_state(store: tauri::State<Store>, data: AppData, revision: u64) -> Result<u64, String> {
    store
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .as_mut()
        .map_err(|e| e.clone())?
        .save(&data, revision, false)
}
#[tauri::command]
pub fn validate_backup(text: String) -> Result<serde_json::Value, String> {
    let b = crate::backup::parse(&text)?;
    Ok(serde_json::json!({"attempts":b.data.attempts.len(),"exportedAt":b.exported_at}))
}
#[tauri::command]
pub fn reset_progress(
    store: tauri::State<Store>,
    revision: u64,
) -> Result<serde_json::Value, String> {
    let mut guard = store.0.lock().map_err(|e| e.to_string())?;
    let db = guard.as_mut().map_err(|e| e.clone())?;
    let (data, next) = db.reset_progress(revision)?;
    Ok(serde_json::json!({"data":data,"revision":next}))
}
#[tauri::command]
pub fn restore_backup(
    store: tauri::State<Store>,
    text: String,
    revision: u64,
) -> Result<serde_json::Value, String> {
    let backup = crate::backup::parse(&text)?;
    let mut guard = store.0.lock().map_err(|e| e.to_string())?;
    let db = guard.as_mut().map_err(|e| e.clone())?;
    if db.revision()? != revision {
        return Err("Progress changed; reload before restoring".into());
    }
    let next = db.save(&backup.data, revision, true)?;
    Ok(serde_json::json!({"data":backup.data,"revision":next}))
}
