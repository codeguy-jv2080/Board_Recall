use rusqlite::Connection;
pub fn migrate(c: &Connection) -> Result<(), String> {
    let v: i32 = c
        .query_row("PRAGMA user_version", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    match v {
        0 => c
            .execute_batch(concat!(
                "BEGIN IMMEDIATE;",
                include_str!("../migrations/0001_initial.sql"),
                "COMMIT;"
            ))
            .map_err(|e| e.to_string()),
        1 => Ok(()),
        _ => {
            Err("This database was created by a newer application. It has not been changed.".into())
        }
    }
}
