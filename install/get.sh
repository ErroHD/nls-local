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
#            NLS_RAW=<url> (andere Quelle für Datei für Datei und für dieses Skript, nur zum Testen)
#
# Warum der Aufbau so ist: Bei "curl … | bash" liest bash das Skript Stück für Stück aus der Pipe. Liest ein Programm,
# das das Skript startet, ebenfalls von der Standardeingabe, verschluckt es den Rest des Skripts ("syntax error" in einer
# späteren Zeile, Cloud-Test 28.11.). Darum: (1) aus der Pipe gestartet, lädt sich das Skript als Datei und startet sich
# daraus neu; (2) alles steht in main(), das erst in der letzten Zeile aufgerufen wird, also erst, wenn bash das ganze
# Skript gelesen hat; (3) Kindprozesse bekommen </dev/null (oder das Terminal), nie die Pipe.

if [ -z "${NLS_GET_FILE:-}" ] && [ ! -f "${BASH_SOURCE[0]:-}" ]; then
  _nls_tmp="$(mktemp "${TMPDIR:-/tmp}/nls-get.XXXXXX" 2>/dev/null)" \
    && curl -fsSL --retry 3 "${NLS_RAW:-https://raw.githubusercontent.com/ErroHD/nls-local/main}/install/get.sh" -o "$_nls_tmp" </dev/null \
    && NLS_GET_FILE="$_nls_tmp" exec bash "$_nls_tmp" "$@" </dev/null
  # Download ging nicht: weiter aus der Pipe; main() unten schützt trotzdem
fi

set -u
REPO=ErroHD/nls-local
BRANCH=main
RAW="${NLS_RAW:-https://raw.githubusercontent.com/$REPO/$BRANCH}"
DIR="${NLS_PROGRAMM:-$HOME/NLS-Programm}"
export GIT_TERMINAL_PROMPT=0

export NLS_T0="${NLS_T0:-$(date +%s)}"
say() { local s=$(( $(date +%s) - NLS_T0 )); printf '\033[36m%s\033[0m  [%d:%02d]\n' "$*" $((s / 60)) $((s % 60)); }
have() { command -v "$1" >/dev/null 2>&1; }
die() { printf '\n\033[31mFEHLER:\033[0m %s\n' "$*"; exit 1; }
sha256() { if have sha256sum; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

# Datei für Datei: install/files.txt (Größe, SHA-256, URL-Pfad, Pfad je Zeile, beim Export erzeugt) über
# raw.githubusercontent.com. Bereits passende Dateien werden übersprungen, also auch zum Aktualisieren geeignet.
fetch_raw() {
  local list="$DIR/.nls-files.txt"
  mkdir -p "$DIR" || die "kann $DIR nicht anlegen"
  curl -fsSL --retry 3 "$RAW/install/files.txt" -o "$list" </dev/null || die "Dateiliste nicht erreichbar ($RAW/install/files.txt). Internet prüfen."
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
    tr '\t\n' '\000\000' < "$todo" | xargs -0 -n 2 -P 8 sh -c 'curl -gfsSL --retry 4 --retry-delay 2 "$0/$1" -o "$2" </dev/null || echo "FEHLT: $2"' "$RAW" > "$DIR/.nls-fetch.log" 2>&1 \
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

main() {
  # read answers (sudo/Homebrew) from the terminal when there is one; in an agent's shell (Claude cloud) /dev/tty exists
  # but cannot be opened, and a failed "exec <" would end the script: then stdin is /dev/null, never the pipe
  if [ ! -t 0 ]; then
    if (exec </dev/tty) 2>/dev/null; then exec </dev/tty; else exec </dev/null; fi
  fi

  local CLOUD=0
  if [ -n "${CLAUDE_CODE_REMOTE:-}" ] || [ -f /.nls-cloud ]; then CLOUD=1; fi

  printf '\n\033[1mNLS Local wird installiert\033[0m (beim ersten Mal ca. 30-60 Minuten, vor allem der Material-Download)\n'
  printf 'Programm: %s   Daten: %s\n\n' "$DIR" "${NLS_HOME:-$HOME/NLS}"

  local OS INSTALLER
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
      local SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo
      say "Installiere git (apt) ..."
      $SUDO apt-get update -qq && $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y git curl ca-certificates || die "apt-get fehlgeschlagen."
    fi
    INSTALLER=install/linux.sh
  fi

  if [ -d "$DIR/.git" ]; then
    say "Aktualisiere NLS Local ..."
    if ! git -C "$DIR" pull --ff-only </dev/null; then
      # eigene Variationen (eigene Commits): zusammenführen statt nur vorspulen, die Variationen bleiben
      (cd "$DIR" && node install/update.mjs </dev/null)
      case $? in
        0) ;;
        2) printf '  HINWEIS: Update und eigene Variationen überschneiden sich. Claude löst das (Skill nls-update).\n' ;;
        *) printf '  HINWEIS: Aktualisieren ging nicht, es geht mit dem vorhandenen Stand weiter.\n' ;;
      esac
    fi
  elif [ -f "$DIR/.nls-files.txt" ] || [ "${NLS_GET_RAW:-0}" = 1 ]; then
    fetch_raw
  else
    local got=0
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
  local code
  if [ -t 0 ]; then bash "$DIR/$INSTALLER" --install; else bash "$DIR/$INSTALLER" --install </dev/null; fi
  code=$?
  if [ $code -ne 0 ]; then
    printf '\nDie Einrichtung ist noch nicht fertig (Code %s). Die Meldungen oben sagen, was fehlt.\n' "$code"
    printf 'Danach einfach denselben Befehl nochmal einfügen: er macht dort weiter, wo er aufgehört hat.\n'
    exit $code
  fi
  cd "$DIR" || exit 1
  if [ $CLOUD -eq 1 ]; then
    node install/nls.mjs start </dev/null
    printf '\n\033[32mFertig.\033[0m NLS Local läuft in der Cloud. Claude bedient es mit "node install/nls.mjs" (neu, warten, liefern).\n'
  else
    node install/nls.mjs start --open </dev/null
    printf '\n\033[32mFertig.\033[0m NLS Local läuft (Adresse steht oben). Nächstes Mal: "NLS Studio" auf dem Schreibtisch.\n'
  fi
  [ -n "${NLS_GET_FILE:-}" ] && rm -f "$NLS_GET_FILE"
  return 0
}

main "$@"
