#!/usr/bin/env bash
# NLS Local - Ein-Zeilen-Installation für macOS und Linux. Im Terminal einfügen:
#
#   curl -fsSL https://raw.githubusercontent.com/ErroHD/nls-local/main/install/get.sh | bash
#
# Was passiert (alles mit Ausgabe):
#   1. macOS: Homebrew installieren, falls es fehlt (offizielles Skript von brew.sh; fragt dein Mac-Passwort)
#   2. NLS Local nach ~/NLS-Programm holen (git, sonst ZIP; beim zweiten Mal: aktualisieren)
#   3. install/macos.sh bzw. install/linux.sh --install: Node.js, Python, ffmpeg mit Spracherkennung, Python-Umgebung,
#      Node-Pakete samt Chrome, Materialpaket (ca. 7 GB) mit Prüfsummen, Prüfung
#   4. NLS Local starten, Browser auf http://127.0.0.1:5190, Starter "NLS Studio" auf dem Schreibtisch
# Deine Videos und Einstellungen liegen in ~/NLS und bleiben bei Updates erhalten. Keine Anmeldung nötig.
set -u
REPO=ErroHD/nls-local
DIR="${NLS_PROGRAMM:-$HOME/NLS-Programm}"
# piped from curl, stdin is the script itself: read answers (sudo/Homebrew) from the terminal instead
if [ ! -t 0 ] && [ -r /dev/tty ]; then exec </dev/tty; fi

say() { printf '\033[36m%s\033[0m\n' "$*"; }
have() { command -v "$1" >/dev/null 2>&1; }
die() { printf '\n\033[31mFEHLER:\033[0m %s\n' "$*"; exit 1; }

printf '\n\033[1mNLS Local wird installiert\033[0m (beim ersten Mal ca. 30-60 Minuten, vor allem der Material-Download)\n'
printf 'Programm: %s   Daten: %s\n\n' "$DIR" "$HOME/NLS"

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

if [ -d "$DIR/.git" ]; then
  say "Aktualisiere NLS Local ..."
  git -C "$DIR" pull --ff-only || printf '  HINWEIS: Aktualisieren ging nicht (eigene Änderungen?), es geht mit dem vorhandenen Stand weiter.\n'
elif have git; then
  say "Lade NLS Local ..."
  git clone "https://github.com/$REPO.git" "$DIR" || die "git clone fehlgeschlagen (Internet?)."
else
  say "Lade NLS Local (ZIP) ..."
  mkdir -p "$DIR" && curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.tar.gz" | tar -xz -C "$DIR" --strip-components=1 || die "Download fehlgeschlagen."
fi
[ -f "$DIR/$INSTALLER" ] || die "Download unvollständig: $DIR/$INSTALLER fehlt."

say "Richte alles ein ..."
bash "$DIR/$INSTALLER" --install
code=$?
if [ $code -ne 0 ]; then
  printf '\nDie Einrichtung ist noch nicht fertig (Code %s). Die Meldungen oben sagen, was fehlt.\n' "$code"
  printf 'Danach einfach denselben Befehl nochmal einfügen: er macht dort weiter, wo er aufgehört hat.\n'
  exit $code
fi
cd "$DIR" && node install/nls.mjs start --open
printf '\n\033[32mFertig.\033[0m NLS Local läuft: http://127.0.0.1:5190   Nächstes Mal: "NLS Studio" auf dem Schreibtisch.\n'
