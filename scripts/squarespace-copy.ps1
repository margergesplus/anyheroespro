# anyheroespro — copy the Squarespace code to the clipboard, one piece at a time.
# Run from anywhere:  powershell -ExecutionPolicy Bypass -File "D:\margergesplus\anyheroespro\scripts\squarespace-copy.ps1"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "`n anyheroespro -> Squarespace`n" -ForegroundColor Cyan

Get-Content (Join-Path $root 'squarespace\header-injection.html') -Raw | Set-Clipboard
Write-Host " [1/2] Copied HEADER code." -ForegroundColor Green
Write-Host "       Squarespace > page gear icon > Advanced > Page Header Code Injection > paste (Ctrl+V) > Save"
Read-Host  "       Press Enter when done"

Get-Content (Join-Path $root 'squarespace\code-block.html') -Raw | Set-Clipboard
Write-Host " [2/2] Copied PAGE code." -ForegroundColor Green
Write-Host "       Edit page > Add section > + > Code block > HTML, untick 'Display source' > paste (Ctrl+V) > Save"
Read-Host  "       Press Enter when done"

Write-Host "`n Checking margergesplus.com ..." -ForegroundColor Cyan
try {
  $html = (Invoke-WebRequest 'https://margergesplus.com' -UseBasicParsing -TimeoutSec 20).Content
  if ($html -match 'anyheroespro') { Write-Host " OK - anyheroespro is live on margergesplus.com`n" -ForegroundColor Green }
  else { Write-Host " Not visible yet - make sure the page is Published and set as Homepage (or open margergesplus.com/anyheroespro)`n" -ForegroundColor Yellow }
} catch { Write-Host " Could not reach margergesplus.com: $($_.Exception.Message)`n" -ForegroundColor Yellow }
