#!/usr/bin/env bash
# NLS Local - Ein-Zeilen-Installation für macOS, Linux und die Claude-Cloud (claude.ai/code, auch ohne Repo):
#
#   curl -fsSL https://raw.githubusercontent.com/ErroHD/nls-local/main/install/get.sh | bash
#
# Was passiert (alles mit Ausgabe):
#   1. macOS: Homebrew installieren, falls es fehlt (offizielles Skript von brew.sh; fragt dein Mac-Passwort)
#   2. NLS Local nach ~/NLS-Programm holen: git, sonst Archiv, sonst Datei für Datei über raw.githubusercontent.com
#      (der letzte Weg klappt auch in Claude-Cloud-Sitzungen ohne Repo, wo GitHub-Downloads sonst gesperrt sind)
#   3. install/macos.sh bzw. install/linux.sh --install: Node.js, Python, ffmpeg mit Spracherkennung, Python-Umgebung,
#      Node-Pakete samt Chrome, Materialpaket (ca. 7 GB) mit Prüfsummen, Prüfung
#   4. NLS Local starten, Browser auf http://127.0.0.1:5190, Starter "NLS Studio" auf dem Schreibtisch
# Deine Videos und Einstellungen liegen in ~/NLS und bleiben bei Updates erhalten. Keine Anmeldung nötig.
#
# Variablen: NLS_PROGRAMM (Programmordner), NLS_GET_ONLY=1 (nur Programm holen, nichts installieren),
#            NLS_GET_RAW=1 (gleich Datei für Datei laden, ohne git/Archiv zu versuchen)
#            NLS_RAW=<url> (andere Quelle für Datei für Datei, nur zum Testen)
set -u
REPO=ErroHD/nls-local
BRANCH=main
RAW="${NLS_RAW:-https://raw.githubusercontent.com/$REPO/$BRANCH}"
DIR="${NLS_PROGRAMM:-$HOME/NLS-Programm}"
export GIT_TERMINAL_PROMPT=0
# piped from curl, stdin is the script itself: read answers (sudo/Homebrew) from the terminal instead. Only when a
# terminal can really be opened: in an agent's shell (Claude cloud) /dev/tty exists but cannot be opened, and a failed
# "exec <" would end the script.
if [ ! -t 0 ] && (exec </dev/tty) 2>/dev/null; then exec </dev/tty; fi

export NLS_T0="${NLS_T0:-$(date +%s)}"
say() { local s=$(( $(date +%s) - NLS_T0 )); printf '\033[36m%s\033[0m  [%d:%02d]\n' "$*" $((s / 60)) $((s % 60)); }
have() { command -v "$1" >/dev/null 2>&1; }
die() { printf '\n\033[31mFEHLER:\033[0m %s\n' "$*"; exit 1; }
sha256() { if have sha256sum; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

CLOUD=0
if [ -n "${CLAUDE_CODE_REMOTE:-}" ] || [ -f /.nls-cloud ]; then CLOUD=1; fi

printf '\n\033[1mNLS Local wird installiert\033[0m (beim ersten Mal ca. 30-60 Minuten, vor allem der Material-Download)\n'
printf 'Programm: %s   Daten: %s\n\n' "$DIR" "${NLS_HOME:-$HOME/NLS}"

OS="$(uname -s)"
if [ "$OS" = Darwin ]; then
  for p in /opt/homebrew/bin/brew /usr/local/bin/brew; do [ -x "$p" ] && eval "$("$p" shellenv)"; done
  if ! have brew; then
    say "Installiere Homebrew (offizielles Skript von brew.sh, fragt dein Mac-Passwort) ..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" || die "Homebrew-Installation fehlgeschlagen."
    for p in /opt/homebrew/bin/brew /usr/local/bin/brew; do [ -x "$p" ] && eval "$("$p" shellenv)"; done
    # keep brew on the PATH for new terminals
    grep -q 'brew shellenv' "$HOME/.zprofile" 2>/dev/null || echo "eval \"\$($(command -v brew) shellenv)\"" >> "$HOME/.zprofile"
  fi
  have git || brew install git
  INSTALLER=install/macos.sh
else
  if ! have git || ! have curl; then
    SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo
    say "Installiere git (apt) ..."
    $SUDO apt-get update -qq && $SUDO apt-get install -y git curl ca-certificates || die "apt-get fehlgeschlagen."
  fi
  INSTALLER=install/linux.sh
fi

# Datei für Datei: install/files.txt (Größe, SHA-256, URL-Pfad, Pfad je Zeile, beim Export erzeugt) über
# raw.githubusercontent.com. Bereits passende Dateien werden übersprungen, also auch zum Aktualisieren geeignet.
fetch_raw() {
  local list="$DIR/.nls-files.txt"
  mkdir -p "$DIR" || die "kann $DIR nicht anlegen"
  curl -fsSL --retry 3 "$RAW/install/files.txt" -o "$list" || die "Dateiliste nicht erreichbar ($RAW/install/files.txt). Internet prüfen."
  local total; total="$(grep -c . "$list")"
  say "Lade NLS Local Datei für Datei ($total Dateien) ..."
  local todo="$DIR/.nls-todo.txt"; : > "$todo"
  while IFS=$'\t' read -r size sum enc rel; do
    [ -n "$rel" ] || continue
    local f="$DIR/$rel"
    if [ -f "$f" ] && [ "$(wc -c < "$f" | tr -d ' ')" = "$size" ] && [ "$(sha256 "$f")" = "$sum" ]; then continue; fi
    mkdir -p "$(dirname "$f")"
    printf '%s\t%s\n' "$enc" "$f" >> "$todo"
  done < "$list"
  local n; n="$(grep -c . "$todo")"
  if [ "$n" -gt 0 ]; then
    # 8 parallel downloads; each line: URL path <TAB> file (NUL-separated, so spaces in names are safe)
    tr '\t\n' '\000\000' < "$todo" | xargs -0 -n 2 -P 8 sh -c 'curl -gfsSL --retry 4 --retry-delay 2 "$0/$1" -o "$2" || echo "FEHLT: $2"' "$RAW" > "$DIR/.nls-fetch.log" 2>&1 \
      || true
  fi
  local bad=0
  while IFS=$'\t' read -r size sum enc rel; do
    [ -n "$rel" ] || continue
    local f="$DIR/$rel"
    if [ ! -f "$f" ] || [ "$(sha256 "$f")" != "$sum" ]; then bad=$((bad + 1)); [ $bad -le 5 ] && printf '  fehlt/beschädigt: %s\n' "$rel"; fi
  done < "$list"
  [ $bad -eq 0 ] || die "$bad Datei(en) fehlen noch. Denselben Befehl nochmal starten (er lädt nur, was fehlt)."
  chmod +x "$DIR"/install/*.sh 2>/dev/null
  rm -f "$todo" "$DIR/.nls-fetch.log"
  say "Alle $total Dateien geladen und geprüft."
}

if [ -d "$DIR/.git" ]; then
  say "Aktualisiere NLS Local ..."
  git -C "$DIR" pull --ff-only || printf '  HINWEIS: Aktualisieren ging nicht (eigene Änderungen?), es geht mit dem vorhandenen Stand weiter.\n'
elif [ -f "$DIR/.nls-files.txt" ] || [ "${NLS_GET_RAW:-0}" = 1 ]; then
  fetch_raw
else
  got=0
  if have git; then
    say "Lade NLS Local (git) ..."
    if git clone -q --depth 1 "https://github.com/$REPO.git" "$DIR" 2>"/tmp/nls-clone.$$"; then got=1
    else printf '  git ging nicht: %s\n' "$(tail -1 "/tmp/nls-clone.$$")"; rm -rf "$DIR"; fi
    rm -f "/tmp/nls-clone.$$"
  fi
  if [ $got -eq 0 ]; then
    say "Lade NLS Local (Archiv) ..."
    mkdir -p "$DIR"
    if curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/$BRANCH" | tar -xz -C "$DIR" --strip-components=1 2>/dev/null \
      && [ -f "$DIR/$INSTALLER" ]; then got=1
    else printf '  Archiv ging nicht (in Claude-Cloud-Sitzungen ohne Repo gesperrt), nehme den Weg über raw.githubusercontent.com\n'
      rm -rf "$DIR"
    fi
  fi
  [ $got -eq 1 ] || fetch_raw
fi
[ -f "$DIR/$INSTALLER" ] || die "Download unvollständig: $DIR/$INSTALLER fehlt."
[ "${NLS_GET_ONLY:-0}" = 1 ] && { say "Programm liegt in $DIR (NLS_GET_ONLY: nichts installiert)."; exit 0; }

say "Richte alles ein ..."
bash "$DIR/$INSTALLER" --install
code=$?
if [ $code -ne 0 ]; then
  printf '\nDie Einrichtung ist noch nicht fertig (Code %s). Die Meldungen oben sagen, was fehlt.\n' "$code"
  printf 'Danach einfach denselben Befehl nochmal einfügen: er macht dort weiter, wo er aufgehört hat.\n'
  exit $code
fi
cd "$DIR" || exit 1
if [ $CLOUD -eq 1 ]; then
  node install/nls.mjs start
  printf '\n\033[32mFertig.\033[0m NLS Local läuft in der Cloud. Claude bedient es mit "node install/nls.mjs" (neu, warten, liefern).\n'
else
  node install/nls.mjs start --open
  printf '\n\033[32mFertig.\033[0m NLS Local läuft (Adresse steht oben). Nächstes Mal: "NLS Studio" auf dem Schreibtisch.\n'
fi
