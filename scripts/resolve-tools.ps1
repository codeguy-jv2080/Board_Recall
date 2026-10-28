$ErrorActionPreference='Stop'
$script:ProjectRoot=Split-Path $PSScriptRoot -Parent
$cargoBin=Join-Path $env:USERPROFILE '.cargo\bin'
if(Test-Path -LiteralPath $cargoBin){$env:PATH=$cargoBin+';'+$env:PATH}
if(-not $env:JAVA_HOME){$jdk=Get-ChildItem -LiteralPath (Join-Path $env:USERPROFILE '.jdks') -Directory -ErrorAction SilentlyContinue | Where-Object {Test-Path -LiteralPath (Join-Path $_.FullName 'bin\javac.exe')} | Sort-Object Name -Descending | Select-Object -First 1; if($jdk){$env:JAVA_HOME=$jdk.FullName}}
if(-not $env:ANDROID_HOME){$env:ANDROID_HOME=Join-Path $env:LOCALAPPDATA 'Android\Sdk'}
if(-not $env:NDK_HOME){$ndk=Get-ChildItem -LiteralPath (Join-Path $env:ANDROID_HOME 'ndk') -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1;if($ndk){$env:NDK_HOME=$ndk.FullName}}
if($env:JAVA_HOME){$env:PATH=(Join-Path $env:JAVA_HOME 'bin')+';'+$env:PATH}
$env:CARGO_ENCODED_RUSTFLAGS="--remap-path-prefix=$($env:USERPROFILE)=/build-user"
function Assert-BoardRecallStopped {
 $running=@(Get-Process -ErrorAction Stop | Where-Object {$_.ProcessName -eq 'Board Recall'})
 if($running.Count){throw 'Board Recall is running. Close it, then run the build again. No application process will be closed automatically.'}
}
function Assert-CommandSucceeded([string]$Description){if($LASTEXITCODE -ne 0){throw "$Description failed with exit code $LASTEXITCODE"}}
