#!/usr/bin/env bash
# NLS Local - Einrichtung für Linux (Ubuntu 22.04/24.04, Debian 12) und die Claude-Cloud (Claude Code im Web/Handy).
#
#   bash install/linux.sh                 alles prüfen und einrichten (fragt nichts, installiert nur mit --install)
#   bash install/linux.sh --install       fehlende Programme installieren (apt; Claude fragt dich vorher)
#   bash install/linux.sh --system        nur Systempakete (für das Cloud-Setup-Skript), dann Ende
#   bash install/linux.sh --check         nur prüfen, nichts ändern
#   bash install/linux.sh --assets-from DIR   Materialpaket aus einem Ordner statt aus GitHub
#
# Idempotent: ein zweiter Lauf überspringt alles, was schon da ist. Nach einem Abbruch einfach neu starten.
# Speichert keine Zugangsdaten und braucht keine Anmeldung (Programm und Material kommen aus dem öffentlichen Repo).
set -uo pipefail
# Nur als Datei starten: aus einer Pipe ("curl … | bash") würden Programme, die das Skript startet, den Rest des Skripts
# von der Standardeingabe lesen (Cloud-Test 28.11.). Der Ein-Zeiler dafür ist install/get.sh.
if [ ! -f "${BASH_SOURCE[0]:-}" ]; then
  echo "Bitte so starten: bash install/linux.sh (oder der Ein-Zeiler mit install/get.sh)" >&2
  exit 2
fi
# kein Terminal (Agent, Hintergrund): Kindprozesse lesen nichts Unerwartetes von der Standardeingabe
[ -t 0 ] || exec </dev/null

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=lib/ffcheck.sh
. "$REPO/install/lib/ffcheck.sh"
MODE=full
INSTALL=0
ASSETS_FROM=""
# Cloud: erst nur das Material für das erste Video (Slideshow, ca. 215 MB), der Rest im Hintergrund.
# NLS_ERSTES_FORMAT=alles lädt wie am PC alles vorher; ein anderes Format (z. B. storytelling) geht auch.
FIRST_FORMAT=""
LAZY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --install) INSTALL=1 ;;
    --system) MODE=system; INSTALL=1 ;;
    --check) MODE=check ;;
    --assets-from) ASSETS_FROM="$2"; shift ;;
    --erstes-format) FIRST_FORMAT="$2"; shift ;;
    *) echo "Unbekannte Option: $1"; exit 2 ;;
  esac
  shift
done

c_ok() { printf '  \033[32mOK\033[0m     %s\n' "$*"; }
c_miss() { printf '  \033[33mFEHLT\033[0m  %s\n' "$*"; }
c_info() { printf '  %s\n' "$*"; }
# Zeit seit dem Einfügen (get.sh setzt NLS_T0), damit das Log zeigt, wie lange jeder Schritt bis zum ersten Video braucht
NLS_T0="${NLS_T0:-$(date +%s)}"
elapsed() { local s=$(( $(date +%s) - NLS_T0 )); printf '%d:%02d' $((s / 60)) $((s % 60)); }
step() { printf '\n\033[36m== %s\033[0m  [%s]\n' "$*" "$(elapsed)"; }
die() { printf '\n\033[31mFEHLER:\033[0m %s\n' "$*"; exit "${2:-1}"; }
have() { command -v "$1" >/dev/null 2>&1; }

CLOUD=0
if [ -n "${CLAUDE_CODE_REMOTE:-}" ] || [ -f /.nls-cloud ]; then CLOUD=1; fi
# Cloud: das erste Video so früh wie möglich (Standard Slideshow); am PC wie bisher alles vorher
if [ -z "$FIRST_FORMAT" ]; then
  case "${NLS_ERSTES_FORMAT:-}" in
    alles) ;;
    "") [ $CLOUD -eq 1 ] && FIRST_FORMAT=slideshow ;;
    *) FIRST_FORMAT="$NLS_ERSTES_FORMAT" ;;
  esac
fi
SUDO=""
if [ "$(id -u)" -ne 0 ]; then
  if have sudo; then SUDO="sudo"; else SUDO="__none__"; fi
fi
export NLS_HOME="${NLS_HOME:-$HOME/NLS}"
VENV="$NLS_HOME/venv"
MISSING=()

apt_install() {
  [ "$SUDO" = "__none__" ] && die "Für apt werden Admin-Rechte gebraucht (sudo fehlt). Bitte als root ausführen."
  $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "$@"
}

# ---------------------------------------------------------------- system packages
SYS_PKGS="git curl ca-certificates xz-utils unzip python3 python3-venv python3-pip fontconfig fonts-dejavu-core \
libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 \
libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libxshmfence1 libgtk-3-0"

system_packages() {
  step "Systempakete (apt)"
  local need=""
  for p in $SYS_PKGS; do dpkg -s "$p" >/dev/null 2>&1 || need="$need $p"; done
  # libasound2 was renamed on Ubuntu 24.04
  if ! dpkg -s libasound2t64 >/dev/null 2>&1 && ! dpkg -s libasound2 >/dev/null 2>&1; then
    if apt-cache show libasound2t64 >/dev/null 2>&1; then need="$need libasound2t64"; else need="$need libasound2"; fi
  fi
  if [ -z "$need" ]; then c_ok "alle Systempakete da"; return 0; fi
  if [ "$INSTALL" -ne 1 ]; then c_miss "Systempakete:$need"; MISSING+=("apt:$need"); return 0; fi
  c_info "installiere:$need"
  $SUDO apt-get update -qq || true
  apt_install $need || die "apt-get install ist fehlgeschlagen (siehe oben)."
  c_ok "Systempakete installiert"
}

node_ok() { have node && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] 2>/dev/null; }
install_node() {
  # official tarball from nodejs.org, checked against SHASUMS256.txt
  local arch; case "$(uname -m)" in x86_64) arch=x64 ;; aarch64|arm64) arch=arm64 ;; *) die "Unbekannte CPU: $(uname -m)" ;; esac
  local base="https://nodejs.org/dist/latest-v22.x" tmp; tmp="$(mktemp -d)"
  curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt" || die "nodejs.org nicht erreichbar."
  local file; file="$(grep -o "node-v22[^ ]*-linux-$arch.tar.xz" "$tmp/SHASUMS256.txt" | head -1)"
  curl -fsSL "$base/$file" -o "$tmp/$file" || die "Node-Download fehlgeschlagen."
  (cd "$tmp" && grep " $file\$" SHASUMS256.txt | sha256sum -c -) || die "Node-Prüfsumme falsch."
  $SUDO tar -xJf "$tmp/$file" -C /usr/local --strip-components=1
  rm -rf "$tmp"
}

tools() {
  step "Programme"
  if node_ok; then c_ok "Node.js $(node -v)"; elif [ "$INSTALL" -eq 1 ]; then install_node; node_ok && c_ok "Node.js $(node -v) installiert" || die "Node.js 22 ließ sich nicht installieren."; else c_miss "Node.js 22 oder neuer"; MISSING+=("node"); fi
  if have git; then c_ok "git"; else c_miss "git"; MISSING+=("git"); fi
  local py; py="$(pick_python)"
  if [ -n "$py" ]; then c_ok "Python: $py ($($py -V 2>&1))"; else c_miss "Python 3.11 oder 3.12"; MISSING+=("python"); fi
}

pick_python() {
  for c in python3.11 python3.12 python3; do
    if have "$c"; then
      local v; v="$($c -c 'import sys;print("%d%02d"%sys.version_info[:2])' 2>/dev/null)"
      if [ -n "$v" ] && [ "$v" -ge 310 ] && [ "$v" -le 312 ]; then echo "$c"; return; fi
    fi
  done
}

# ---------------------------------------------------------------- ffmpeg with the whisper filter
ffmpeg_ok() { have ffmpeg && have ffprobe && ffmpeg_has_filters ffmpeg; }
# one real whisper run (2 s test tone) with the pack's model: catches a binary built for other CPU features
# (SIGILL) before the first Just Cut does. Skipped while the model is not downloaded yet.
whisper_smoke() {
  local m; m="$(node "$REPO/install/lib/paths.mjs" assets 2>/dev/null)/models/ggml-large-v3-turbo-q5_0.bin"
  [ -f "$m" ] || return 0
  local w; w="$(mktemp -d)"
  (cd "$w" && timeout 300 ffmpeg -hide_banner -loglevel error -f lavfi -i "sine=frequency=440:duration=2" \
    -af "whisper=model=$m:language=de:queue=3:format=json:destination=out.jsonl" -f null - >/dev/null 2>"$w/err")
  local rc=$?
  [ $rc -ne 0 ] && c_info "whisper-Test: Code $rc $(tail -2 "$w/err" 2>/dev/null)"
  rm -rf "$w"
  return $rc
}
ffmpeg_step() {
  step "ffmpeg (mit whisper, zscale, libass)"
  if ffmpeg_ok; then c_ok "$(first_line ffmpeg -version | cut -c1-60)"; return 0; fi
  local assets; assets="$(node "$REPO/install/lib/paths.mjs" assets 2>/dev/null)"
  local pre="$assets/bin/linux-$(uname -m | sed 's/x86_64/x64/;s/aarch64/arm64/')"
  if [ -x "$pre/ffmpeg" ]; then
    local dest=/usr/local/bin
    if [ "$SUDO" = "__none__" ]; then dest="$HOME/.local/bin"; mkdir -p "$dest"; fi
    $SUDO ln -sf "$pre/ffmpeg" "$dest/ffmpeg" && $SUDO ln -sf "$pre/ffprobe" "$dest/ffprobe"
    hash -r
    if ffmpeg_ok; then c_ok "ffmpeg aus dem Materialpaket verlinkt ($dest)"; return 0; fi
    c_miss "ffmpeg aus dem Paket läuft hier nicht (anderes Linux?)"
  fi
  # fertige Programme (Docker-Image jrottenberg/ffmpeg 8.0.3, feste SHA-256), ca. 1 Minute statt 15-25 Minuten Bauen
  if [ "$INSTALL" -eq 1 ] && [ "${NLS_PREBUILT_FFMPEG:-1}" = 1 ]; then
    c_info "lade fertiges ffmpeg mit Spracherkennung (ca. 50 MB von Hugging Face, sonst Docker Hub; ohne Kompilieren) ..."
    local bindir=/usr/local/bin
    [ "$SUDO" = "__none__" ] && bindir="$HOME/.local/bin"
    if [ -n "$SUDO" ] && [ "$SUDO" != "__none__" ]; then
      $SUDO env NLS_HOME="$NLS_HOME" bash "$REPO/install/ffmpeg-prebuilt.sh" --dest "$NLS_HOME/ffmpeg" --bin "$bindir"
    else
      bash "$REPO/install/ffmpeg-prebuilt.sh" --dest "$NLS_HOME/ffmpeg" --bin "$bindir"
    fi
    hash -r
    if ffmpeg_ok && whisper_smoke; then c_ok "ffmpeg fertig geladen ($bindir/ffmpeg)"; return 0; fi
    c_miss "fertiges ffmpeg läuft hier nicht, baue es selbst"
    $SUDO rm -f "$bindir/ffmpeg" "$bindir/ffprobe" 2>/dev/null; hash -r
  fi
  if [ "$INSTALL" -eq 1 ] && [ "${NLS_BUILD_FFMPEG:-1}" = 1 ]; then
    c_info "baue ffmpeg mit Spracherkennung aus dem Quellcode (einmalig ca. 15-25 Minuten) ..."
    bash "$REPO/install/build-ffmpeg-linux.sh" --install-to /usr/local > "$NLS_HOME/ffmpeg-build.log" 2>&1 || die "ffmpeg-Bau fehlgeschlagen, Log: $NLS_HOME/ffmpeg-build.log"
    hash -r
    ffmpeg_ok && { c_ok "ffmpeg selbst gebaut"; return 0; }
  fi
  c_miss "ffmpeg 8 mit whisper-Filter. Lösung: bash install/linux.sh --install   (baut es, ca. 15-25 Minuten)"
  MISSING+=("ffmpeg")
}


venv_step() {
  step "Python-Umgebung ($VENV)"
  local req="$REPO/tiktok-videos/erik-editor/requirements.txt"
  local stamp; stamp="$(cat "$req" 2>/dev/null | sha256sum | cut -c1-16)-cv4"
  if [ -x "$VENV/bin/python" ] && [ "$(cat "$VENV/.nls-req" 2>/dev/null)" = "$stamp" ] && "$VENV/bin/python" -c 'import faster_whisper, numpy, cv2; cv2.CascadeClassifier; cv2.FaceDetectorYN' 2>/dev/null; then
    c_ok "faster-whisper, OpenCV, numpy da"; return 0
  fi
  [ "$MODE" = check ] && { c_miss "Python-Pakete"; MISSING+=("venv"); return 0; }
  local py; py="$(pick_python)"; [ -n "$py" ] || die "Python 3.11/3.12 fehlt."
  mkdir -p "$NLS_HOME"
  [ -x "$VENV/bin/python" ] || "$py" -m venv "$VENV" || die "venv ließ sich nicht anlegen (python3-venv installiert?)."
  "$VENV/bin/python" -m pip install -q --upgrade pip || true
  "$VENV/bin/python" -m pip install -q -r "$req" "opencv-python-headless<5" numpy || die "pip install ist fehlgeschlagen (siehe oben)."
  echo "$stamp" > "$VENV/.nls-req"
  c_ok "Python-Pakete installiert"
}

npm_step() {
  step "Node-Pakete"
  for d in nls-studio tiktok-videos/studio; do
    local lock="$REPO/$d/package-lock.json" mark="$REPO/$d/node_modules/.nls-lock"
    local h; h="$(sha256sum "$lock" | cut -c1-16)"
    if [ -f "$mark" ] && [ "$(cat "$mark")" = "$h" ]; then c_ok "$d"; continue; fi
    [ "$MODE" = check ] && { c_miss "$d (npm ci)"; MISSING+=("npm:$d"); continue; }
    (cd "$REPO/$d" && npm ci --no-audit --no-fund --loglevel=error) || die "npm ci in $d fehlgeschlagen."
    echo "$h" > "$mark"
    c_ok "$d installiert"
  done
  if [ "$MODE" != check ]; then
    if (cd "$REPO/nls-studio" && npx --offline -y hyperframes@0.8.225 --version >/dev/null 2>&1); then c_ok "HyperFrames im Cache"
    elif [ -n "$FIRST_FORMAT" ] && [ "$FIRST_FORMAT" != justcut ]; then
      # nur Just Cut braucht es: im Hintergrund holen, das erste Video wartet nicht darauf
      mkdir -p "$NLS_HOME/logs"
      (cd "$REPO/nls-studio" && nohup npx -y hyperframes@0.8.225 --version > "$NLS_HOME/logs/hyperframes.log" 2>&1 &)
      c_info "HyperFrames (Grafik-Szenen für Just Cut) lädt im Hintergrund"
    else (cd "$REPO/nls-studio" && npx -y hyperframes@0.8.225 --version >/dev/null 2>&1) && c_ok "HyperFrames geladen" || { c_miss "HyperFrames (Grafik-Szenen); später nochmal"; }
    fi
  fi
}

assets_step() {
  step "Materialpaket"
  if [ "$MODE" = check ]; then node "$REPO/install/assets.mjs" --status ${ASSETS_FROM:+--from "$ASSETS_FROM"} || MISSING+=("assets"); return 0; fi
  if [ -n "$ASSETS_FROM" ]; then node "$REPO/install/assets.mjs" --from "$ASSETS_FROM" || die "Materialpaket unvollständig."
  elif [ -n "$FIRST_FORMAT" ]; then
    # schnell zum ersten Video: nur was dieses Format braucht, der Rest lädt nach der Prüfung im Hintergrund
    c_info "zuerst nur das Material für: $FIRST_FORMAT (der Rest folgt im Hintergrund)"
    node "$REPO/install/assets.mjs" --format "$FIRST_FORMAT" || die "Material für $FIRST_FORMAT unvollständig (Befehl einfach nochmal starten, er setzt fort)."
    LAZY=1
  else node "$REPO/install/assets.mjs" || die "Materialpaket unvollständig (Befehl einfach nochmal starten, er setzt fort)."
  fi
}

# ---------------------------------------------------------------- run
printf '\033[1mNLS Local - Einrichtung (Linux%s)\033[0m\n' "$([ $CLOUD -eq 1 ] && echo ', Claude-Cloud')"
c_info "Programmordner: $REPO"
c_info "NLS-Ordner:     $NLS_HOME"
[ $CLOUD -eq 1 ] && [ "$(id -u)" -eq 0 ] && touch /.nls-cloud 2>/dev/null

if [ "$MODE" = system ]; then system_packages; exit 0; fi
system_packages
tools
if [ ${#MISSING[@]} -gt 0 ] && [ "$MODE" != check ]; then
  printf '\nEs fehlen Programme: %s\n' "${MISSING[*]}"
  printf 'Mit Erlaubnis installieren:  bash install/linux.sh --install\n'
  exit 3
fi
venv_step
npm_step
assets_step
ffmpeg_step

step "Prüfung (npm run local:check)"
export NLS_PYTHON="${NLS_PYTHON:-$VENV/bin/python}"
check_out="$(cd "$REPO/nls-studio" && npm run --silent local:check 2>&1)"
rc=$?
printf '%s\n' "$check_out"
if [ $rc -ne 0 ] && [ $LAZY -eq 1 ]; then
  # nur Material, das gerade im Hintergrund nachkommt (Clip-Pool, whisper.cpp-Modelle)? Dann ist das kein Fehler.
  other="$(grep '^FEHLT' <<<"$check_out" | grep -v 'Clip-Pool\|Sprach-Modelle (whisper.cpp)')"
  if [ -z "$other" ]; then rc=0; c_info "Der Rest des Materials (Clips, Sprach-Modelle) lädt im Hintergrund weiter."; fi
fi
if [ $rc -eq 0 ] && [ $LAZY -eq 1 ] && [ "$MODE" != check ]; then
  node "$REPO/install/assets.mjs" --hintergrund
fi
if [ $rc -eq 0 ] && [ ${#MISSING[@]} -eq 0 ]; then
  if [ "$MODE" != check ]; then
    # "NLS Studio" starter: desktop entry + app menu (Linux desktops); in the cloud there is no desktop
    starter="$REPO/nls-studio.sh"
    printf '#!/bin/sh\ncd "%s" && exec node install/nls.mjs start --open\n' "$REPO" > "$starter" && chmod +x "$starter"
    if [ $CLOUD -eq 0 ] && [ -n "${XDG_CURRENT_DESKTOP:-}${DISPLAY:-}" ]; then
      entry="[Desktop Entry]\nType=Application\nName=NLS Studio\nExec=$starter\nTerminal=true\n"
      mkdir -p "$HOME/.local/share/applications"
      printf "$entry" > "$HOME/.local/share/applications/nls-studio.desktop"
      desk="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"
      [ -d "$desk" ] && printf "$entry" > "$desk/nls-studio.desktop" && chmod +x "$desk/nls-studio.desktop"
      c_ok "Starter \"NLS Studio\" angelegt"
    fi
  fi
  printf '\n\033[32mFertig.\033[0m Starten: node install/nls.mjs start --open   (die Adresse zeigt der Start an, normalerweise http://127.0.0.1:5190)\n'
  exit 0
fi
[ ${#MISSING[@]} -gt 0 ] && printf '\nNoch offen: %s\n' "${MISSING[*]}"
exit 1
