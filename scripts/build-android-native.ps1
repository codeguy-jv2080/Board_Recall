param([ValidateSet('aarch64','armv7','x86_64','i686')][string]$Target='aarch64',[switch]$DebugBuild)
. "$PSScriptRoot\resolve-tools.ps1"
Set-Location -LiteralPath $ProjectRoot
$targets=@{
 aarch64=@('aarch64-linux-android','aarch64-linux-android26-clang.cmd','arm64-v8a')
 armv7=@('armv7-linux-androideabi','armv7a-linux-androideabi26-clang.cmd','armeabi-v7a')
 x86_64=@('x86_64-linux-android','x86_64-linux-android26-clang.cmd','x86_64')
 i686=@('i686-linux-android','i686-linux-android26-clang.cmd','x86')
}
$info=$targets[$Target];$triple=$info[0];$envKey=$triple.Replace('-','_');$ndkBin=Join-Path $env:NDK_HOME 'toolchains\llvm\prebuilt\windows-x86_64\bin'
Set-Item -LiteralPath "Env:CARGO_TARGET_$($envKey.ToUpper())_LINKER" -Value (Join-Path $ndkBin $info[1])
Set-Item -LiteralPath "Env:CC_$envKey" -Value (Join-Path $ndkBin $info[1])
Set-Item -LiteralPath "Env:AR_$envKey" -Value (Join-Path $ndkBin 'llvm-ar.exe')
$env:TAURI_ANDROID_PROJECT_PATH=Join-Path $ProjectRoot 'src-tauri\gen\android'
$env:TAURI_ANDROID_PACKAGE_UNESCAPED='app.boardrecall.android'
$env:WRY_ANDROID_PACKAGE='app.boardrecall.android'
$env:WRY_ANDROID_LIBRARY='board_recall_lib'
$env:WRY_ANDROID_KOTLIN_FILES_OUT_DIR=Join-Path $env:TAURI_ANDROID_PROJECT_PATH 'app\src\main\java\app\boardrecall\android\generated'
New-Item -ItemType Directory -Force -Path $env:WRY_ANDROID_KOTLIN_FILES_OUT_DIR | Out-Null
$buildArgs=@('build','--manifest-path','src-tauri/Cargo.toml','--target',$triple,'--lib','--features','tauri/custom-protocol','--locked')
$profile='debug';if(-not $DebugBuild){$buildArgs+='--release';$profile='release'}
& cargo @buildArgs
Assert-CommandSucceeded "Android native build ($Target)"
$destination=Join-Path $env:TAURI_ANDROID_PROJECT_PATH "app\src\main\jniLibs\$($info[2])"
New-Item -ItemType Directory -Force -Path $destination | Out-Null
Copy-Item -LiteralPath "src-tauri\target\$triple\$profile\libboard_recall_lib.so" -Destination (Join-Path $destination 'libboard_recall_lib.so') -Force
