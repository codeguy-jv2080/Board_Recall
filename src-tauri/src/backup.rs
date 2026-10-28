use crate::models::Backup;
pub fn parse(text: &str) -> Result<Backup, String> {
    if text.len() > 100 * 1024 * 1024 {
        return Err("Backup exceeds 100 MiB limit".into());
    }
    let backup: Backup =
        serde_json::from_str(text).map_err(|e| format!("Malformed backup: {e}"))?;
    backup.validate()?;
    Ok(backup)
}
