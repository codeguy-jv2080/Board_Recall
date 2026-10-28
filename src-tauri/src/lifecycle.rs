#[cfg(desktop)]
use tauri::{Emitter, Manager};
pub fn install(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    #[cfg(desktop)]
    if let Some(window) = app.get_webview_window("main") {
        let handle = app.handle().clone();
        window.on_window_event(move |e| {
            if let tauri::WindowEvent::Focused(false) = e {
                let _ = handle.emit("app-background", ());
            }
        });
    }
    let _ = app;
    Ok(())
}
