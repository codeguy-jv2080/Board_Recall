# Building and releasing

Version: 1.0.10. Package manager: pnpm 11.25.0. Dependency versions are pinned by pnpm-lock.yaml and src-tauri/Cargo.lock.

Build prerequisites: Node 24+, pnpm, Rust stable with Windows MSVC and Android targets, Visual Studio C++ build tools and Windows SDK, JDK 21, Android SDK/NDK, and 7-Zip. This build uses SDK 37, NDK 30.0.16248370 and Gradle 9.6.1. The app itself requires none of these tools.

From the project root:

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm build
cargo test --manifest-path src-tauri/Cargo.toml --tests
./scripts/build-windows.ps1
./scripts/build-android.ps1
./scripts/verify-packages.ps1
```

`resolve-tools.ps1` uses installed tools and process-local environment variables. It does not modify machine settings. Build scripts stop if Board Recall is running. They update the canonical release paths rather than creating alternate application distributions.

The Windows runtime is Microsoft.WebView2.FixedVersionRuntime.156.0.4314.50.x64. Download its CAB from the official Microsoft WebView2 page and extract it beneath `.build/webview-extracted`, retaining that directory name. The inspected download URL is:

https://msedge.sf.dl.delivery.mp.microsoft.com/filestreamingservice/files/bd9305d7-a7d7-44fe-b8bf-aefad5d6cdb5/Microsoft.WebView2.FixedVersionRuntime.156.0.4314.50.x64.cab

Verify Microsoft's signature on `msedgewebview2.exe`. Both Windows packages place the complete runtime in `WebViewRuntime` beside `Board Recall.exe`. The native application selects that directory before creating its WebView. Fixed runtimes do not update themselves; future app releases must deliberately refresh the runtime and its pinned configuration.

The Tauri Android template normally uses symbolic links. This machine does not allow creating them. The maintained Gradle BuildTask instead invokes `scripts/build-android-native.ps1`, which compiles the shared Rust library and copies it into the correct ABI directory. This keeps the project buildable without Windows Developer Mode. Machine-specific `tauri.settings.gradle` and other generated dependency paths are ignored and regenerated from Cargo metadata during native compilation.

Android signing reads `.private/board-recall-release.jks` and `.private/android-key-password.txt` through process environment variables. These files must remain private and must be backed up together. Do not generate a replacement key for updates to an established installation. Neither key nor password is copied into an APK, installer or ZIP. There is no keystore password in shared Gradle files. Windows binaries are unsigned; no Authenticode certificate is configured.

The Android release command builds a universal APK for ARM64, ARMv7 and x86-64. Compile-only debug checks may be made through `assembleUniversalDebug`; debug APKs remain compiler outputs and are not the canonical release. Android Studio can open `src-tauri/gen/android` after the native preparation step has generated local Gradle dependency paths.

The release script generates `app/tauri.properties` from the shared `tauri.conf.json` version before Gradle runs and verifies the resulting APK metadata. Numeric versions use Android version code `major × 1,000,000 + minor × 1,000 + patch`, with bounds checked before building. This prevents a rebuilt APK from retaining an earlier generated version number.

Canonical packages:

- `release/windows-installer/Board Recall Setup.exe`
- `release/windows-portable/Board Recall/` and `release/windows-portable/Board Recall Portable.zip`
- `release/android/Board Recall.apk`

`release/SHA256.json` identifies delivered files. Before future publication, check source and package contents for personal data, preserve local storage, and verify every remote deliverable. No publishing or deployment is part of this build.

Packaged Windows self-tests run through `scripts/test-packaged-windows.ps1 -Executable <packaged-exe> -TestDirectory <unused-directory-under-.build>`. The script verifies runtime files and Microsoft's signature before launch. Tests create an invisible window, use isolated SQLite storage, exercise the packaged JavaScript/native bridge, and write `report.json`. The WebView also renders its own test content to PNG files for visual inspection; it does not capture the desktop. Test commands reject normal application mode. Normal manual layout and Android device checks are separate.
