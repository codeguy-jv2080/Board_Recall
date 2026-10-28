param([ValidateSet('All','Installed','Portable')][string]$Edition='All')
. "$PSScriptRoot\resolve-tools.ps1"
Set-Location -LiteralPath $ProjectRoot
Assert-BoardRecallStopped
$runtime=Join-Path $ProjectRoot '.build\webview-extracted\Microsoft.WebView2.FixedVersionRuntime.156.0.4314.50.x64'
if(-not (Test-Path -LiteralPath (Join-Path $runtime 'msedgewebview2.exe'))){throw 'Download and extract the pinned Microsoft fixed runtime as documented in docs/build-and-release.md first.'}
& pnpm build
Assert-CommandSucceeded 'Frontend compilation'
if($Edition -in @('All','Installed')){
 & node node_modules/@tauri-apps/cli/tauri.js build --config src-tauri/tauri.installed.conf.json --bundles nsis
 Assert-CommandSucceeded 'Windows installer build'
 Assert-BoardRecallStopped
 $installer=Get-ChildItem -LiteralPath 'src-tauri\target\release\bundle\nsis' -Filter '*-setup.exe' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
 if(-not $installer){throw 'Installer was not generated'}
 New-Item -ItemType Directory -Force -Path 'release\windows-installer' | Out-Null
 Copy-Item -LiteralPath $installer.FullName -Destination 'release\windows-installer\Board Recall Setup.exe' -Force
}
if($Edition -in @('All','Portable')){
 & node node_modules/@tauri-apps/cli/tauri.js build --config src-tauri/tauri.portable.conf.json --features portable --no-bundle
 Assert-CommandSucceeded 'Windows portable build'
 & "$PSScriptRoot\package-portable.ps1"
}
