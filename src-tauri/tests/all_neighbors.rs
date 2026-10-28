mod common;
use board_recall_lib::{
    backup,
    database::Database,
    models::{valid_item, AppData},
};

#[test]
fn eight_neighbor_color_pairs_persist_and_validate_without_changing_legacy_limits() {
    assert!(valid_item("d4|neighbors-all|-|-|white|hidden"));
    assert!(valid_item("a1|neighbors-all|-|-|black|hidden"));
    for invalid in [
        "d4|neighbors-all|N|-|white|hidden",
        "d4|neighbors-all|-|-|white|visible",
        "d4|neighbors-all|-|reverse|white|hidden",
        "d4|neighbors-all|-|-|-|hidden",
    ] {
        assert!(!valid_item(invalid));
    }
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    db.save(&common::empty(), 0, false).unwrap();
    let mut value = serde_json::to_value(common::empty()).unwrap();
    let pairs = serde_json::json!([
        "d5 light", "e5 dark", "e4 light", "e3 dark", "d3 light", "c3 dark", "c4 light", "c5 dark"
    ]);
    value["settings"]["skills"] = serde_json::json!(["neighbors-all"]);
    let scope = serde_json::json!({"skills":["neighbors-all"],"orientation":"white","visibility":"hidden","order":"both","anchor":"d4"});
    value["sessions"] = serde_json::json!([{"id":"session","started":"2026-01-01T12:00:00Z","ended":null,"activeMs":0,"kind":"practice","scope":scope,"itemIds":["d4|neighbors-all|-|-|white|hidden"],"timed":false}]);
    value["attempts"] = serde_json::json!([{"id":"attempt","itemId":"d4|neighbors-all|-|-|white|hidden","sessionId":"session","questionId":"question","at":"2026-01-01T12:00:00Z","localDay":"2026-01-01","response":pairs,"expected":pairs,"result":"correct","first":true,"assisted":false,"interrupted":false,"responseMs":0,"timingValid":false,"cause":"submit","timed":false}]);
    let data: AppData = serde_json::from_value(value).unwrap();
    db.save(&data, 1, false).unwrap();
    drop(db);
    let loaded = Database::open(dir.path()).unwrap().load().unwrap().unwrap();
    assert_eq!(loaded.attempts[0].expected.len(), 8);
    assert_eq!(loaded.settings.skills, vec!["neighbors-all"]);
    let text = serde_json::json!({"format":"board-recall-backup","version":1,"exportedAt":"2026-01-01T12:00:00Z","data":loaded}).to_string();
    assert_eq!(
        backup::parse(&text).unwrap().data.attempts[0]
            .response
            .len(),
        8
    );
    let mut invalid = data.clone();
    invalid.attempts[0].item_id = "d4|neighbor-color|N|-|white|hidden".into();
    assert!(invalid.validate().is_err());
    invalid = data;
    invalid.attempts[0].expected.push("a1 dark".into());
    assert!(invalid.validate().is_err());
    assert!(!dir.path().join("recovery").exists());
}
