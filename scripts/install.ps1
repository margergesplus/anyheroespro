# anyheroespro installer for Windows — MarGerges Plus
# Usage:  powershell -ExecutionPolicy Bypass -File scripts\install.ps1 [-Dest <CEP extensions dir>] [-SkipFfmpeg]
param(
  [string]$Dest = (Join-Path $env:APPDATA 'Adobe\CEP\extensions\anyheroespro'),
  [switch]$SkipFfmpeg
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$src = Join-Path $repo 'plugin'
# release zip layout: install.ps1 sits inside the panel folder itself
if (Test-Path (Join-Path $PSScriptRoot 'CSXS\manifest.xml')) { $src = $PSScriptRoot }
if (-not (Test-Path (Join-Path $src 'CSXS\manifest.xml'))) { throw "anyheroespro panel files not found ($src)" }

Write-Host "`n  anyheroespro  ·  by MarGerges Plus`n" -ForegroundColor Cyan

# 1. allow unsigned CEP panels (CSXS 9–12)
foreach ($v in 9..12) {
  $k = "HKCU:\Software\Adobe\CSXS.$v"
  New-Item -Path $k -Force | Out-Null
  Set-ItemProperty -Path $k -Name PlayerDebugMode -Value '1' -Type String
}
Write-Host "  ✓ CEP debug mode enabled"

# 2. copy the panel (keeps any keys you already placed in the installed keys folder)
$keepKeys = $null
if (Test-Path (Join-Path $Dest 'keys')) {
  $keepKeys = Join-Path $env:TEMP ("ahp-keys-" + [guid]::NewGuid())
  Copy-Item (Join-Path $Dest 'keys') $keepKeys -Recurse
}
if (Test-Path $Dest) { Remove-Item $Dest -Recurse -Force }
New-Item -ItemType Directory -Force $Dest | Out-Null
Copy-Item (Join-Path $src '*') $Dest -Recurse -Force -Exclude 'install.ps1','install.sh'
Copy-Item (Join-Path $src '.debug') $Dest -Force -ErrorAction SilentlyContinue
if ($keepKeys) { Copy-Item (Join-Path $keepKeys '*') (Join-Path $Dest 'keys') -Recurse -Force; Remove-Item $keepKeys -Recurse -Force }
Write-Host "  ✓ panel installed to $Dest"

# 3. clean & enhance voice backend
$node = Get-Command node -ErrorAction SilentlyContinue
$prevEap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'   # npm/node write warnings to stderr
if ($node -and ([version]((& node -v 2>$null) -replace '^v','') -ge [version]'20.0.0')) {
  Push-Location (Join-Path $Dest 'modules\clean-voice-backend')
  & npm ci --omit=dev --no-audit --no-fund *> $null
  if ($LASTEXITCODE -ne 0) { & npm install --omit=dev --no-audit --no-fund *> $null }
  Pop-Location
  Write-Host "  ✓ voice backend dependencies installed"
} else {
  Write-Host "  ! Node.js 20+ not found — Clean & Enhance Voice needs it (https://nodejs.org)" -ForegroundColor Yellow
}
$ErrorActionPreference = $prevEap

# 4. FFmpeg (shared location ~/.anyheroespro/ffmpeg, also found on PATH / C:\ffmpeg)
$ffDir = Join-Path $env:USERPROFILE '.anyheroespro\ffmpeg'
$haveFf = (Get-Command ffmpeg -ErrorAction SilentlyContinue) -or (Test-Path 'C:\ffmpeg\bin\ffmpeg.exe') -or (Test-Path (Join-Path $ffDir 'ffmpeg.exe'))
if (-not $haveFf -and -not $SkipFfmpeg) {
  Write-Host "  … downloading FFmpeg (essentials build)"
  New-Item -ItemType Directory -Force $ffDir | Out-Null
  $zip = Join-Path $env:TEMP 'ahp-ffmpeg.zip'
  Invoke-WebRequest 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip' -OutFile $zip -UseBasicParsing
  $x = Join-Path $env:TEMP 'ahp-ffmpeg'
  Expand-Archive $zip $x -Force
  Get-ChildItem $x -Recurse -Include ffmpeg.exe, ffprobe.exe | Copy-Item -Destination $ffDir -Force
  Remove-Item $zip, $x -Recurse -Force
  Write-Host "  ✓ FFmpeg installed to $ffDir"
} else { Write-Host "  ✓ FFmpeg available" }

Write-Host "`n  Done. Restart Premiere Pro → Window → Extensions → anyheroespro"
Write-Host "  Add your keys: drop keys.txt / service-account .json into $Dest\keys  (or use the key button in the panel)`n"
