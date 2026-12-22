# Board Recall 1.0.10

An offline chessboard memorization application for Windows and Android. Its main exercises ask you to name neighbors and diagonal rays from all 64 anchor squares, from either board orientation. There are no pieces, engines, accounts, analytics, subscriptions, or automatic synchronization.

**[Watch the Board Recall demo on YouTube (1:04)](https://youtu.be/uwBpeA-uK_c)**

Try naming a square, finding a neighbor with the board hidden, and tracing a diagonal from Black’s side. The demo shows both Windows and Android.

## Screenshots

Select any image to see it full size.

| Practice setup | Timed square naming |
| :---: | :---: |
| [![Dark mode with the board and drill choices](docs/screenshots/practice-setup.png)](docs/screenshots/practice-setup.png) | [![Name the highlighted square with 57 seconds remaining](docs/screenshots/square-naming.png)](docs/screenshots/square-naming.png) |
| **Diagonal recall from Black’s side** | **Android two-thumb keypad** |
| [![Numbered path from d4 through e5, f6, g7 and h8](docs/screenshots/diagonal-recall.png)](docs/screenshots/diagonal-recall.png) | [![Three phone views showing the hidden board, entry of e5 and Dark, and the correct answer](docs/screenshots/android-keypad.png)](docs/screenshots/android-keypad.png) |

## Run

- Windows installer: `release/windows-installer/Board Recall Setup.exe`. Installs for the current Windows user and creates a Start Menu shortcut.
- Windows portable: extract `release/windows-portable/Board Recall Portable.zip`, then run `Board Recall/Board Recall.exe`. Keep the whole folder together. Its `data` folder is created on first use.
- Android: install `release/android/Board Recall.apk`. This is a private-key-signed release build, not a debug build. Android may require permission for the file manager to install an APK.

Windows packages target x64 Windows 10/11 and bundle the Microsoft fixed WebView2 runtime. Android requires Android 8.0/API 26 or later with a working Android System WebView; the APK contains ARM64, ARMv7 and x86-64 libraries. Neither application requires Python, Node, Java, or a server at runtime. Build tools may require network access for initial dependency downloads.

## Quick start

The **Help** button in the header opens this guide inside the app on Windows and Android, including while offline. During a question, Help pauses the drill; close it and choose **Resume** when ready. Opening Help during feedback stops automatic advance so you can return to the same answer.

1. Open **Practice**. Choose **Squares**, **Neighbors**, or **Diagonals**. For a first session, Squares with White view and Untimed is a straightforward starting point.
2. Choose **White** or **Black** board perspective. Use the **Light** and **Dark** buttons in the header to change the interface appearance; the board colors stay the same.
3. Choose **Untimed**, or choose **Timed** and set the number of minutes.
4. Open **Advanced settings** if you want to change visibility, sequence order, anchor focus, scheduling, or combine drills. These settings are described below.
5. Press **Start**. Read the question, enter your answer, and follow the checking rules for your timing mode.
6. Use **End drill** whenever you want to stop. You stay on the drill page and can choose **Start another round** immediately.

Settings are remembered between visits. A fresh installation starts with a mixed Neighbor/Diagonal drill, White view, a visible board, both sequence orders, all anchors, Coverage Sweep, and no timer. A quick-choice button selects one drill; use Advanced settings to select a mixture.

## Board coordinates and perspective

A square name combines its **file** (a letter from `a` to `h`) and **rank** (a number from `1` to `8`), such as `d4`. From White's perspective, files run left to right and ranks run bottom to top. White view has `a1` at the bottom-left; Black view rotates the board and has `h8` at the bottom-left. Square names and square colors do not change when the board rotates.

The board intentionally has no coordinate labels or pieces. In neighbor and ray drills, the ring marks the **anchor**: the reference square from which you find the requested direction. In square naming, the ring marks the square you must name. Enter answers with the coordinate controls or keyboard; tapping the board is not an answer method.

## What each drill asks

| Drill | What to enter |
| --- | --- |
| **Squares / Square naming** | The name of the highlighted square, such as `d4`. |
| **Neighbors / Neighbor naming** | One square immediately beside the anchor in the arrow's direction. For `d4` toward `h8`, enter `e5`. Do not enter the anchor. |
| **Neighbor name + color** | The adjacent square's name **and its Light/Dark color** in the same answer. The board is hidden. For anchor `d4` pointing toward `d8`, enter `d5` and choose **Light**. |
| **All neighbors at once** | Every square touching the anchor and each square's Light/Dark color, **in any order**. The board is hidden. Exclude the anchor; include diagonal neighbors. |
| **Diagonals / Diagonal naming** | Every square along the indicated diagonal ray, in the requested order. Exclude the anchor. |
| **Square color** | Choose the question's **Light** or **Dark** answer button for the named square. The board is hidden for this question. The header's Light/Dark buttons change the theme instead. |
| **Rank / file naming** | Every square along the indicated horizontal or vertical ray, in the requested order. Exclude the anchor. |

Square color and rank/file naming are available in **Advanced settings → Build a mixed drill**. **Include supporting drills** enables square naming, square color, and rank/file naming. Selecting several modes creates a mixed drill: each question asks for one selected skill. Selecting Neighbor naming and Square color gives separate questions; select **Neighbor name + color** to answer both together. Mixed questions do not follow a fixed name/color alternation.

## Neighbor name + color

Open **Advanced settings → Build a mixed drill** and select **Neighbor name + color · hidden board**. Deselect the other drills to practice only this one, or leave them selected for a mixture. It is available even when supporting drills are off.

The anchor name and direction arrow stay visible, but the board stays hidden while answering regardless of the Board visibility setting. Enter the **neighboring square**, excluding the anchor, then choose that neighbor's **Light** or **Dark** button. You may choose the color first. The color belongs to your answer square, not the anchor. Reveal is still available and marks the attempt assisted; checking displays the correction.

- Anchor `d4`, toward `d8`: answer **d5 + Light**.
- Anchor `d4`, toward `h8`: answer **e5 + Dark**.
- In Black view, the arrows rotate with the perspective; these square names and colors stay the same.

**Timed** waits for both a complete square name and a color choice, then checks them together. Both must be correct for automatic advance. A wrong square or wrong color stays on screen for review. **Untimed** always requires Submit. Use the coordinate buttons or keyboard for the square, and the answer's Light/Dark buttons for its color. Clear and Retry clear both parts.

This drill has its own coverage and retention records for all 420 valid directed neighbors in each board perspective. It does not silently award credit to separate Neighbor naming or Square color questions.

## All neighbors at once

Select **Advanced settings → Build a mixed drill → All neighbors at once · hidden board**. Deselect other drills if you want this question type every time. It works with supporting drills off and always hides the board while answering, regardless of the visibility setting.

One question shows one anchor, with no direction arrow. Name **every square touching it**, including diagonals, and give **each square's color**. A corner needs **3 pairs**, an edge needs **5**, and an interior square needs **8**. The anchor is excluded. **Any order is accepted**, regardless of the sequence-order setting.

1. Choose a file and rank to enter a neighboring square, then choose its **Light** or **Dark** color. The color label identifies the square being edited.
2. Repeat for the other neighbors in any order. Entered squares show their chosen color, or **Color?** if it is still missing.
3. To edit, tap an entered square. Choose a different color, or choose a new file and rank and then its color. Changing a coordinate clears that pair's old color. Backspace removes a selected entry or the latest entry; Clear clears the whole answer.
4. You can also type coordinates separated by spaces or commas in **Keyboard entry**, then select each entered square and choose its color. Reordering coordinates keeps the colors you already assigned to those squares.
5. **Untimed:** press Submit to check the whole answer. **Timed:** checking waits for all required coordinates and colors; the whole correct set advances automatically. Incorrect or incomplete results stay for review. Check now can grade an unfinished answer.

Example: for anchor **a1**, enter **a2 + Light**, **b1 + Light**, and **b2 + Dark**, in any order. Each must appear exactly once. A duplicate, the anchor, a non-neighbor, a missing square, or a wrong color prevents a correct result. Feedback identifies what needs correcting; board highlights show the neighbors without imposing an entry order. Reveal remains optional and marks the attempt assisted.

This option has one complete-set question per anchor and perspective: **64 per view**, with separate coverage from the single-neighbor drills. Coverage Sweep works through those anchor questions with occasional review; Balanced mixes learning and review. With the All-neighbors rounds schedule, this option contributes one complete-set question for the chosen anchor. The existing one-direction-at-a-time drills remain available.

## Rays: where to start and which order to use

A **ray** runs from the anchor in one direction to the edge of the board. **The anchor is never part of a ray answer.** Do not cross the anchor or include squares on the opposite side.

The **arrow selects which ray to name**. The **order label beside the arrow tells you which end to start from**. They are separate instructions:

| Order shown during the drill | Where to start | Where to stop |
| --- | --- | --- |
| **Anchor → edge** | Start with the square immediately after the anchor in the arrow's direction. | Continue square by square until you include the last square at the board edge. |
| **Edge → anchor** | Find that same ray, but start with its farthest square at the board edge. | Work back toward the anchor, stopping at the square immediately beside it. Do not include the anchor. |

For **Edge → anchor**, the arrow still identifies the ray from the anchor outward; your answer lists that ray in reverse order.

### Examples

| Anchor and selected ray | Anchor → edge answer | Edge → anchor answer |
| --- | --- | --- |
| Anchor **d4**, diagonal toward **h8** | `e5, f6, g7, h8` | `h8, g7, f6, e5` |
| Anchor **d4**, along the file toward **d8** | `d5, d6, d7, d8` | `d8, d7, d6, d5` |

**Do not enter `d4` in either example.** Include every other square on the selected ray exactly once and in the requested order. A one-square ray has the same answer in both orders.

In White view, the `d4`-toward-`h8` ray points up-right (↗). In Black view, that same ray points down-left (↙). The app adjusts the arrow to the displayed perspective; the square names in the examples remain unchanged.

Set a fixed order under **Advanced settings → Sequence order**: **Anchor toward edge** or **Edge toward anchor**. **Both orders** allows questions in either order, so read the order label on every question.

## Entering and checking answers

- **Coordinate buttons:** choose a file, then a rank. For `e5`, tap **e**, then **5**. Repeat for each square of a ray in the required order.
- **Keyboard:** type coordinates separated by spaces or commas, such as `e5 f6 g7 h8`. On phones or short windows, expand **Keyboard entry** when it is collapsed to show the text field. You can also use letter/number keys as shortcuts when the text field is not focused.
- **Windows shortcut:** in the installed and portable editions, **V** also selects the **h-file**, exactly like **H**. Both keys work with ranks **1–8**, including the numpad with Num Lock on. This shortcut applies outside text fields; typed coordinates still use `h`, such as `h8`.
- **Windows Square color shortcuts:** **L** selects **Light** and **D** selects **Dark** while answering the Square color drill. Uppercase and lowercase both work. These select the answer, not the interface theme. Timed answers check automatically and correct answers advance; Untimed still requires **Submit**. Held keys do not repeatedly answer questions. The shortcuts apply only to Square color in the installed and portable Windows editions, outside text fields; **D** remains the d-file key in coordinate drills.
- **Windows review shortcuts:** **Spacebar** activates **Continue**, and **R** activates **Retry this question**, when the corresponding button is available. These shortcuts do not affect text fields. Holding a key does not repeatedly advance or retry.
- **Edit before checking:** tap an entered coordinate to replace it. **Backspace** removes the current partial entry or the last coordinate; **Clear** empties the answer.
- **Untimed:** press **Submit** to check your answer. Enter in the text field also submits. Review the answer, then press **Continue** for the next question.
- **Timed:** an answer is checked automatically once all required coordinates and color choices are complete. Correct answers advance automatically after brief feedback. Incorrect answers stay on screen for examination; press **Continue** when ready. Partial entries wait for completion. **Check now** lets you submit early, including an incomplete answer.

For a ray, entering only some of the required squares is incomplete. Entering all squares in the wrong order is incorrect. After checking, the correction shows the expected sequence; when the board is shown, numbers mark the answer order.

## Timing, pauses, and ending a round

**Untimed** has no countdown and records no response or round duration or speed samples. No-repeat ends after its 64 anchors; other schedules run until you choose End drill. An optional board-preview countdown still applies.

**Timed** uses the minutes you choose; switching it on initially offers five minutes. **Time left** counts down only while you are answering. Preview, feedback review, and pauses do not use that time, so a five-minute round can take more than five minutes of wall-clock time. At zero, your current entry is frozen and checked. In No-repeat, the round ends with **Time is up** and **Start another round**. Other schedules keep the checked answer visible. No-repeat also ends when all 64 anchors are finished, even with time left.

| Control | What it does |
| --- | --- |
| **Pause / Resume** | Stops the question until you explicitly resume. Leaving the app also pauses it and marks that attempt interrupted. An interrupted preview starts again when resumed. |
| **Reveal** | Provides help and marks the attempt assisted. Assisted answers do not count as unaided recall. |
| **Skip** | Records a skipped question. Continue moves on; skipping does not complete a Coverage Sweep requirement. |
| **Retry this question** | Lets you practice the same question again. The original result remains the first attempt; an immediate retry does not establish delayed retention. |
| **Next view** | Sets the perspective for the next question without rotating the current question. It is disabled during a cold recall check. |
| **End drill** | Stops from answering, preview, pause, or feedback. An unchecked answer is recorded as skipped. The board stays on the drill page. |
| **Start another round** | Starts a fresh round with the current settings and a fresh timer. It does not reset coverage. |
| **Change drill** | Returns to setup when you choose to go there. |

The optional **Last round report** is collapsed at the bottom of setup only. Ending a round never opens it or navigates to it. It shows the latest completed round and is replaced when another round ends.

## Advanced settings

### Visibility and anchor focus

- **Visible:** keep the board available while answering.
- **Preview then hide:** study the board for the selected **Preview seconds**, then answer after it hides. Entry opens after the preview.
- **Hidden:** answer without seeing the board. Fully hidden square naming is unavailable because there would be no visible target to name. Color questions always hide the board while answering.
- **Anchor focus:** choose **All 64 anchors** or one square to practice from. For naming and color questions, it selects the target square.

Visibility and perspective have separate practice records. Success with a visible board does not establish hidden-board recall.

### Question schedule

The choices appear in this order:

| Schedule | How questions are chosen |
| --- | --- |
| **Coverage Sweep · resumable** (default) | Works through a shuffled queue of questions matching your selected skills, view, visibility, order, and anchor focus. It resumes unfinished coverage and interleaves occasional review. Completed sweeps begin a new cycle. |
| **Balanced learning & review** | Mixes untested questions, questions due for review, and older material. It aims to balance learning and recall rather than finish every question in a sweep first. |
| **All-neighbors rounds** | Groups selected neighbor drills by anchor. Neighbor naming and Neighbor name + color ask each valid direction once per selected type: 3 at a corner, 5 on an edge, or 8 inside. All neighbors at once adds one complete-set question for that anchor. Then another group begins. |
| **No-repeat · all 64 anchors** | One question per anchor, in shuffled order. The round ends after all 64, even with time left; no review questions are inserted. With mixed drills, one selected question type is chosen per anchor. |

An all-neighbors group does not end your practice session. Timed practice still uses your chosen duration, and untimed practice continues until End drill. With several skills selected, completing one skill's question does not count as completing the others.

### No-repeat anchors

Choose **Advanced settings → Question schedule → No-repeat · all 64 anchors**. This works with every normal drill, including **All neighbors at once**. It temporarily uses all 64 anchors instead of a single-anchor focus. Other schedules and the existing default are unchanged.

Each cycle presents every anchor once, with no review repeats. Direction, order, and drill variants count as the same anchor. With several drills selected, it asks one question from the selection per anchor, not every variant in the same cycle. Less-seen variants are preferred on later cycles.

Every new round starts fresh with all 64 anchors and, in Timed mode, a fresh countdown. Ending early, running out of time, or closing the app does not carry unfinished anchors into the next round. Within a round, a presented anchor counts as seen even if you skip it or end before answering; that does not award tested coverage. **Retry** deliberately keeps the same question for correction. After the 64th anchor, a correct Submit or Skip ends the round even if time remains. An incorrect or incomplete answer stays visible for review; choose **Finish round**, or Retry it. You stay on the drill page with **Start another round**. Only choosing that button (or starting from setup) begins a new shuffled cycle and a fresh countdown. No 65th question starts automatically. If time runs out first, the round ends on the drill page with **Time is up** and **Start another round**; starting again resets all 64 anchors, rather than resuming the unfinished round. **Reset coverage** clears the cycle along with the other progress. The separate Cold recall check keeps its own sampling rules.

### Cold recall check

**Cold recall check** samples eight hidden neighbor, diagonal, and rank/file questions in the chosen perspective. It is untimed and requires Submit. Corrections are deferred to the optional Last round report on setup so they do not coach the remaining answers. You can repeat the check, but a repeat soon afterward is recent practice, not evidence of long-term retention. The sample does not test the whole curriculum.

## Coverage and resetting

Open **Coverage** to review your progress:

- **Encountered:** the question has been presented.
- **Tested:** a graded attempt has been completed, including an incorrect or incomplete answer. Skipping does not count as tested.
- **Retained:** the app's delayed-recall rule has been met: at least three unaided first-attempt successes on different days spanning at least seven days. Later failures restart the review sequence.

Coverage shows both whole-curriculum totals and the current selection. Select an anchor to inspect its individual questions. These measures are practice records, not a guarantee of permanent memorization or chess rating improvement. See [Coverage and retention rules](docs/coverage-and-retention.md) for details.

**Reset coverage** asks for confirmation, then clears coverage, attempts, sessions, retention, review schedules, sweeps, and the no-repeat cycle for the current edition. It keeps settings. **It creates no backup.** Cancel leaves progress unchanged.

## Manual backups and restore

Backups are saved **only when you choose Export backup** on the Backups page and select a destination. The result is a JSON file. There are no automatic or recovery backups.

To restore, choose **Choose backup to restore**, select an exported file, review its details, and confirm replacement. Restore replaces the current edition's progress and settings; it does not merge histories or create a backup first.

Windows installed, Windows portable, and Android keep separate local storage. They do not automatically synchronize. You can manually transfer progress by exporting from one edition and restoring into another. Updates keep each edition's local storage; uninstalling Android removes its private storage.

## Build and verification

See `docs/build-and-release.md`, `docs/architecture.md`, and `docs/verification.md`. Canonical deliverables are in `release`; compiler intermediates are in `.build`, `src-tauri/target` and Android Gradle build directories. User data and signing material are excluded from source and package inputs.

The Windows application is not Authenticode-signed; Windows may display an unknown-publisher prompt. The Android release signing key is private and must be retained for future updates. Updates are manual; the app has no automatic updater.
