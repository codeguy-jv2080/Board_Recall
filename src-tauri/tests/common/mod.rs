pub fn empty() -> board_recall_lib::models::AppData {
    serde_json::from_value(serde_json::json!({"format":"board-recall","schemaVersion":1,"settings":{"theme":"light","skills":["neighbor","diagonal"],"orientation":"white","visibility":"visible","order":"both","anchor":"all","previewSeconds":3,"challengeSeconds":0,"strategy":"balanced","supporting":true,"coldCount":8},"progress":{},"attempts":[],"sweeps":{},"sessions":[]})).unwrap()
}
