use crate::models::AppData;
use rusqlite::{params, Connection, OptionalExtension};
use std::path::{Path, PathBuf};
pub struct Database {
    pub connection: Connection,
    pub root: PathBuf,
}
impl Database {
    pub fn open(root: &Path) -> Result<Self, String> {
        std::fs::create_dir_all(root).map_err(|e|format!("Cannot write application storage: {e}. Choose a writable portable folder if using portable."))?;
        let connection =
            Connection::open(root.join("board-recall.sqlite3")).map_err(|e| e.to_string())?;
        connection
            .busy_timeout(std::time::Duration::from_secs(5))
            .map_err(|e| e.to_string())?;
        let integrity: String = connection
            .query_row("PRAGMA quick_check", [], |r| r.get(0))
            .map_err(|e| format!("Database cannot be read; original data preserved: {e}"))?;
        if integrity != "ok" {
            return Err("Database integrity check failed; original data preserved".into());
        }
        crate::migrations::migrate(&connection)?;
        connection
            .execute_batch(
                "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;",
            )
            .map_err(|e| e.to_string())?;
        Ok(Self {
            connection,
            root: root.into(),
        })
    }
    pub fn revision(&self) -> Result<u64, String> {
        self.connection
            .query_row("SELECT value FROM metadata WHERE key='revision'", [], |r| {
                r.get::<_, String>(0)
            })
            .map_err(|e| e.to_string())?
            .parse()
            .map_err(|_| "Invalid database revision".into())
    }
    pub fn load(&self) -> Result<Option<AppData>, String> {
        Self::load_from(&self.connection)
    }
    fn load_from(connection: &Connection) -> Result<Option<AppData>, String> {
        let raw: Option<String> = connection
            .query_row("SELECT data FROM state WHERE id=1", [], |r| r.get(0))
            .optional()
            .map_err(|e| e.to_string())?;
        let Some(raw) = raw else { return Ok(None) };
        let mut data: AppData = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
        let mut query = connection
            .prepare("SELECT data FROM attempts ORDER BY ordinal")
            .map_err(|e| e.to_string())?;
        let rows = query
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            data.attempts.push(
                serde_json::from_str(&row.map_err(|e| e.to_string())?)
                    .map_err(|e| e.to_string())?,
            )
        }
        data.validate()?;
        Ok(Some(data))
    }
    pub fn apply_sweep_default(&mut self) -> Result<(), String> {
        let tx = self
            .connection
            .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
            .map_err(|e| e.to_string())?;
        let applied: Option<String> = tx
            .query_row(
                "SELECT value FROM metadata WHERE key='coverage_sweep_default'",
                [],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        if applied.is_some() {
            return Ok(());
        }
        // Validate existing records, then change only the requested setting.
        // The attempts table and every practice collection remain untouched.
        if Self::load_from(&tx)?.is_some() {
            let revision: String = tx
                .query_row("SELECT value FROM metadata WHERE key='revision'", [], |r| {
                    r.get(0)
                })
                .map_err(|e| e.to_string())?;
            let next = revision
                .parse::<u64>()
                .map_err(|_| "Invalid database revision")?
                .checked_add(1)
                .ok_or("Database revision overflow")?;
            tx.execute(
                "UPDATE state SET data=json_set(data,'$.settings.strategy','sweep') WHERE id=1",
                [],
            )
            .map_err(|e| e.to_string())?;
            tx.execute(
                "UPDATE metadata SET value=?1 WHERE key='revision'",
                [next.to_string()],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.execute(
            "INSERT INTO metadata(key,value) VALUES ('coverage_sweep_default','1')",
            [],
        )
        .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())
    }
    pub fn save(&mut self, data: &AppData, revision: u64, replace: bool) -> Result<u64, String> {
        data.validate()?;
        if self.revision() != Ok(revision) {
            return Err("Storage changed in another instance. Reopen the app before saving; no data was replaced.".into());
        }
        let next = revision + 1;
        let tx = self.connection.transaction().map_err(|e| e.to_string())?;
        if replace {
            tx.execute("DELETE FROM attempts", [])
                .map_err(|e| e.to_string())?;
        }
        let count: i64 = tx
            .query_row("SELECT COUNT(*) FROM attempts", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if (data.attempts.len() as i64) < count {
            return Err(
                "Refusing to remove attempt history without an explicit reset or restore".into(),
            );
        }
        for (n, a) in data.attempts.iter().enumerate() {
            let json = serde_json::to_string(a).map_err(|e| e.to_string())?;
            if (n as i64) < count {
                let old: String = tx
                    .query_row(
                        "SELECT data FROM attempts WHERE ordinal=?1",
                        [n as i64],
                        |r| r.get(0),
                    )
                    .map_err(|e| e.to_string())?;
                if old != json {
                    return Err("Refusing to overwrite an existing attempt".into());
                }
            } else {
                tx.execute(
                    "INSERT INTO attempts(id,ordinal,data) VALUES (?1,?2,?3)",
                    params![a.id, n as i64, json],
                )
                .map_err(|e| e.to_string())?;
            }
        }
        let mut state = data.clone();
        state.attempts.clear();
        tx.execute("INSERT INTO state(id,data) VALUES (1,?1) ON CONFLICT(id) DO UPDATE SET data=excluded.data",[serde_json::to_string(&state).map_err(|e|e.to_string())?]).map_err(|e|e.to_string())?;
        tx.execute(
            "UPDATE metadata SET value=?1 WHERE key='revision'",
            [next.to_string()],
        )
        .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        Ok(next)
    }
    pub fn reset_progress(&mut self, revision: u64) -> Result<(AppData, u64), String> {
        if self.revision()? != revision {
            return Err("Progress changed; reopen the app before resetting".into());
        }
        let mut data = self.load()?.ok_or("No saved progress to reset")?;
        data.progress.clear();
        data.attempts.clear();
        data.sessions.clear();
        data.sweeps.clear();
        data.anchor_cycle = None;
        let next = self.save(&data, revision, true)?;
        Ok((data, next))
    }
}
