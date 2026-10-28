mod common;
use board_recall_lib::{
    backup,
    database::Database,
    models::{AnchorCycle, AppData},
};

#[test]
fn no_repeat_cycle_survives_reopen_export_and_reset_keeps_settings() {
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    let mut data = common::empty();
    data.settings.strategy = "anchors".into();
    data.anchor_cycle = Some(AnchorCycle {
        pending: vec!["a2".into(), "h8".into()],
        cycle: 3,
        last_anchor: "d4".into(),
    });
    db.save(&data, 0, false).unwrap();
    drop(db);
    let mut db = Database::open(dir.path()).unwrap();
    let loaded = db.load().unwrap().unwrap();
    assert_eq!(
        serde_json::to_value(&loaded).unwrap(),
        serde_json::to_value(&data).unwrap()
    );
    let text = serde_json::json!({"format":"board-recall-backup","version":1,"exportedAt":"2026-10-27T12:00:00Z","data":loaded}).to_string();
    assert_eq!(
        backup::parse(&text)
            .unwrap()
            .data
            .anchor_cycle
            .unwrap()
            .pending
            .len(),
        2
    );
    let (reset, _) = db.reset_progress(1).unwrap();
    assert!(reset.anchor_cycle.is_none());
    assert_eq!(reset.settings.strategy, "anchors");
    assert!(!dir.path().join("recovery").exists());
}

#[test]
fn validates_cycle_and_keeps_legacy_state_compatible() {
    let data = common::empty();
    assert!(data.anchor_cycle.is_none());
    let legacy = serde_json::to_value(&data).unwrap();
    assert!(legacy.get("anchorCycle").is_none());
    for cycle in [
        serde_json::json!({"pending":["a1", "a1"],"cycle":1,"lastAnchor":"b1"}),
        serde_json::json!({"pending":["a1"],"cycle":1,"lastAnchor":"a1"}),
        serde_json::json!({"pending":["a9"],"cycle":1,"lastAnchor":"b1"}),
        serde_json::json!({"pending":[],"cycle":0,"lastAnchor":"b1"}),
        serde_json::json!({"pending":[],"cycle":1,"lastAnchor":"z9"}),
    ] {
        let mut value = legacy.clone();
        value["anchorCycle"] = cycle;
        let invalid: AppData = serde_json::from_value(value).unwrap();
        assert!(invalid.validate().is_err());
    }
    data.validate().unwrap();
}
