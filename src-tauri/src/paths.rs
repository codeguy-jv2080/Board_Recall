use std::path::{Path, PathBuf};
#[cfg(target_os = "android")]
use tauri::Manager;
pub fn portable_root(executable: &Path) -> Result<PathBuf, String> {
    Ok(executable
        .parent()
        .ok_or("Cannot locate application folder")?
        .join("data"))
}
pub fn storage_root(app: &tauri::App) -> Result<PathBuf, String> {
    #[cfg(target_os = "android")]
    {
        return app.path().app_local_data_dir().map_err(|e| e.to_string());
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = app;
        if cfg!(debug_assertions) {
            return Ok(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../.local-data/development"));
        }
        if cfg!(feature = "portable") {
            return portable_root(&std::env::current_exe().map_err(|e| e.to_string())?);
        }
        let base = std::env::var_os("LOCALAPPDATA")
            .ok_or("Windows local application data directory is unavailable")?;
        Ok(PathBuf::from(base).join("Board Recall/Installed"))
    }
}
