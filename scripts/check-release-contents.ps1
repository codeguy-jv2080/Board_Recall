. "$PSScriptRoot\resolve-tools.ps1"
Set-Location -LiteralPath $ProjectRoot
$archiver=Join-Path $env:ProgramFiles '7-Zip\7z.exe'
$packages=@(
 @{Path='release\windows-portable\Board Recall Portable.zip'; Required=@('Board Recall\Board Recall.exe','Board Recall\WebViewRuntime\msedgewebview2.exe','Board Recall\THIRD_PARTY_NOTICES.md')},
 @{Path='release\windows-installer\Board Recall Setup.exe'; Required=@('Board Recall.exe','WebViewRuntime\msedgewebview2.exe','THIRD_PARTY_NOTICES.md')},
 @{Path='release\android\Board Recall.apk'; Required=@('AndroidManifest.xml','assets\THIRD_PARTY_NOTICES.md','lib\arm64-v8a\libboard_recall_lib.so','lib\armeabi-v7a\libboard_recall_lib.so','lib\x86_64\libboard_recall_lib.so')}
)
foreach($package in $packages){
 $archive=Join-Path $ProjectRoot $package.Path
 if(-not(Test-Path -LiteralPath $archive)){throw "Package missing: $($package.Path)"}
 $listing=& $archiver l -slt $archive
 Assert-CommandSucceeded 'Package listing'
 $entries=@($listing | Where-Object {$_ -like 'Path = *'} | ForEach-Object {$_.Substring(7).Replace('/','\')})
 if($entries -match '(^|\\)(data|WebViewProfile|\.private)(\\|$)|\.(sqlite3?|db|jks|keystore|log)$'){throw "Private runtime material detected in $($package.Path)"}
 foreach($required in $package.Required){if($entries -notcontains $required){throw "Required package file missing: $required"}}
 Write-Output "Verified required files and absence of private data: $($package.Path)"
}
