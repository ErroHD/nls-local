# NLS Local - Einrichtung für Windows 10/11 (PowerShell 5.1 oder 7)
#
#   powershell -ExecutionPolicy Bypass -File install\windows.ps1            prüfen + einrichten (installiert keine Programme)
#   powershell -ExecutionPolicy Bypass -File install\windows.ps1 -Install   fehlende Programme mit winget installieren
#   powershell -ExecutionPolicy Bypass -File install\windows.ps1 -Check     nur prüfen, nichts ändern (Probelauf)
#   ... -AssetsFrom D:\nls-assets-pack\v1                                    Materialpaket aus einem Ordner statt GitHub
#
# Idempotent: ein zweiter Lauf überspringt alles, was schon da ist. Nach einem Abbruch einfach neu starten.
# Speichert keine Zugangsdaten. Die GitHub-Anmeldung macht der Kunde selbst (gh auth login).
param(
  [switch]$Install,
  [switch]$Check,
  [string]$AssetsFrom = ''
)
$ErrorActionPreference = 'Stop'
$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (-not $env:NLS_HOME) { $env:NLS_HOME = Join-Path $env:USERPROFILE 'NLS' }
$Venv = Join-Path $env:NLS_HOME 'venv'
$Missing = New-Object System.Collections.ArrayList

function Step($t) { Write-Host "`n== $t" -ForegroundColor Cyan }
function Ok($t) { Write-Host "  OK     $t" -ForegroundColor Green }
function Miss($t) { Write-Host "  FEHLT  $t" -ForegroundColor Yellow }
function Info($t) { Write-Host "  $t" }
function Die($t, $code = 1) { Write-Host "`nFEHLER: $t" -ForegroundColor Red; exit $code }
function Have($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Run-Native([string]$exe, [string[]]$argv, [switch]$Quiet) {
  # native tools write progress to stderr; that must not count as an error under ErrorActionPreference=Stop.
  # Output goes to the console (or nowhere), never into the return value, so callers get only the exit code.
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  if ($Quiet) { & $exe @argv *> $null } else { & $exe @argv | Out-Host }
  $code = $LASTEXITCODE
  $ErrorActionPreference = $old
  return $code
}
function Hash16($file) { if (Test-Path $file) { (Get-FileHash $file -Algorithm SHA256).Hash.Substring(0, 16) } else { 'none' } }

Write-Host "NLS Local - Einrichtung (Windows)" -ForegroundColor White
Info "Programmordner: $Repo"
Info "NLS-Ordner:     $env:NLS_HOME"
if ($Check) { Info 'Modus: nur prüfen (es wird nichts verändert)' }

# ------------------------------------------------------------------ Rechner
Step 'Rechner'
$ramGB = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
if ($ramGB -ge 16) { Ok "$ramGB GB Arbeitsspeicher" } else { Write-Host "  HINWEIS $ramGB GB Arbeitsspeicher (16 GB empfohlen; Renders werden langsamer)" -ForegroundColor Yellow }
$drive = (Split-Path -Qualifier $env:NLS_HOME).TrimEnd(':')
$freeGB = [math]::Round((Get-PSDrive $drive).Free / 1GB)
if ($freeGB -ge 35) { Ok "$freeGB GB frei auf ${drive}:" } else { Miss "nur $freeGB GB frei auf ${drive}: (mind. 35 GB nötig: Material ca. 15 GB + Programme + Zwischendateien)"; [void]$Missing.Add('platz') }

# ------------------------------------------------------------------ Programme (winget)
Step 'Programme'
$tools = @(
  @{ name = 'Git'; cmd = 'git'; id = 'Git.Git'; test = { Have 'git' } },
  @{ name = 'Node.js 22+'; cmd = 'node'; id = 'OpenJS.NodeJS.LTS'; test = { (Have 'node') -and ([int]((node -v).TrimStart('v').Split('.')[0]) -ge 22) } },
  @{ name = 'Python 3.11'; cmd = 'py'; id = 'Python.Python.3.11'; test = { (Have 'py') -and ((Run-Native 'py' @('-3.11', '-c', 'import sys') -Quiet) -eq 0) } },
  @{ name = 'ffmpeg 8 mit whisper'; cmd = 'ffmpeg'; id = 'Gyan.FFmpeg'; test = { (Have 'ffmpeg') -and (Have 'ffprobe') -and ((& ffmpeg -hide_banner -filters 2>$null | Out-String) -match '\bwhisper\b') } }
)
$toInstall = @()
foreach ($t in $tools) {
  if (& $t.test) { Ok $t.name } else { Miss "$($t.name)  (winget install --id $($t.id) -e)"; $toInstall += $t }
}
if ($toInstall.Count -gt 0) {
  if ($Check) { foreach ($t in $toInstall) { [void]$Missing.Add($t.id) } }
  elseif (-not $Install) {
    Write-Host "`nEs fehlen Programme. Mit Erlaubnis installieren:" -ForegroundColor Yellow
    Write-Host "  powershell -ExecutionPolicy Bypass -File install\windows.ps1 -Install"
    exit 3
  } else {
    if (-not (Have 'winget')) { Die 'winget fehlt (App-Installer aus dem Microsoft Store installieren, dann neu starten).' }
    foreach ($t in $toInstall) {
      Info "installiere $($t.name) ..."
      $code = Run-Native 'winget' @('install', '--id', $t.id, '-e', '--silent', '--accept-package-agreements', '--accept-source-agreements')
      if ($code -ne 0 -and $code -ne -1978335189) { Die "winget konnte $($t.id) nicht installieren (Code $code)." }
    }
    Refresh-Path
    foreach ($t in $toInstall) {
      if (& $t.test) { Ok "$($t.name) installiert" }
      else { Die "$($t.name) ist installiert, aber in diesem Fenster noch nicht sichtbar. Terminal schließen, neu öffnen und den Befehl nochmal starten." 5 }
    }
  }
}

if (-not $Check -and $Missing.Count -gt 0) { Write-Host "`nNoch offen: $($Missing -join ', ')" -ForegroundColor Yellow; exit 4 }

# ------------------------------------------------------------------ Python
Step "Python-Umgebung ($Venv)"
$py = Join-Path $Venv 'Scripts\python.exe'
$req = Join-Path $Repo 'tiktok-videos\erik-editor\requirements.txt'
$stamp = "$(Hash16 $req)-cv4"
$venvOk = (Test-Path $py) -and ((Get-Content (Join-Path $Venv '.nls-req') -ErrorAction SilentlyContinue) -eq $stamp) -and ((Run-Native $py @('-c', 'import faster_whisper, numpy, cv2; cv2.CascadeClassifier; cv2.FaceDetectorYN') -Quiet) -eq 0)
if ($venvOk) { Ok 'faster-whisper, OpenCV, numpy da' }
elseif ($Check) { Miss 'Python-Pakete (werden beim Einrichten installiert)'; [void]$Missing.Add('venv') }
else {
  New-Item -ItemType Directory -Force $env:NLS_HOME | Out-Null
  if (-not (Test-Path $py)) { if ((Run-Native 'py' @('-3.11', '-m', 'venv', $Venv)) -ne 0) { Die 'venv ließ sich nicht anlegen.' } }
  [void](Run-Native $py @('-m', 'pip', 'install', '-q', '--upgrade', 'pip'))
  if ((Run-Native $py @('-m', 'pip', 'install', '-q', '-r', $req, 'opencv-python-headless<5', 'numpy')) -ne 0) { Die 'pip install ist fehlgeschlagen (siehe oben).' }
  Set-Content -Path (Join-Path $Venv '.nls-req') -Value $stamp -Encoding ascii
  Ok 'Python-Pakete installiert'
}

# ------------------------------------------------------------------ Node-Pakete
Step 'Node-Pakete'
foreach ($d in @('nls-studio', 'tiktok-videos\studio')) {
  $dir = Join-Path $Repo $d
  $h = Hash16 (Join-Path $dir 'package-lock.json')
  $mark = Join-Path $dir 'node_modules\.nls-lock'
  if ((Test-Path $mark) -and ((Get-Content $mark) -eq $h)) { Ok $d; continue }
  if ($Check) { Miss "$d (npm ci)"; [void]$Missing.Add("npm:$d"); continue }
  Push-Location $dir
  $code = Run-Native 'npm.cmd' @('ci', '--no-audit', '--no-fund', '--loglevel=error')
  Pop-Location
  if ($code -ne 0) { Die "npm ci in $d fehlgeschlagen." }
  Set-Content -Path $mark -Value $h -Encoding ascii
  Ok "$d installiert"
}
if (-not $Check) {
  Push-Location (Join-Path $Repo 'nls-studio')
  if ((Run-Native 'npx.cmd' @('--offline', '-y', 'hyperframes@0.8.225', '--version') -Quiet) -eq 0) { Ok 'HyperFrames im Cache' }
  elseif ((Run-Native 'npx.cmd' @('-y', 'hyperframes@0.8.225', '--version')) -eq 0) { Ok 'HyperFrames geladen' }
  else { Write-Host '  HINWEIS HyperFrames (Grafik-Szenen) ließ sich nicht laden; später nochmal' -ForegroundColor Yellow }
  Pop-Location
}

# ------------------------------------------------------------------ Materialpaket
Step 'Materialpaket'
$assetsArgs = @((Join-Path $Repo 'install\assets.mjs'))
if ($Check) { $assetsArgs += '--status' }
if ($AssetsFrom) { $assetsArgs += @('--from', $AssetsFrom) }
if ((Run-Native 'node' $assetsArgs) -ne 0) {
  if ($Check) { [void]$Missing.Add('assets') } else { Die 'Materialpaket unvollständig (Befehl einfach nochmal starten, er setzt fort).' }
}

# ------------------------------------------------------------------ Prüfung
Step 'Prüfung (npm run local:check)'
if (-not $env:NLS_PYTHON -and (Test-Path $py)) { $env:NLS_PYTHON = $py }
Push-Location (Join-Path $Repo 'nls-studio')
$rc = Run-Native 'npm.cmd' @('run', '--silent', 'local:check')
Pop-Location
if ($rc -eq 0 -and $Missing.Count -eq 0) {
  if (-not $Check) {
    # "NLS Studio" on the desktop: starts NLS Local (if needed) and opens the page
    $cmd = Join-Path $Repo 'NLS Studio.cmd'
    Set-Content -Path $cmd -Encoding ascii -Value "@echo off`r`ncd /d `"$Repo`"`r`nnode install\nls.mjs start --open`r`nif errorlevel 1 pause"
    try {
      $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'NLS Studio.lnk'
      $sc = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
      $sc.TargetPath = $cmd; $sc.WorkingDirectory = $Repo; $sc.WindowStyle = 7; $sc.Description = 'NLS Local starten'
      $sc.Save()
      Ok "Desktop-Verknüpfung: $lnk"
    } catch { Write-Host "  HINWEIS Verknüpfung nicht angelegt ($($_.Exception.Message)); Start: `"$cmd`"" -ForegroundColor Yellow }
  }
  Write-Host "`nFertig. Starten: Doppelklick auf 'NLS Studio' (Desktop) oder: node install\nls.mjs start --open   (die Adresse zeigt der Start an, normalerweise http://127.0.0.1:5190)" -ForegroundColor Green
  exit 0
}
if ($Missing.Count -gt 0) { Write-Host "`nNoch offen: $($Missing -join ', ')" -ForegroundColor Yellow }
exit 1
