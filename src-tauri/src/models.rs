use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Settings {
    pub theme: String,
    pub skills: Vec<String>,
    pub orientation: String,
    pub visibility: String,
    pub order: String,
    pub anchor: String,
    pub preview_seconds: f64,
    pub challenge_seconds: u64,
    pub strategy: String,
    pub supporting: bool,
    pub cold_count: usize,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Progress {
    pub presentations: u64,
    pub completed: u64,
    pub first_correct: u64,
    pub first_incorrect: u64,
    pub assisted: u64,
    pub retries: u64,
    pub skipped: u64,
    pub interrupted: u64,
    pub valid_timings: Vec<u64>,
    pub last_attempt: Option<String>,
    pub last_unassisted_correct: Option<String>,
    pub success_days: Vec<String>,
    pub next_review: Option<String>,
    pub streak: u64,
    pub last_failure: Option<String>,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Attempt {
    pub id: String,
    pub item_id: String,
    pub session_id: String,
    pub question_id: String,
    pub at: String,
    pub local_day: String,
    pub response: Vec<String>,
    pub expected: Vec<String>,
    pub result: String,
    pub first: bool,
    pub assisted: bool,
    pub interrupted: bool,
    pub response_ms: u64,
    pub timing_valid: bool,
    pub cause: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timed: Option<bool>,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Scope {
    pub skills: Vec<String>,
    pub orientation: String,
    pub visibility: String,
    pub order: String,
    pub anchor: String,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Session {
    pub id: String,
    pub started: String,
    pub ended: Option<String>,
    pub active_ms: u64,
    pub kind: String,
    pub scope: Scope,
    pub item_ids: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timed: Option<bool>,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Sweep {
    pub pending: Vec<String>,
    pub completed: Vec<String>,
    pub cycle: u64,
    pub since_unseen: u64,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AnchorCycle {
    pub pending: Vec<String>,
    pub cycle: u64,
    pub last_anchor: String,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AppData {
    pub format: String,
    pub schema_version: u32,
    pub settings: Settings,
    pub progress: BTreeMap<String, Progress>,
    #[serde(default)]
    pub attempts: Vec<Attempt>,
    pub sweeps: BTreeMap<String, Sweep>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub anchor_cycle: Option<AnchorCycle>,
    pub sessions: Vec<Session>,
}
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Backup {
    pub format: String,
    pub version: u32,
    pub exported_at: String,
    pub data: AppData,
}

fn one_of(s: &str, choices: &[&str]) -> bool {
    choices.contains(&s)
}
fn square(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 2 && (b'a'..=b'h').contains(&b[0]) && (b'1'..=b'8').contains(&b[1])
}
pub fn valid_item(id: &str) -> bool {
    let p: Vec<_> = id.split('|').collect();
    if p.len() != 6 || !square(p[0]) {
        return false;
    }
    if p[1] == "color" {
        return p[2] == "-" && p[3] == "-" && p[4] == "-" && p[5] == "hidden";
    }
    if !one_of(p[4], &["white", "black"]) || !one_of(p[5], &["visible", "preview", "hidden"]) {
        return false;
    }
    if p[1] == "name" {
        return p[2] == "-" && p[3] == "-" && p[5] != "hidden";
    }
    if p[1] == "neighbors-all" {
        return p[2] == "-" && p[3] == "-" && p[5] == "hidden";
    }
    let (dx, dy) = match p[2] {
        "N" => (0, 1),
        "NE" => (1, 1),
        "E" => (1, 0),
        "SE" => (1, -1),
        "S" => (0, -1),
        "SW" => (-1, -1),
        "W" => (-1, 0),
        "NW" => (-1, 1),
        _ => return false,
    };
    let x = p[0].as_bytes()[0] as i32 - 97 + dx;
    let y = p[0].as_bytes()[1] as i32 - 49 + dy;
    if !(0..8).contains(&x) || !(0..8).contains(&y) {
        return false;
    }
    match p[1] {
        "neighbor" => p[3] == "-",
        "neighbor-color" => p[3] == "-" && p[5] == "hidden",
        "diagonal" => dx != 0 && dy != 0 && one_of(p[3], &["outward", "reverse"]),
        "line" => (dx == 0 || dy == 0) && one_of(p[3], &["outward", "reverse"]),
        _ => false,
    }
}
fn valid_scope(s: &Scope) -> bool {
    !s.skills.is_empty()
        && s.skills.iter().all(|v| {
            one_of(
                v,
                &[
                    "name",
                    "color",
                    "neighbor",
                    "neighbor-color",
                    "neighbors-all",
                    "diagonal",
                    "line",
                ],
            )
        })
        && one_of(&s.orientation, &["white", "black"])
        && one_of(&s.visibility, &["visible", "preview", "hidden"])
        && one_of(&s.order, &["outward", "reverse", "both"])
        && (s.anchor == "all" || square(&s.anchor))
}
fn date(s: &str) -> bool {
    chrono::DateTime::parse_from_rfc3339(s).is_ok()
}
impl AppData {
    pub fn validate(&self) -> Result<(), String> {
        let s = &self.settings;
        if self.format != "board-recall" || self.schema_version != 1 {
            return Err("Incompatible backup format or schema version".into());
        }
        if !valid_scope(&Scope {
            skills: s.skills.clone(),
            orientation: s.orientation.clone(),
            visibility: s.visibility.clone(),
            order: s.order.clone(),
            anchor: s.anchor.clone(),
        }) || !one_of(&s.theme, &["light", "dark"])
            || !one_of(&s.strategy, &["balanced", "sweep", "neighbors", "anchors"])
            || s.preview_seconds < 0.5
            || s.preview_seconds > 30.0
            || s.challenge_seconds > 86400
            || s.cold_count < 1
            || s.cold_count > 64
        {
            return Err("Invalid settings".into());
        }
        if self.progress.len() > 8848 || self.attempts.len() > 1_000_000 {
            return Err("Backup exceeds supported limits".into());
        }
        let mut ids = std::collections::HashSet::new();
        let mut session_ids = std::collections::HashSet::new();
        for session in &self.sessions {
            if !session_ids.insert(&session.id)
                || !date(&session.started)
                || session.ended.as_ref().is_some_and(|x| !date(x))
                || !one_of(&session.kind, &["practice", "cold"])
                || !valid_scope(&session.scope)
                || (session.timed == Some(false) && session.active_ms != 0)
                || session.item_ids.iter().any(|id| !valid_item(id))
            {
                return Err("Invalid session record".into());
            }
        }
        for (id, p) in &self.progress {
            if !valid_item(id)
                || p.first_correct + p.first_incorrect > p.completed
                || p.success_days.windows(2).any(|w| w[0] >= w[1])
                || p.success_days
                    .iter()
                    .any(|d| chrono::NaiveDate::parse_from_str(d, "%Y-%m-%d").is_err())
                || [
                    &p.last_attempt,
                    &p.last_unassisted_correct,
                    &p.next_review,
                    &p.last_failure,
                ]
                .iter()
                .any(|d| d.as_ref().is_some_and(|s| !date(s)))
            {
                return Err("Invalid coverage record".into());
            }
        }
        for a in &self.attempts {
            if !ids.insert(&a.id)
                || !valid_item(&a.item_id)
                || !session_ids.contains(&a.session_id)
                || !date(&a.at)
                || chrono::NaiveDate::parse_from_str(&a.local_day, "%Y-%m-%d").is_err()
                || a.response.len() > 1024
                || a.expected.is_empty()
                || a.expected.len()
                    > if a.item_id.split('|').nth(1) == Some("neighbors-all") {
                        8
                    } else {
                        7
                    }
                || a.response.iter().any(|s| s.len() > 4096)
                || !one_of(
                    &a.result,
                    &["correct", "incorrect", "incomplete", "skipped"],
                )
                || !one_of(&a.cause, &["submit", "expiry", "skip"])
                || a.timing_valid
                    && (a.assisted || a.interrupted || !a.first || a.result == "skipped")
                || (a.timed == Some(false) && (a.response_ms != 0 || a.timing_valid))
            {
                return Err("Invalid attempt record".into());
            }
        }
        if let Some(cycle) = &self.anchor_cycle {
            let mut seen = std::collections::HashSet::new();
            if cycle.cycle == 0
                || !square(&cycle.last_anchor)
                || cycle.pending.len() > 63
                || cycle
                    .pending
                    .iter()
                    .any(|a| !square(a) || a == &cycle.last_anchor || !seen.insert(a))
            {
                return Err("Invalid no-repeat anchor cycle".into());
            }
        }
        for (key, sweep) in &self.sweeps {
            let scope: Scope = serde_json::from_str(key).map_err(|_| "Invalid sweep scope")?;
            if !valid_scope(&scope) {
                return Err("Invalid sweep scope".into());
            }
            let mut seen = std::collections::HashSet::new();
            for id in sweep.pending.iter().chain(sweep.completed.iter()) {
                if !valid_item(id) || !seen.insert(id) {
                    return Err("Invalid or duplicated sweep item".into());
                }
            }
        }
        Ok(())
    }
}
impl Backup {
    pub fn validate(&self) -> Result<(), String> {
        if self.format != "board-recall-backup" || self.version != 1 || !date(&self.exported_at) {
            return Err("Not a compatible Board Recall backup".into());
        }
        self.data.validate()
    }
}
