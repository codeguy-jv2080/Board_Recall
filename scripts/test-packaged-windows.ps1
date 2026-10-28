param([Parameter(Mandatory=$true)][string]$Executable,[Parameter(Mandatory=$true)][string]$TestDirectory,[int]$Width=1024,[int]$Height=720)
. "$PSScriptRoot\resolve-tools.ps1"
$exe=(Resolve-Path -LiteralPath $Executable).Path
$runtime=Join-Path (Split-Path $exe -Parent) 'WebViewRuntime'
foreach($file in @('msedgewebview2.exe','msedge.dll','icudtl.dat')){if(-not(Test-Path -LiteralPath (Join-Path $runtime $file))){throw "Self-test will not launch: bundled runtime file missing: $file"}}
if((Get-AuthenticodeSignature -LiteralPath (Join-Path $runtime 'msedgewebview2.exe')).Status -ne 'Valid'){throw 'Self-test will not launch: Microsoft runtime signature is invalid'}
$testRoot=[IO.Path]::GetFullPath($TestDirectory)
$cacheRoot=[IO.Path]::GetFullPath((Join-Path $ProjectRoot '.build'))+[IO.Path]::DirectorySeparatorChar
if(-not $testRoot.StartsWith($cacheRoot,[StringComparison]::OrdinalIgnoreCase)){throw 'Self-test storage must be inside this project build cache'}
if(Test-Path -LiteralPath $testRoot){throw 'Choose an unused isolated test directory; existing data will not be overwritten'}
$process=Start-Process -FilePath $exe -ArgumentList @('--smoke-test',('"'+$testRoot+'"'),'--smoke-width',$Width,'--smoke-height',$Height) -WindowStyle Hidden -PassThru
if(-not $process.WaitForExit(45000)){throw "Self-test did not exit within its own 40-second timeout; process $($process.Id) was not terminated"}
$report=Join-Path $testRoot 'report.json'
if(-not(Test-Path -LiteralPath $report)){throw "No self-test report was written; exit code $($process.ExitCode)"}
$result=Get-Content -LiteralPath $report -Raw | ConvertFrom-Json
if(-not $result.passed){throw "Packaged self-test failed: $($result.error)"}
$result | ConvertTo-Json -Depth 5
