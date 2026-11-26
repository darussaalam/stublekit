$ErrorActionPreference = "Stop"

$ProjectDir = $PSScriptRoot
$CargoBin = Join-Path $env:USERPROFILE ".cargo\bin"
$MingwPkgRoot = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages\BrechtSanders.WinLibs.POSIX.UCRT_Microsoft.Winget.Source_8wekyb3d8bbwe\mingw64\bin"

if (-not (Test-Path $MingwPkgRoot)) {
    $FoundGcc = Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages") -Recurse -Filter "gcc.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($FoundGcc) {
        $MingwPkgRoot = $FoundGcc.Directory.FullName
    }
}

$env:PATH = "$CargoBin;$MingwPkgRoot;$env:PATH"
$env:CARGO_TARGET_DIR = Join-Path $env:TEMP "kinetic-subtitle-target"

Write-Host "[1/4] Building Kinetic Subtitle Studio frontend (Vite production dist)..." -ForegroundColor Cyan
Push-Location $ProjectDir
try {
    npm run build
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend npm run build failed."
    }

    Write-Host "[2/4] Compiling Tauri v2 + Rust native release binary (MinGW GNU)..." -ForegroundColor Cyan
    cargo build --manifest-path (Join-Path $ProjectDir "src-tauri\Cargo.toml") --release
    if ($LASTEXITCODE -ne 0) {
        throw "Cargo release build failed."
    }
} finally {
    Pop-Location
}

$ReleaseDir = Join-Path $env:CARGO_TARGET_DIR "release"
$BuiltExe = Join-Path $ReleaseDir "kinetic_subtitle_studio.exe"
if (-not (Test-Path $BuiltExe)) {
    throw "Expected compiled binary not found at $BuiltExe"
}

$OutExe = Join-Path $ProjectDir "KineticSubtitleStudio.exe"
Copy-Item -Path $BuiltExe -Destination $OutExe -Force

Write-Host "[3/4] Locating WebView2Loader.dll for portable distribution..." -ForegroundColor Cyan
$LoaderDll = Join-Path $ReleaseDir "WebView2Loader.dll"
if (-not (Test-Path $LoaderDll)) {
    $FoundLoader = Get-ChildItem -Path (Join-Path $ReleaseDir "build") -Recurse -Filter "WebView2Loader.dll" -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match "x64" } | Select-Object -First 1
    if ($FoundLoader) {
        $LoaderDll = $FoundLoader.FullName
    }
}
if (-not (Test-Path $LoaderDll)) {
    $FallbackLoader = Join-Path (Split-Path $ProjectDir -Parent) "WebView2Loader.dll"
    if (Test-Path $FallbackLoader) {
        $LoaderDll = $FallbackLoader
    }
}
if (-not (Test-Path $LoaderDll)) {
    throw "WebView2Loader.dll not found in release artifacts."
}

$OutDll = Join-Path $ProjectDir "WebView2Loader.dll"
Copy-Item -Path $LoaderDll -Destination $OutDll -Force

Write-Host "[4/4] Portable Desktop Bundle Ready:" -ForegroundColor Green
Get-Item $OutExe, $OutDll | Select-Object Name, @{Name="MB";Expression={[math]::Round($_.Length / 1MB, 2)}}, FullName | Format-Table -AutoSize
