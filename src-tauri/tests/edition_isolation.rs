mod common;
use board_recall_lib::database::Database;
#[test]
fn editions_never_share_settings_or_databases() {
    let dir = tempfile::tempdir().unwrap();
    let mut installed = Database::open(&dir.path().join("installed")).unwrap();
    let mut portable = Database::open(&dir.path().join("portable/data")).unwrap();
    let mut a = common::empty();
    a.settings.orientation = "black".into();
    installed.save(&a, 0, false).unwrap();
    portable.save(&common::empty(), 0, false).unwrap();
    assert_eq!(
        portable.load().unwrap().unwrap().settings.orientation,
        "white"
    );
    assert_eq!(
        installed.load().unwrap().unwrap().settings.orientation,
        "black"
    );
    assert_eq!(
        board_recall_lib::paths::portable_root(&dir.path().join("portable/Board Recall.exe"))
            .unwrap(),
        dir.path().join("portable/data")
    );
}
