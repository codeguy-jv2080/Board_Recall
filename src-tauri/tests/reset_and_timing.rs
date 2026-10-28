mod common;
use board_recall_lib::{database::Database, models::AppData};

fn history() -> AppData {
    let mut data = serde_json::to_value(common::empty()).unwrap();
    let item = "a1|name|-|-|white|visible";
    data["settings"]["theme"] = "dark".into();
    data["sessions"] = serde_json::json!([{"id":"s1","started":"2026-01-01T00:00:00Z","ended":"2026-01-01T00:01:00Z","activeMs":1200,"kind":"practice","scope":{"skills":["name"],"orientation":"white","visibility":"visible","order":"both","anchor":"all"},"itemIds":[item]}]);
    data["attempts"] = serde_json::json!([{"id":"a1","itemId":item,"sessionId":"s1","questionId":"q1","at":"2026-01-01T00:00:01Z","localDay":"2026-01-01","response":["a1"],"expected":["a1"],"result":"correct","first":true,"assisted":false,"interrupted":false,"responseMs":1200,"timingValid":true,"cause":"submit"}]);
    data["progress"][item] = serde_json::json!({"presentations":1,"completed":1,"firstCorrect":1,"firstIncorrect":0,"assisted":0,"retries":0,"skipped":0,"interrupted":0,"validTimings":[1200],"lastAttempt":"2026-01-01T00:00:01Z","lastUnassistedCorrect":"2026-01-01T00:00:01Z","successDays":["2026-01-01"],"nextReview":"2026-01-02T00:00:01Z","streak":1,"lastFailure":null});
    let scope = data["sessions"][0]["scope"].to_string();
    data["sweeps"][scope] =
        serde_json::json!({"pending":[item],"completed":[],"cycle":1,"sinceUnseen":0});
    serde_json::from_value(data).unwrap()
}

#[test]
fn reset_clears_progress_without_creating_any_backup() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    let original = history();
    db.save(&original, 0, false).unwrap();
    let (cleared, next) = db.reset_progress(1).unwrap();
    assert_eq!(next, 2);
    assert_eq!(
        serde_json::to_value(&cleared.settings).unwrap(),
        serde_json::to_value(&original.settings).unwrap()
    );
    assert!(
        cleared.attempts.is_empty()
            && cleared.progress.is_empty()
            && cleared.sweeps.is_empty()
            && cleared.sessions.is_empty()
    );
    assert!(!dir.path().join("recovery").exists());
    assert!(std::fs::read_dir(dir.path()).unwrap().all(|entry| entry
        .unwrap()
        .file_name()
        .to_string_lossy()
        .starts_with("board-recall.sqlite3")));
    drop(db);
    let reopened = Database::open(dir.path()).unwrap().load().unwrap().unwrap();
    assert!(reopened.attempts.is_empty() && reopened.progress.is_empty());
    assert_eq!(reopened.settings.theme, "dark");
}

#[test]
fn reset_rejects_stale_revision_and_never_uses_a_recovery_path() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    db.save(&history(), 0, false).unwrap();
    assert!(db.reset_progress(0).is_err());
    std::fs::write(dir.path().join("recovery"), b"blocked directory").unwrap();
    db.reset_progress(1).unwrap();
    assert!(db.load().unwrap().unwrap().attempts.is_empty());
    assert_eq!(db.revision().unwrap(), 2);
    assert_eq!(
        std::fs::read(dir.path().join("recovery")).unwrap(),
        b"blocked directory"
    );
}

#[test]
fn legacy_attempt_bytes_stay_immutable_when_new_untimed_attempts_are_added() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    let mut data = history();
    let legacy_json = serde_json::to_string(&data.attempts[0]).unwrap();
    assert!(!legacy_json.contains("timed"));
    db.save(&data, 0, false).unwrap();
    let mut session = data.sessions[0].clone();
    session.id = "s2".into();
    session.timed = Some(false);
    session.active_ms = 0;
    data.sessions.push(session);
    let mut attempt = data.attempts[0].clone();
    attempt.id = "a2".into();
    attempt.session_id = "s2".into();
    attempt.timed = Some(false);
    attempt.timing_valid = false;
    attempt.response_ms = 0;
    data.attempts.push(attempt);
    db.save(&data, 1, false).unwrap();
    let loaded = db.load().unwrap().unwrap();
    assert_eq!(
        serde_json::to_string(&loaded.attempts[0]).unwrap(),
        legacy_json
    );
    assert_eq!(loaded.attempts[1].timed, Some(false));
    data.attempts[1].response_ms = 42;
    assert!(db.save(&data, 2, false).is_err());
    data.attempts[1].response_ms = 0;
    data.sessions[1].active_ms = 42;
    assert!(db.save(&data, 2, false).is_err());
}

#[test]
fn sweep_upgrade_changes_only_schedule_and_preserves_history() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    let original = history();
    db.save(&original, 0, false).unwrap();
    let mut expected = serde_json::to_value(&original).unwrap();
    expected["settings"]["strategy"] = "sweep".into();
    db.apply_sweep_default().unwrap();
    assert_eq!(
        serde_json::to_value(db.load().unwrap().unwrap()).unwrap(),
        expected
    );
    assert_eq!(db.revision().unwrap(), 2);
    let conn = rusqlite::Connection::open(dir.path().join("board-recall.sqlite3")).unwrap();
    let raw: String = conn
        .query_row("SELECT data FROM attempts WHERE ordinal=0", [], |r| {
            r.get(0)
        })
        .unwrap();
    assert_eq!(raw, serde_json::to_string(&original.attempts[0]).unwrap());
    db.apply_sweep_default().unwrap();
    assert_eq!(db.revision().unwrap(), 2);
    // A subsequent explicit choice (including a restored backup) is preserved.
    db.save(&original, 2, true).unwrap();
    drop(db);
    let mut reopened = Database::open(dir.path()).unwrap();
    reopened.apply_sweep_default().unwrap();
    assert_eq!(
        serde_json::to_value(reopened.load().unwrap().unwrap()).unwrap(),
        serde_json::to_value(original).unwrap()
    );
    assert_eq!(reopened.revision().unwrap(), 3);
}

#[test]
fn sweep_upgrade_leaves_new_storage_empty_and_invalid_history_untouched() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    db.apply_sweep_default().unwrap();
    assert!(db.load().unwrap().is_none());
    assert_eq!(db.revision().unwrap(), 0);
    let invalid_dir = tempfile::tempdir().unwrap();
    let mut invalid = Database::open(invalid_dir.path()).unwrap();
    invalid.save(&history(), 0, false).unwrap();
    let conn = rusqlite::Connection::open(invalid_dir.path().join("board-recall.sqlite3")).unwrap();
    conn.execute(
        "UPDATE attempts SET data='invalid-json' WHERE ordinal=0",
        [],
    )
    .unwrap();
    assert!(invalid.apply_sweep_default().is_err());
    assert_eq!(invalid.revision().unwrap(), 1);
    let markers: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM metadata WHERE key='coverage_sweep_default'",
            [],
            |r| r.get(0),
        )
        .unwrap();
    assert_eq!(markers, 0);
}
