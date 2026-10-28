. "$PSScriptRoot\resolve-tools.ps1"
Set-Location -LiteralPath $ProjectRoot
$files=@('release\windows-installer\Board Recall Setup.exe','release\windows-portable\Board Recall Portable.zip','release\windows-portable\Board Recall\Board Recall.exe','release\android\Board Recall.apk')
foreach($file in $files){if(-not(Test-Path -LiteralPath $file)){throw "Missing deliverable: $file"}}
& "$PSScriptRoot\check-release-contents.ps1"
$hashes=foreach($file in $files){$hash=Get-FileHash -LiteralPath $file -Algorithm SHA256;[pscustomobject]@{file=$file.Replace('\','/');sha256=$hash.Hash.ToLower();bytes=(Get-Item -LiteralPath $file).Length}}
$hashes | ConvertTo-Json | Set-Content -LiteralPath 'release\SHA256.json' -Encoding utf8
$hashes | Format-Table -AutoSize
