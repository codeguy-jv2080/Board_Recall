mod common;
use board_recall_lib::database::Database;
#[test]
fn saves_restarts_and_prevents_stale_writes() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    assert!(db.load().unwrap().is_none());
    let mut data = common::empty();
    let rev = db.save(&data, 0, false).unwrap();
    assert_eq!(rev, 1);
    data.settings.theme = "dark".into();
    assert!(db.save(&data, 0, false).is_err());
    db.save(&data, 1, false).unwrap();
    drop(db);
    let db = Database::open(dir.path()).unwrap();
    assert_eq!(db.load().unwrap().unwrap().settings.theme, "dark");
    assert_eq!(db.revision().unwrap(), 2);
}
#[test]
fn corrupt_database_is_not_replaced() {
    let dir = tempfile::tempdir().unwrap();
    let p = dir.path().join("board-recall.sqlite3");
    std::fs::write(&p, b"not a database").unwrap();
    assert!(Database::open(dir.path()).is_err());
    assert_eq!(std::fs::read(p).unwrap(), b"not a database");
}
