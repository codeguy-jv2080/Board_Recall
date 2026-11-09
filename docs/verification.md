# Verification

Windows shortcut update, packaging completed 2026-11-09 (version 1.0.10):

- Windows shortcuts: V aliases H; Spacebar activates Continue and R activates Retry when their buttons are available. Holding a review shortcut does not repeat the action. Existing file/rank shortcuts, text fields, modifiers and Android behavior are preserved. README and in-app Help document the shortcuts.
- All 121 core and DOM tests passed. Both Windows executables passed all 84 packaged checks at 1024×720, including V, H, numpad ranks, R and Spacebar. The tests start with empty, isolated SQLite storage.
- The prior installer smoke failure was a test race: it checked the finished screen after the end timestamp was assigned but before persistence and rendering completed. The test now waits for the existing end operation to finish. Timed-round application behavior is unchanged.
- Installer and portable packages are complete in their established locations. The portable package finished through the normal packaging script after the earlier file lock cleared. The portable ZIP passes integrity checks and its executable hash matches the tested portable executable.
- Package contents exclude private data, and both editions include the bundled runtime and required notices. The 257 runtime files match the required runtime. Current file hashes are recorded in release/SHA256.json.
- The Android APK and existing portable data match their pre-build SHA-256 hashes. No Android rebuild, data migration or automatic backup was performed.

Prior full-release verification:

Version 1.0.10, verified on 2026-10-28. Package hashes and sizes are recorded in release/SHA256.json.

- Shared core and DOM tests: 111 passed across 14 files. No-repeat covers exactly 64 anchors per round, stops before question 65, and starts a fresh 64-anchor queue after completion, timeout, manual ending, or reopening. Tests cover Timed and Untimed, final-answer review and Retry, save failure, stopped clocks, explicit restart, and preserved coverage/settings.
- Packaged app: 80 checks passed at desktop and compact-phone sizes. Tested CSS viewports were 1024×720, 776×546, 390×779 and 360×642. Tests verify stop-at-64 with time remaining, Time is up on expiry, Start another round on the drill page, and a fresh 64-anchor queue and countdown after timeout. No automatic report navigation occurs. Existing entry, Help, layout, persistence, manual export and reset checks pass.
- Native SQLite code and storage schema are unchanged. Current packaged tests exercise the native persistence bridge, saved cycle validation, manual export and reset. The separate 17-test native suite last passed with 1.0.9.
- Production TypeScript, Windows and all three Android ABI builds passed. Both portable README copies match the shared README; in-app Help bundles those instructions.
- Windows installer and portable ZIP: integrity, required companions, matching executable hash and exclusion of private data verified. All 257 runtime files in each edition match the Microsoft-signed fixed runtime. Binary path checks passed. Temporary installer extraction was removed.
- Android: version 1.0.10/code 1000010, app.boardrecall.android, minimum API 26, target API 37, ARM64/ARMv7/x86-64, existing release signature, 16 KiB alignment, notices and binary paths verified. Release lint passed with existing Gradle/Java deprecation warnings. No INTERNET/debug flag; cleartext traffic and automatic system backup are disabled. Native system-bar padding is unchanged.
- Phone: app verified stopped, updated using install --user 0 -r, and installed version and APK SHA-256 verified against the canonical release. No UI was launched or controlled.

Existing portable SQLite files were unchanged. No automatic or recovery backups were created. No data migration or history reset was added.

Verification used invisible packaged tests with isolated synthetic data. No desktop control or visible test launch was used. Phone-size layout checks use the Windows renderer; physical-phone visual/touch checks and actual Windows installation/uninstallation remain manual. Windows binaries are unsigned; Android uses the existing release key.
