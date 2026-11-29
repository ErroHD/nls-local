# NLS Local - Ein-Zeilen-Installation für Windows 10/11. In PowerShell einfügen:
#
#   irm https://raw.githubusercontent.com/ErroHD/nls-local/main/install/get.ps1 | iex
#
# Was passiert (alles mit Ausgabe, nichts heimlich):
#   1. Git installieren (winget), falls es fehlt
#   2. NLS Local nach %USERPROFILE%\NLS-Programm holen (beim zweiten Mal: aktualisieren)
#   3. install\windows.ps1 -Install: Node.js, Python 3.11, ffmpeg (winget), Python-Umgebung, Node-Pakete samt Chrome,
#      Materialpaket (ca. 7 GB) mit Prüfsummen, Prüfung
#   4. NLS Local starten, Browser auf http://127.0.0.1:5190 öffnen, Desktop-Verknüpfung "NLS Studio"
# Deine Videos und Einstellungen liegen in %USERPROFILE%\NLS und bleiben bei Updates erhalten.
# Es wird keine Anmeldung gebraucht und nichts gespeichert außer den Programmen und dem Material.
# Continue: git and winget write progress to stderr, which PowerShell 5.1 would otherwise treat as an error
$ErrorActionPreference = 'Continue'
$Repo = 'ErroHD/nls-local'
$Dir = if ($env:NLS_PROGRAMM) { $env:NLS_PROGRAMM } else { Join-Path $env:USERPROFILE 'NLS-Programm' }

function Say($t) { Write-Host $t -ForegroundColor Cyan }
function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
function Have($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }

Write-Host "`nNLS Local wird installiert (Dauer beim ersten Mal ca. 30-60 Minuten, vor allem der Material-Download)." -ForegroundColor White
Write-Host "Programm: $Dir   Daten: $(Join-Path $env:USERPROFILE 'NLS')`n"

if (-not (Have 'git')) {
  if (-not (Have 'winget')) { throw 'winget fehlt: im Microsoft Store "App-Installer" installieren, dann diesen Befehl nochmal.' }
  Say 'Installiere Git (winget) ...'
  winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements | Out-Host
  Refresh-Path
}

if (Test-Path (Join-Path $Dir '.git')) {
  Say 'Aktualisiere NLS Local ...'
  git -C $Dir pull --ff-only
  if ($LASTEXITCODE -ne 0) {
    # eigene Variationen (eigene Commits): zusammenführen statt nur vorspulen, die Variationen bleiben
    Push-Location $Dir
    node install\update.mjs
    $u = $LASTEXITCODE
    Pop-Location
    if ($u -eq 2) { Write-Host '  HINWEIS: Update und eigene Variationen überschneiden sich. Claude löst das (Skill nls-update); bis dahin bleibt der alte Stand.' -ForegroundColor Yellow }
    elseif ($u -ne 0) { Write-Host '  HINWEIS: Aktualisieren ging nicht. Es geht mit dem vorhandenen Stand weiter.' -ForegroundColor Yellow }
  }
} elseif (Have 'git') {
  Say 'Lade NLS Local ...'
  git clone "https://github.com/$Repo.git" $Dir
  if ($LASTEXITCODE -ne 0) { throw "git clone ist fehlgeschlagen (Internet?)." }
} else {
  # no git (winget failed): plain ZIP of the main branch; updates then by running this command again
  Say 'Lade NLS Local (ZIP) ...'
  $zip = Join-Path $env:TEMP 'nls-local.zip'
  Invoke-WebRequest "https://github.com/$Repo/archive/refs/heads/main.zip" -OutFile $zip -UseBasicParsing
  $tmp = Join-Path $env:TEMP 'nls-local-unzip'
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $zip $tmp
  New-Item -ItemType Directory -Force $Dir | Out-Null
  Copy-Item (Join-Path (Get-ChildItem $tmp | Select-Object -First 1).FullName '*') $Dir -Recurse -Force
}
if (-not (Test-Path (Join-Path $Dir 'install\windows.ps1'))) { throw "Download unvollständig: $Dir\install\windows.ps1 fehlt." }

Say 'Richte alles ein ...'
for ($round = 1; $round -le 2; $round++) {
  # own process with -ExecutionPolicy Bypass: the default policy blocks .ps1 files, `irm | iex` is not affected
  powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Dir 'install\windows.ps1') -Install
  $code = $LASTEXITCODE
  if ($code -ne 5) { break }
  Refresh-Path # freshly installed tools: same window, new PATH, one more round
}
if ($code -ne 0) {
  Write-Host "`nDie Einrichtung ist noch nicht fertig (Code $code). Die Meldungen oben sagen, was fehlt." -ForegroundColor Yellow
  Write-Host 'Danach einfach denselben Befehl nochmal einfügen: er macht dort weiter, wo er aufgehört hat.'
  return
}
Set-Location $Dir
node install\nls.mjs start --open
Write-Host "`nFertig. NLS Local läuft (die Adresse steht oben).   Nächstes Mal: Doppelklick auf 'NLS Studio' auf dem Desktop." -ForegroundColor Green
