mod common;
use board_recall_lib::database::Database;
#[test]
fn schema_is_created_once_and_reopening_preserves_preferences() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    let mut d = common::empty();
    d.settings.orientation = "black".into();
    db.save(&d, 0, false).unwrap();
    drop(db);
    let db = Database::open(dir.path()).unwrap();
    let version: i32 = db
        .connection
        .query_row("PRAGMA user_version", [], |r| r.get(0))
        .unwrap();
    assert_eq!(version, 1);
    assert_eq!(db.load().unwrap().unwrap().settings.orientation, "black");
}
#[test]
fn future_schema_refuses_downgrade() {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::open(dir.path()).unwrap();
    db.connection
        .execute_batch("PRAGMA user_version=99;")
        .unwrap();
    drop(db);
    assert!(Database::open(dir.path()).is_err());
    let c = rusqlite::Connection::open(dir.path().join("board-recall.sqlite3")).unwrap();
    let v: i32 = c
        .query_row("PRAGMA user_version", [], |r| r.get(0))
        .unwrap();
    assert_eq!(v, 99);
}
