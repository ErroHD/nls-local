#!/bin/bash
# NLS Local - Einrichtung für macOS 13+ (Apple Silicon oder Intel), mit Homebrew.
#
#   bash install/macos.sh                 prüfen + einrichten (installiert keine Programme)
#   bash install/macos.sh --install       fehlende Programme mit Homebrew installieren (Claude fragt dich vorher)
#   bash install/macos.sh --check         nur prüfen, nichts ändern
#   bash install/macos.sh --assets-from DIR
#
# Idempotent und fortsetzbar. Speichert keine Zugangsdaten. Keine Anmeldung nötig (öffentliches Repo).
# Läuft mit dem bash 3.2 von macOS (keine assoziativen Arrays).
set -u
# Nur als Datei starten: aus einer Pipe ("curl … | bash") würden Programme, die das Skript startet, den Rest des Skripts
# von der Standardeingabe lesen (Cloud-Test 28.11.). Der Ein-Zeiler dafür ist install/get.sh.
if [ ! -f "${BASH_SOURCE[0]:-}" ]; then
  echo "Bitte so starten: bash install/macos.sh (oder der Ein-Zeiler mit install/get.sh)" >&2
  exit 2
fi
# kein Terminal (Agent, Hintergrund): Kindprozesse lesen nichts Unerwartetes von der Standardeingabe
[ -t 0 ] || exec </dev/null

REPO="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=lib/ffcheck.sh
. "$REPO/install/lib/ffcheck.sh"
INSTALL=0
CHECK=0
ASSETS_FROM=""
while [ $# -gt 0 ]; do
  case "$1" in
    --install) INSTALL=1 ;;
    --check) CHECK=1 ;;
    --assets-from) ASSETS_FROM="$2"; shift ;;
    *) echo "Unbekannte Option: $1"; exit 2 ;;
  esac
  shift
done

ok() { printf '  \033[32mOK\033[0m     %s\n' "$*"; }
miss() { local k="$1"; shift; printf '  \033[33mFEHLT\033[0m  %s\n' "$*"; MISSING="$MISSING $k"; }
info() { printf '  %s\n' "$*"; }
step() { printf '\n\033[36m== %s\033[0m\n' "$*"; }
die() { printf '\n\033[31mFEHLER:\033[0m %s\n' "$*"; exit "${2:-1}"; }
have() { command -v "$1" >/dev/null 2>&1; }
MISSING=""
export NLS_HOME="${NLS_HOME:-$HOME/NLS}"
VENV="$NLS_HOME/venv"

printf '\033[1mNLS Local - Einrichtung (macOS)\033[0m\n'
info "Programmordner: $REPO"
info "NLS-Ordner:     $NLS_HOME"

# ------------------------------------------------------------------ Rechner
step "Rechner"
ram=$(( $(sysctl -n hw.memsize) / 1073741824 ))
if [ "$ram" -ge 16 ]; then ok "$ram GB Arbeitsspeicher"; else info "HINWEIS $ram GB Arbeitsspeicher (16 GB empfohlen)"; fi
mkdir -p "$NLS_HOME" 2>/dev/null
free=$(df -g "$NLS_HOME" | awk 'NR==2{print $4}')
if [ "$free" -ge 35 ]; then ok "$free GB frei"; else miss platz "nur $free GB frei (mind. 35 GB)"; fi

# ------------------------------------------------------------------ Homebrew + Programme
step "Programme"
if ! xcode-select -p >/dev/null 2>&1; then
  miss xcode "Xcode-Befehlszeilenwerkzeuge.  Installieren: xcode-select --install  (Fenster bestätigen, dann neu starten)"
  [ $CHECK -eq 1 ] || exit 3
fi
for p in /opt/homebrew/bin/brew /usr/local/bin/brew; do [ -x "$p" ] && eval "$("$p" shellenv)"; done
if ! have brew; then
  miss brew 'Homebrew.  Installieren (offizielles Skript von brew.sh):  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"'
  [ $CHECK -eq 1 ] || exit 3
fi

node_ok() { have node && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] 2>/dev/null; }
py311() { for c in python3.11 "$(brew --prefix 2>/dev/null)/opt/python@3.11/bin/python3.11"; do have "$c" && { echo "$c"; return; }; done; }
ffmpeg_ok() { have ffmpeg && have ffprobe && ffmpeg_has_filters ffmpeg; }

NEED=""
have git && ok git || NEED="$NEED git"
node_ok && ok "Node.js $(node -v)" || NEED="$NEED node@22"
[ -n "$(py311)" ] && ok "Python 3.11" || NEED="$NEED python@3.11"
if ffmpeg_ok; then ok "ffmpeg mit whisper"; else NEED="$NEED ffmpeg-whisper"; fi

if [ -n "$NEED" ]; then
  for n in $NEED; do miss "$n" "$n"; done
  if [ $CHECK -eq 1 ]; then :
  elif [ $INSTALL -ne 1 ]; then
    printf '\nEs fehlen Programme. Mit Erlaubnis installieren:  bash install/macos.sh --install\n'
    printf '(ffmpeg mit Spracherkennung wird aus dem Quellcode gebaut: einmalig ca. 10-20 Minuten)\n'
    exit 3
  else
    for n in $NEED; do
      case "$n" in
        node@22) brew install node@22 && brew link --overwrite --force node@22 ;;
        ffmpeg-whisper)
          # Homebrew's own ffmpeg has no whisper/zscale/libass; the homebrew-ffmpeg tap builds them in
          if brew list --formula ffmpeg >/dev/null 2>&1; then brew unlink ffmpeg || true; fi
          brew tap homebrew-ffmpeg/ffmpeg && brew install homebrew-ffmpeg/ffmpeg/ffmpeg --with-whisper.cpp --with-zimg ;;
        *) brew install "$n" ;;
      esac || die "brew konnte $n nicht installieren (siehe oben)."
    done
    hash -r
    MISSING=""
    have git || miss git git; node_ok || miss node node; [ -n "$(py311)" ] || miss python python; ffmpeg_ok || miss ffmpeg "ffmpeg mit whisper"
    [ -z "$MISSING" ] || die "Nach der Installation fehlt noch:$MISSING. Terminal neu öffnen und nochmal starten." 5
    ok "Programme installiert"
  fi
fi

if [ $CHECK -eq 0 ] && [ -n "$MISSING" ]; then printf '\nNoch offen:%s\n' "$MISSING"; exit 4; fi

# ------------------------------------------------------------------ Python
step "Python-Umgebung ($VENV)"
REQ="$REPO/tiktok-videos/erik-editor/requirements.txt"
STAMP="$(shasum -a 256 "$REQ" | cut -c1-16)-cv4"
if [ -x "$VENV/bin/python" ] && [ "$(cat "$VENV/.nls-req" 2>/dev/null)" = "$STAMP" ] && "$VENV/bin/python" -c 'import faster_whisper, numpy, cv2; cv2.CascadeClassifier; cv2.FaceDetectorYN' 2>/dev/null; then
  ok "faster-whisper, OpenCV, numpy da"
elif [ $CHECK -eq 1 ]; then miss venv "Python-Pakete"
else
  [ -x "$VENV/bin/python" ] || "$(py311)" -m venv "$VENV" || die "venv ließ sich nicht anlegen."
  "$VENV/bin/python" -m pip install -q --upgrade pip
  "$VENV/bin/python" -m pip install -q -r "$REQ" "opencv-python-headless<5" numpy || die "pip install ist fehlgeschlagen."
  echo "$STAMP" > "$VENV/.nls-req"
  ok "Python-Pakete installiert"
fi

# ------------------------------------------------------------------ Node-Pakete
step "Node-Pakete"
for d in nls-studio tiktok-videos/studio; do
  h="$(shasum -a 256 "$REPO/$d/package-lock.json" | cut -c1-16)"
  mark="$REPO/$d/node_modules/.nls-lock"
  if [ -f "$mark" ] && [ "$(cat "$mark")" = "$h" ]; then ok "$d"; continue; fi
  if [ $CHECK -eq 1 ]; then miss "npm:$d" "$d (npm ci)"; continue; fi
  (cd "$REPO/$d" && npm ci --no-audit --no-fund --loglevel=error) || die "npm ci in $d fehlgeschlagen."
  echo "$h" > "$mark"
  ok "$d installiert"
done
if [ $CHECK -eq 0 ]; then
  if (cd "$REPO/nls-studio" && npx --offline -y hyperframes@0.8.225 --version >/dev/null 2>&1); then ok "HyperFrames im Cache"
  elif (cd "$REPO/nls-studio" && npx -y hyperframes@0.8.225 --version >/dev/null 2>&1); then ok "HyperFrames geladen"
  else info "HINWEIS HyperFrames ließ sich nicht laden; später nochmal"; fi
fi

# ------------------------------------------------------------------ Material
step "Materialpaket"
if [ $CHECK -eq 1 ]; then node "$REPO/install/assets.mjs" --status ${ASSETS_FROM:+--from "$ASSETS_FROM"} || miss assets "Materialpaket"
elif [ -n "$ASSETS_FROM" ]; then node "$REPO/install/assets.mjs" --from "$ASSETS_FROM" || die "Materialpaket unvollständig."
else node "$REPO/install/assets.mjs" || die "Materialpaket unvollständig (Befehl nochmal starten, er setzt fort)."; fi

# ------------------------------------------------------------------ Prüfung
step "Prüfung (npm run local:check)"
export NLS_PYTHON="${NLS_PYTHON:-$VENV/bin/python}"
(cd "$REPO/nls-studio" && npm run --silent local:check)
rc=$?
if [ $rc -eq 0 ] && [ -z "$MISSING" ]; then
  if [ $CHECK -eq 0 ]; then
    starter="$HOME/Desktop/NLS Studio.command"
    printf '#!/bin/bash\ncd "%s" && node install/nls.mjs start --open\n' "$REPO" > "$starter" && chmod +x "$starter" && ok "Desktop: \"NLS Studio\" (Doppelklick startet NLS Local)"
  fi
  printf '\n\033[32mFertig.\033[0m Starten: Doppelklick auf "NLS Studio" (Schreibtisch) oder: node install/nls.mjs start --open   (die Adresse zeigt der Start an, normalerweise http://127.0.0.1:5190)\n'
  exit 0
fi
[ -n "$MISSING" ] && printf '\nNoch offen:%s\n' "$MISSING"
exit 1
