$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$packageJson = Get-Content -Raw -Path (Join-Path $root "package.json") | ConvertFrom-Json
$version = $packageJson.version
$distDir = Join-Path $root "dist"
$scriptPath = Join-Path $root "installer\lurnelly.iss"

if (!(Test-Path $distDir)) {
  New-Item -ItemType Directory -Path $distDir | Out-Null
}

$candidates = @()
$command = Get-Command "ISCC.exe" -ErrorAction SilentlyContinue
if ($command) {
  $candidates += $command.Source
}

if (${env:ProgramFiles(x86)}) {
  $candidates += (Join-Path ${env:ProgramFiles(x86)} "Inno Setup 7\ISCC.exe")
  $candidates += (Join-Path ${env:ProgramFiles(x86)} "Inno Setup 6\ISCC.exe")
}

if ($env:ProgramFiles) {
  $candidates += (Join-Path $env:ProgramFiles "Inno Setup 7\ISCC.exe")
  $candidates += (Join-Path $env:ProgramFiles "Inno Setup 6\ISCC.exe")
}

if ($env:LOCALAPPDATA) {
  $candidates += (Join-Path $env:LOCALAPPDATA "Programs\Inno Setup 7\ISCC.exe")
  $candidates += (Join-Path $env:LOCALAPPDATA "Programs\Inno Setup 6\ISCC.exe")
}

$iscc = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if (!$iscc) {
  throw "ISCC.exe was not found. Install Inno Setup 6 or add ISCC.exe to PATH."
}

Write-Host "[lurnelly] Building installer version $version"
& $iscc "/DMyAppVersion=$version" "/O$distDir" "/FLurnellySetup-$version" $scriptPath

if ($LASTEXITCODE -ne 0) {
  throw "Inno Setup failed with exit code $LASTEXITCODE"
}

$exePath = Join-Path $distDir "LurnellySetup-$version.exe"

if (Test-Path $exePath) {
  $hash = (Get-FileHash -Algorithm SHA256 -Path $exePath).Hash
  Write-Host "[lurnelly] Installer created:"
  Write-Host $exePath
  Write-Host "[lurnelly] SHA256:"
  Write-Host $hash
}
