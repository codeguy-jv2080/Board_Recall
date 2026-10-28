mod common;
use board_recall_lib::{
    backup,
    database::Database,
    models::{valid_item, AppData, Progress},
};

#[test]
fn combined_answers_persist_and_round_trip_through_manual_export_format() {
    assert!(valid_item("d4|neighbor-color|N|-|white|hidden"));
    assert!(valid_item("d4|neighbor-color|NE|-|black|hidden"));
    for id in [
        "a1|neighbor-color|SW|-|white|hidden",
        "d4|neighbor-color|N|-|white|visible",
        "d4|neighbor-color|N|reverse|white|hidden",
    ] {
        assert!(!valid_item(id));
    }
    let mut value = serde_json::to_value(common::empty()).unwrap();
    value["settings"]["skills"] = serde_json::json!(["neighbor-color"]);
    value["settings"]["supporting"] = false.into();
    let scope = serde_json::json!({"skills":["neighbor-color"],"orientation":"white","visibility":"hidden","order":"both","anchor":"d4"});
    value["sessions"] = serde_json::json!([{"id":"session","started":"2026-01-01T12:00:00Z","ended":null,"activeMs":0,"kind":"practice","scope":scope,"itemIds":["d4|neighbor-color|N|-|white|hidden"],"timed":false}]);
    value["attempts"] = serde_json::json!([{"id":"attempt","itemId":"d4|neighbor-color|N|-|white|hidden","sessionId":"session","questionId":"question","at":"2026-01-01T12:00:00Z","localDay":"2026-01-01","response":["d5","light"],"expected":["d5","light"],"result":"correct","first":true,"assisted":false,"interrupted":false,"responseMs":0,"timingValid":false,"cause":"submit","timed":false}]);
    let data: AppData = serde_json::from_value(value).unwrap();
    let dir = tempfile::tempdir().unwrap();
    let mut db = Database::open(dir.path()).unwrap();
    db.save(&data, 0, false).unwrap();
    drop(db);
    let loaded = Database::open(dir.path()).unwrap().load().unwrap().unwrap();
    assert_eq!(loaded.attempts[0].response, vec!["d5", "light"]);
    assert_eq!(loaded.settings.skills, vec!["neighbor-color"]);
    let text = serde_json::json!({"format":"board-recall-backup","version":1,"exportedAt":"2026-01-01T12:00:00Z","data":loaded}).to_string();
    assert_eq!(
        backup::parse(&text).unwrap().data.attempts[0].expected,
        vec!["d5", "light"]
    );
    assert!(!dir.path().join("recovery").exists());
}

#[test]
fn native_validation_accepts_the_entire_expanded_curriculum() {
    let mut data = common::empty();
    let progress: Progress = serde_json::from_value(serde_json::json!({"presentations":1,"completed":0,"firstCorrect":0,"firstIncorrect":0,"assisted":0,"retries":0,"skipped":0,"interrupted":0,"validTimings":[],"lastAttempt":null,"lastUnassistedCorrect":null,"successDays":[],"nextReview":null,"streak":0,"lastFailure":null})).unwrap();
    for file in b'a'..=b'h' {
        for rank in 1..=8 {
            for skill in [
                "name",
                "color",
                "neighbor",
                "neighbor-color",
                "neighbors-all",
                "diagonal",
                "line",
            ] {
                for direction in ["-", "N", "NE", "E", "SE", "S", "SW", "W", "NW"] {
                    for order in ["-", "outward", "reverse"] {
                        for view in ["-", "white", "black"] {
                            for visibility in ["visible", "preview", "hidden"] {
                                let id = format!(
                                    "{}{rank}|{skill}|{direction}|{order}|{view}|{visibility}",
                                    file as char
                                );
                                if valid_item(&id) {
                                    data.progress.insert(id, progress.clone());
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    assert_eq!(data.progress.len(), 8848);
    data.validate().unwrap();
}
