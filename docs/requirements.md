CODEX HANDOFF — BOARD RECALL

Build an offline chessboard memorization app for Windows and Android.
1. PURPOSE
The primary goal is to NAME each square’s neighbors and diagonals fluently, not tap or trace a visible line. Train all 64 anchor squares from both White’s and Black’s perspectives.

Square-name and color recall are supporting skills that must also have complete coverage tracking.

No pieces, move exercises, engines, tactical puzzles, or calculation training. Use algebraic notation in version 1. No accounts, subscriptions, analytics, or automatic synchronization.
2. PLATFORMS
Deliver:
- Windows installer.
- Windows portable ZIP.
- Installable Android APK.
Practice must work offline. Share training logic and UI where practical. Inspect the working directory, repository instructions, and available build tools before choosing the framework. Briefly justify the choice, then implement.

Do not modify existing CCD or Square Drills projects. Do not publish or deploy without authorization.
3. BOARD AND APPEARANCE
   - Empty board, always WITHOUT coordinate labels on edges or squares.
   - Brown Lichess-like palette: suggested colors #f0d9b5 and #b58863.
   - Light and dark application themes; retain the brown board in both.
   - Remember theme and orientation preferences.
   - White and Black views selectable from the start. White view: a1 bottom-left. Black view: h8 bottom-left.
   - Rotation changes presentation only, not square names or colors.
   - For neighbor and line drills, highlight the anchor when visible and display its coordinate outside the board.
   - Show a requested-direction arrow outside the board, never a highlighted answer path before grading.
   - Provide clear, high-contrast feedback that does not rely solely on color.
4. PRIMARY DRILLS
Neighbor naming
Given an anchor and direction, enter the adjacent square’s coordinate. Cover every valid direction among the eight possible directions. Include an all-neighbors round that prompts one direction at a time in varied order.

Diagonal naming
Given an anchor and diagonal direction, enter all squares along that ray, nearest-to-anchor through the edge. Exclude the anchor.

Reverse diagonal naming
Enter the same ray from the edge back toward the anchor, excluding the anchor. Clearly indicate the required order.

Example: anchor e4, ray through f5.
- Outward: f5, g6, h7.
- Reverse: h7, g6, f5.
Do not display the endpoint or expected answer count as hints during ordinary questions.

Cover all 64 anchors and every valid diagonal direction. Skip nonexistent neighbors and empty rays. Handle corners, edges, and one-square rays correctly.

Map direction arrows relative to the displayed orientation, while storing geometry in canonical chess coordinates. Lock orientation during a question; apply changes to the next question.
5. SUPPORTING DRILLS
   - Square naming: highlight a square and require its coordinate. Do NOT display that coordinate in this drill’s prompt.
   - Square color: display a coordinate without the board and require light or dark.
   - Rank/file naming: name successive squares along a rank or file, outward or reversed, using the same sequence engine.
Keep neighbors and diagonals the prominent practice modes.
6. VISIBILITY OPTIONS
Visible
Keep the unlabeled board visible during the question.

Preview then hide
Show the board and target briefly, then hide the entire board before enabling answer entry. Make the interval configurable, with a default such as three seconds.

Hidden
Show no board before submission. Present the anchor coordinate, direction arrow, requested order, and orientation indicator outside the hidden-board area.

For neighbor and line drills, retain those prompt details after hiding. For square naming, show only the target’s visual location during its preview; never disclose its coordinate before grading. Fully hidden square naming is not a valid question and must be unavailable. Color questions are always board-hidden until grading.

Hide the whole grid, not just its highlight. Keep the layout stable. Do not expose answers through tooltips, accessibility labels, placeholder chips, or answer-count indicators.

Provide Reveal. Using it before submission marks the attempt assisted; do not count it as successful unaided recall. Reveal the board and correction after grading.

Allow free mode selection without forced unlocking or progression.
7. ANSWER ENTRY
Windows and Android both require file buttons a–h and rank buttons 1–8 outside the board. Desktop must also support direct keyboard entry.
- Selecting a file and rank adds a coordinate.
- Show partial-entry state clearly.
- Display completed coordinates as editable chips.
- Provide Backspace, Clear, and explicit Submit.
- Let users correct earlier entries without erasing the whole answer.
- Keyboard entry accepts ordinary space/comma-separated coordinates and normalizes case.
- Keyboard and button entry share the same answer state.
- Prevent accidental duplicate submissions.
Do not accept board tapping as an answer method for the core drills. Do not autocomplete sequences, disclose correctness after each entry, or submit automatically when an expected answer length is reached.
8. GRADING
Grade on Submit or timed-challenge expiry.

Require exact coordinates in the requested order. Show submitted and correct answers, identify errors, and reveal the correct locations/path. Keep feedback visible until Continue.

Distinguish first attempts, retries, assisted answers, incomplete answers, and skipped questions. An immediate correct retry must not overwrite the original error or count as delayed retention.
9. TIMERS
Include active session time, per-question response time, and optional configurable session-countdown challenges. Untimed practice remains available.

Start response timing when answer entry becomes available, excluding preview time. Stop on submission. Exclude feedback and pauses.

Pause on backgrounding and require explicit resume. Flag interrupted attempts so their timing is not mixed with uninterrupted attempts. Restart an interrupted preview when resuming.

At countdown expiry, freeze entry and grade the current response as correct, incorrect, or incomplete. Prevent timer and input events from grading twice.

Report accuracy separately from speed. Compare timing within comparable drills and sequence lengths, not long diagonals against single-square answers.
10. COMPLETE COVERAGE REGISTER
Maintain a persistent register for all 64 anchor squares. A square being shown is not evidence that every skill associated with it has been tested.

Track separately:
- Naming the square.
- Recalling its color.
- Naming each valid neighboring square by direction.
- Naming each valid diagonal ray outward.
- Naming each valid diagonal ray in reverse.
- Each enabled rank/file sequence and order.
For orientation-dependent tasks, distinguish White and Black views. For applicable tasks, also distinguish visibility mode and assisted versus unassisted attempts. Color is orientation-independent; do not create artificial White/Black color requirements.

Use stable item identifiers containing the relevant anchor, skill, canonical direction, sequence order, orientation, and visibility fields. Generate the inventory from board geometry, not hard-coded guesses.

Count only valid tasks. Nonexistent neighbors and empty rays must never appear as unfinished requirements. If outward/reverse sequences are identical because a ray has one square, avoid inflating distinct-content totals and explain how it is counted.

Track at minimum:
- Presentation count.
- Completed attempt count.
- First-attempt correct/incorrect counts.
- Assisted attempts and retries.
- Valid timing samples and interruption flags.
- Last attempted date.
- Last unassisted correct date.
- Successful recall on separate days.
- Next review date or scheduling state.
A displayed anchor label does NOT satisfy square-naming coverage. Correctly answering a neighbor does NOT establish that anchor’s color. Tracing a ray through a square does NOT mean that square has been practiced as an anchor.
11. COVERAGE AND RETENTION DASHBOARD
Clearly separate three concepts:
- Encountered: shown at least once.
- Tested: completed a graded attempt, even if incorrect.
- Retained: recalled successfully again under the stated delayed-review rule.
Show per-skill totals, for example:
- Square names tested: 64/64, White view, visible mode.
- Colors tested: 52/64.
- Neighbor tasks tested: completed/valid total for the selected filters.
- Diagonal tasks tested: completed/valid total, broken down by order and orientation.
Offer a separate progress map/list of all 64 anchors, with details of untested, incorrect, assisted, and due-review items. This dashboard may show coordinates; the practice board remains unlabeled. Do not show the progress map during an active question.

Display the active filters so “100%” never silently means only one orientation or one drill. Provide separate whole-curriculum and selected-scope coverage. Supporting drills that are disabled should remain visibly untested, not silently completed.

For a provisional retention indicator, use a documented rule such as at least three unassisted first-attempt successes on separate days, with one successful retest at least seven days after the first. Treat this as an application rule, not scientific proof of permanent mastery. Visible success must not establish hidden-board retention. Later failures return an item to review.
12. QUESTION SCHEDULING
Do not choose randomly forever. Use persistent coverage-aware scheduling that balances:
- Previously untested valid items.
- Due reviews and previous mistakes.
- Occasional maintenance of stronger items.
Provide a Coverage Sweep option that traverses all valid items in a selected scope in shuffled order and resumes across sessions. Interleaved review must not erase sweep progress or indefinitely prevent unseen items from appearing.

Provide focused practice and mixed sessions. Repeat mistakes after intervening questions and on later days, rather than counting immediate imitation as learning.

Include a cold-recall check before warm-up. Sample hidden neighbor/line questions across anchors and directions, including weak and previously successful items. Defer correction until the check ends. Report its sample size and scope; do not imply a sampled check tests every item.
13. STORAGE AND BACKUP
Save settings, coverage, attempts, and scheduling state locally. Show save failures clearly. Practice requires no network connection.

Provide versioned export and validated restore. Reject malformed or incompatible files safely. Require confirmation before replacing current progress. Backups are manual only: never create automatic or recovery backups on reset, restore, startup, update or migration.

Use suitable writable storage for installed Windows and Android. Portable Windows data travels with its folder; warn if the folder is not writable. Preserve data during upgrades.

No automatic sync. Restore replaces data; it must not pretend to merge independent histories.
14. TESTING
Automate tests covering:
- All 64 anchors and valid neighbors/rays, forward/reverse order, corners, edges, and empty directions.
- Both board orientations and direction-arrow mapping.
- Color correctness after rotation.
- Button/keyboard entry, partial input, edits, malformed input, and repeated Submit.
- Visibility transitions, Reveal, feedback, and prevention of answer leaks.
- Timing, preview exclusions, countdown expiry, and background/resume.
- First-attempt grading and assisted/retry distinctions.
- Coverage inventory totals computed independently from geometry.
- Every valid item reachable; no nonexistent item scheduled.
- Presentation versus tested versus retained states.
- No accidental credit across skills, orientations, or visibility modes.
- Separate-day/delayed-retention rules and later failures.
- Coverage-sweep completion without duplicate-credit inflation or starvation.
- Persistence, backup/restore, upgrades, and corrupt-data handling.
Manually check desktop and small Android layouts, touch controls, keyboard focus, both themes, both orientations, and complete practice flows.

Build actual target artifacts where supported. Verify offline launch, practice, save/restart, and export/restore on available target environments. Distinguish automated, desktop, emulator, physical-device, and unperformed checks.
15. DELIVERY
Provide source, build instructions, available Windows installer/portable ZIP/Android APK, version information, runtime requirements, and a concise verification report.

Document signing and update limitations. Do not expose signing secrets or call a debug APK production-signed. If packaging or target testing is blocked, state exactly what remains unverified.

Keep the implementation centered on naming neighbors and diagonals. Do not claim guaranteed memorization or rating improvement.