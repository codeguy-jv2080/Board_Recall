mod common;
use board_recall_lib::{backup, database::Database};
#[test]
fn manual_restore_replaces_data_without_creating_a_backup() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    let mut original = common::empty();
    original.settings.theme = "dark".into();
    db.save(&original, 0, false).unwrap();
    let replacement = common::empty();
    let text=serde_json::json!({"format":"board-recall-backup","version":1,"exportedAt":"2026-01-01T00:00:00Z","data":replacement}).to_string();
    let b = backup::parse(&text).unwrap();
    db.save(&b.data, 1, true).unwrap();
    assert_eq!(db.load().unwrap().unwrap().settings.theme, "light");
    assert!(!dir.path().join("recovery").exists());
    assert!(std::fs::read_dir(dir.path()).unwrap().all(|entry| entry
        .unwrap()
        .file_name()
        .to_string_lossy()
        .starts_with("board-recall.sqlite3")));
}
#[test]
fn malformed_incompatible_and_impossible_items_are_rejected() {
    assert!(backup::parse("not json").is_err());
    let mut b = serde_json::json!({"format":"board-recall-backup","version":2,"exportedAt":"2026-01-01T00:00:00Z","data":common::empty()});
    assert!(backup::parse(&b.to_string()).is_err());
    b["version"] = 1.into();
    b["data"]["settings"]["theme"] = "purple".into();
    assert!(backup::parse(&b.to_string()).is_err());
    assert!(!board_recall_lib::models::valid_item(
        "a1|diagonal|SW|outward|white|hidden"
    ));
    assert!(!board_recall_lib::models::valid_item(
        "a1|name|-|-|white|hidden"
    ));
    assert!(board_recall_lib::models::valid_item(
        "a1|color|-|-|-|hidden"
    ));
}
