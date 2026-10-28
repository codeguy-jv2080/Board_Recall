# Local storage and manual backups

There was no original storage to migrate. Schema 1 creates an empty database on first launch.

| Edition | Storage |
| --- | --- |
| Windows installed | `%LOCALAPPDATA%/Board Recall/Installed/board-recall.sqlite3` |
| Windows portable | `data/board-recall.sqlite3` beside `Board Recall.exe` |
| Android | Tauri application-private local-data directory, `board-recall.sqlite3` |
| Development | Ignored `.local-data/development` |
| Packaged self-test | Explicit isolated `.build` test directory |

The Windows WebView profile is placed under the same edition's storage root. Settings, coverage summaries, resumable sweep state and sessions are stored in SQLite's `state` table; ordered immutable attempts are stored separately. `metadata` records an optimistic revision. A stale application instance cannot overwrite a newer revision. On restart, an unfinished session is closed without crediting an unsubmitted answer.

All writes are transactional. No attempt is counted twice by ID. Existing attempt records cannot be edited or removed through normal saves. Save errors stop question progression and remain visible with Retry save. A corrupt database is not deleted or replaced. A database with a newer schema version is rejected without downgrade.

Schema migration 0001 initializes a new database. Future numbered migrations must run transactionally and preserve all progress. There is no historical migration from another app or edition.

Backup format 1 contains an application marker, export timestamp, schema version, settings, coverage, attempts, sweeps and sessions. Native validation rejects unknown fields, invalid types, impossible item identities, incompatible versions, malformed dates and duplicate IDs. Size is capped at 100 MiB. The UI presents the validated attempt count and export date and requires an explicit replacement confirmation.

Restore replaces data in one transaction; failure rolls back. It creates no backup. The selected input file is left intact. There is no merge or automatic inter-edition import.

Version 1.0.3 retains schema 1 and adds optional `timed` metadata to new attempts and sessions. Missing fields in legacy records remain omitted when serialized, preserving their immutable bytes and historical timing data. New untimed records must have zero duration and cannot be valid timing samples. Existing databases and backups can be read without conversion. Backups containing the new metadata should be restored with version 1.0.3 or newer; older builds reject unknown fields rather than rewriting them.

Confirmed Coverage reset clears coverage, attempts, sessions, review schedules and sweeps in one transaction and keeps settings. It creates no backup. This operation affects only the current edition.

Backups are manual only: Export backup writes JSON to the location selected by the user. Version 1.0.5 removes automatic and recovery backup creation from reset and restore.

Portable packaging explicitly includes only application files, runtime and neutral documentation. It neither reads nor removes the portable data folder. Android private storage is removed by Android on uninstall; export before uninstalling. Upgrades with the same application ID and signing key preserve it.

Version 1.0.7 keeps schema 1 and adds the `neighbor-color` skill with hidden-board item IDs. Attempts store the square and color as two response/expected strings. Existing records and settings are unchanged; no data conversion or reset runs. Native and JSON validation now accept the 8,720-item curriculum. Manual exports containing this skill require version 1.0.7 or newer; older builds reject the unfamiliar skill. Existing exports remain readable.

Version 1.0.8 adds `neighbors-all` items with hidden visibility and no direction or order. Each response/expected entry is one square/color pair such as `e5 dark`; this skill can have up to eight expected entries. Legacy skills retain their seven-entry native limit. The curriculum capacity is 8,848 items. Schema 1, existing settings, and stored records stay unchanged; no migration, reset or backup runs. Manual exports containing the new skill require 1.0.8 or newer.

The generated Windows uninstaller deletes the listed application/runtime files and removes the installation folder only if empty. It does not recursively remove the custom `Installed` data directory or the portable edition. Windows progress is intentionally preserved after uninstall; its removal is a separate user action. The standard uninstaller's app-data checkbox concerns Tauri's identifier-based default directories, not this application's custom SQLite directory.

Version 1.0.4 keeps schema 1 and every existing history record. On first load, a transaction validates the existing state, updates only `settings.strategy` to `sweep` with SQLite `json_set`, increments the revision, and records `coverage_sweep_default` in metadata. The attempts table and other settings/collections are untouched. New storage stays empty and uses the frontend Sweep default. The marker prevents later starts or JSON restores from overriding a subsequently chosen strategy. Invalid data aborts the transaction. No edition data is copied or reset.

Version 1.0.9 adds the `anchors` scheduling choice and optional `anchorCycle` state (pending squares, cycle number, last anchor). Existing schema-1 data without this field remains readable and is not converted or reset. The cycle is saved in the existing SQLite state transaction and cleared only by the existing explicit reset/restore operations. Manual exports containing the new schedule/state require 1.0.9 or newer. No automatic backup is created.

Version 1.0.10 keeps the same storage format. For No-repeat, an explicit new round replaces the previous round's anchor queue with a fresh 64-anchor cycle, whether the prior round finished, timed out, ended early, or was interrupted by closing the app. Stored attempts, coverage and settings are preserved; unfinished rounds never carry into a new round. No reset, migration or backup runs during the update.
