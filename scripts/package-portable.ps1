. "$PSScriptRoot\resolve-tools.ps1"
Set-Location -LiteralPath $ProjectRoot
Assert-BoardRecallStopped
$portable=Join-Path $ProjectRoot 'release\windows-portable\Board Recall'
New-Item -ItemType Directory -Force -Path $portable | Out-Null
Copy-Item -LiteralPath 'src-tauri\target\release\Board Recall.exe' -Destination (Join-Path $portable 'Board Recall.exe') -Force
$runtime=Join-Path $ProjectRoot '.build\webview-extracted\Microsoft.WebView2.FixedVersionRuntime.156.0.4314.50.x64'
$target=Join-Path $portable 'WebViewRuntime'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Get-ChildItem -LiteralPath $runtime -Force | Copy-Item -Destination $target -Recurse -Force
Copy-Item -LiteralPath 'README.md','THIRD_PARTY_NOTICES.md' -Destination $portable -Force
$zip=Join-Path $ProjectRoot 'release\windows-portable\Board Recall Portable.zip'
$archiver=Join-Path $env:ProgramFiles '7-Zip\7z.exe'
if(-not (Test-Path -LiteralPath $archiver)){throw '7-Zip is required for deterministic clean packaging'}
# Only the application, runtime and neutral documentation are packaging inputs.
# Existing portable data is never touched or copied into the ZIP.
if(Test-Path -LiteralPath $zip){Remove-Item -LiteralPath $zip -Force}
Push-Location -LiteralPath (Split-Path $portable -Parent)
try{& $archiver a -tzip $zip 'Board Recall\Board Recall.exe' 'Board Recall\WebViewRuntime' 'Board Recall\README.md' 'Board Recall\THIRD_PARTY_NOTICES.md' '-mx=7'; Assert-CommandSucceeded 'Portable ZIP'}finally{Pop-Location}
