# Coverage and retention rules

Item IDs are `anchor|skill|canonicalDirection|order|orientation|visibility`, with `-` for fields that do not apply. Geometry is canonical: rotation changes presentation and arrows only. An empty ray or nonexistent adjacent square is never an item. Naming has visible/preview variants only. Color has one hidden orientation-independent item per square.

| Inventory | Base count |
| --- | ---: |
| Square naming | 64 |
| Square colors | 64 |
| Directed neighbors | 420 |
| Neighbor name + color (hidden board) | 420 per perspective |
| All neighbors at once (hidden board) | 64 per perspective |
| Diagonal rays per order | 196 |
| Rank/file rays per order | 224 |

Both orientations and all applicable visibility/order variants produce 8,848 operational task variants, including 840 single-neighbor name/color questions and 128 all-neighbors-at-once questions. There are 52 one-square diagonal rays and 32 one-square rank/file rays, so identical outward/reverse content is deduplicated in the separate 8,344 distinct-content total. Per-order histories and denominators remain explicit. Assistance is an attempt property, not an additional curriculum requirement.

Neighbor name + color always uses a hidden board and records one result requiring both the adjacent square's name and that square's color. Its coverage is separate from ordinary neighbors and standalone square colors. Both board perspectives have independent records. Selecting it in All-neighbors rounds includes one combined question per valid direction; selecting both neighbor types includes each type per direction. The existing cold recall sample remains neighbor/diagonal/rank-file naming.

All neighbors at once has one hidden item per anchor and view, without a direction or order field. Correctness requires the exact set of 3, 5 or 8 touching-square/color pairs in any order; duplicates do not substitute for missing squares. One graded complete-set question credits only that skill's anchor/view item, not its component squares in other drills. All-neighbors scheduling includes it once per anchor group. The cold recall sample is unchanged.

Encountered means a question was presented. Tested means a completed graded attempt, including incorrect or incomplete responses. Skipping does not establish tested coverage. A displayed anchor, a ray passing through a square, or a correct answer in a different skill/view/visibility never grants unrelated credit.

Retained requires at least three unassisted first-attempt successes on separate local calendar days, with at least seven calendar days between the first and latest success. Repeated same-day success cannot satisfy extra days. Immediate retries and assisted answers do not count. Later graded failures clear the retention sequence and make the item due. Visible success cannot establish hidden retention. This is a provisional product rule, not scientific proof of permanent mastery.

The review intervals after successful separate-day first attempts are 1, 3, 7 and then 14 days. Failures are due immediately, but the balanced scheduler avoids the last three items when other items exist. At least every third balanced selection prioritizes untested items when available. Other selections mix due items and occasional maintenance. Small focused scopes necessarily allow closer repeats; these are still not delayed retention.

Coverage Sweep is the default schedule; the choices are ordered Sweep, Balanced, All-neighbors. It persists a shuffled list per exact scope. Graded items leave its pending queue once; retries do not inflate completion. At most one review is interleaved after three sweep selections. Review never removes pending items. Completion starts a new cycle. A deliberately skipped item remains pending. All-neighbors rounds shuffle valid directions for one anchor at a time.

Cold recall samples eight hidden neighbor/diagonal/rank-file tasks in the chosen orientation, balancing weak and previously successful items when available. It spans anchors and defers corrections until the check ends. Its optional report at the bottom of setup shows actual sample size and anchor count, not whole-curriculum mastery. Ending stays on the drill page.

The dashboard shows whole-curriculum totals including disabled supporting drills, selected-scope totals, per-skill totals, diagonal order/view breakdowns, an anchor register and per-item status. Comparable speed groups use correct, unaided, uninterrupted first attempts and separate sequence lengths. Accuracy includes unaided first-attempt incomplete and incorrect responses; skips are reported separately.

From version 1.0.3, new untimed attempts record no duration and do not contribute speed samples. They still count toward coverage, accuracy and delayed retention. Historical timing data is preserved. Reset coverage is available at the top of Coverage; after confirmation, it clears all practice progress and history while preserving settings.

No-repeat (strategy `anchors`) keeps one edition-wide shuffled cycle of 64 anchor squares. It consumes one anchor when presenting a question, never inserts review questions, and selects a least-presented eligible question at that anchor. All directions, skills and orders share that anchor slot. Each new round replaces the cycle with all 64 anchors, including after time runs out, an early end, or app restart. Scope changes during the same active round keep its cycle. No-repeat temporarily overrides single-anchor focus. Skipping does not give tested coverage; Retry remains the same question. After the last anchor is answered correctly or skipped, the round ends even if time remains. A final incorrect/incomplete answer remains for review until Finish round or a correct Retry. The app stays on the drill page; another cycle requires an explicit start. Unfinished rounds never roll over into new rounds; time expiry ends the round, and another round starts from all 64 with a fresh countdown. A newly requested cycle avoids an immediate repeat across the boundary. Reset clears the cycle. Cold recall is independent.
