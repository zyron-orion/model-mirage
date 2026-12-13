param([switch]$Launch)
$ErrorActionPreference = "Stop"
if ($env:OS -ne "Windows_NT") { throw "Run this script on Windows with the MSVC Rust toolchain." }
$projectRoot = Split-Path $PSScriptRoot -Parent
Push-Location $projectRoot
try {
  foreach ($tool in @("node", "npm", "cargo", "rustup")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "Missing prerequisite: $tool" }
  }
  & rustup target add x86_64-pc-windows-msvc
  if ($LASTEXITCODE -ne 0) { throw "Windows MSVC target setup failed." }
  & npm ci
  if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed." }
  foreach ($check in @("check", "check:ui", "check:desktop", "test", "build", "build:ui")) {
    & npm run $check
    if ($LASTEXITCODE -ne 0) { throw "Validation failed: $check" }
  }
  & npx playwright install chromium
  if ($LASTEXITCODE -ne 0) { throw "Browser installation failed." }
  & npm run test:desktop
  if ($LASTEXITCODE -ne 0) { throw "Desktop browser tests failed." }
  & cargo test --locked --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc
  if ($LASTEXITCODE -ne 0) { throw "Windows backend tests failed." }
  & npm run desktop:build -- --target x86_64-pc-windows-msvc -- --locked
  if ($LASTEXITCODE -ne 0) { throw "Windows installer build failed." }
  $executable = Join-Path $projectRoot "src-tauri/target/x86_64-pc-windows-msvc/release/modelmirage.exe"
  Write-Host "Build ready: $executable"
  Write-Host "Verify dragging, minimize, maximize/restore, close, F11 and 100/125/150/200 percent DPI scaling on Windows."
  if ($Launch) { Start-Process $executable }
} finally { Pop-Location }
