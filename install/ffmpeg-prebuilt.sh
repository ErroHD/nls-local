#!/usr/bin/env bash
# ffmpeg 8 mit whisper-Filter, libass, zimg (zscale), x264/x265 für Linux x86_64 OHNE Kompilieren.
#
# Quelle 1: unser Hugging-Face-Dataset ErroHD/nls-local-assets, Datei v1/ffmpeg-linux-x64.tar.gz (feste SHA-256).
#           Unverändert umgepackt aus dem Docker-Image jrottenberg/ffmpeg:8.0.3-ubuntu2404 (/usr/local ohne die
#           glibc-Bibliotheken). Hugging Face ist in der Claude-Cloud erreichbar und hat keine Abruf-Grenzen wie Docker Hub.
# Quelle 2: dasselbe Image direkt über die Registry (registry-1.docker.io, sonst mirror.gcr.io), feste SHA-256 je Schicht.
#           Docker Hub begrenzt anonyme Abrufe ("zu viele Anfragen"), darum nur Ersatz.
# Danach baut linux.sh ffmpeg selbst (15-25 Minuten), falls beides nicht geht.
#
#   bash install/ffmpeg-prebuilt.sh [--dest DIR] [--bin DIR] [--quelle hf|docker]
#     --dest  wohin die Programme kommen (Standard: <NLS>/ffmpeg, also ~/NLS/ffmpeg)
#     --bin   wohin die Starter "ffmpeg" und "ffprobe" kommen (Standard: /usr/local/bin als root, sonst ~/.local/bin)
# Exit 0 = fertig und geprüft, 3 = passt nicht zu diesem Linux (CPU oder glibc zu alt), 1 = Download/Prüfung fehlgeschlagen.
set -uo pipefail
# shellcheck source=lib/ffcheck.sh
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/ffcheck.sh"
HF_URL="${NLS_FFMPEG_URL:-https://huggingface.co/datasets/ErroHD/nls-local-assets/resolve/main/v1/ffmpeg-linux-x64.tar.gz}"
HF_SHA256=b39201638f5ef233fb7fc41125a3637ba8460e7085f225f290533e9dd8277b0b
IMAGE=jrottenberg/ffmpeg
TAG=8.0.3-ubuntu2404
# linux/amd64 manifest of jrottenberg/ffmpeg:8.0.3-ubuntu2404 (index sha256:7098686f…), checked 2026-11-28
DIGEST=sha256:794e4e380632eee091f6618524e8cec8858c842f07e82f9cb238a29b2831cf6e
NEED_GLIBC=239
# glibc comes from the host: a foreign libc next to the host's loader can crash
GLIBC_RE='^(ld-linux.*|libc\.so.*|libm\.so.*|libmvec\.so.*|libpthread\.so.*|libdl\.so.*|librt\.so.*|libresolv\.so.*|libutil\.so.*|libanl\.so.*|libnss_.*|libBrokenLocale.*|libc_malloc_debug.*|libthread_db.*)$'

DEST=""
BIN=""
ONLY_DOWNLOAD=0
SOURCES="hf docker"
while [ $# -gt 0 ]; do
  case "$1" in
    --dest) DEST="$2"; shift ;;
    --bin) BIN="$2"; shift ;;
    --quelle) SOURCES="$2"; shift ;;
    --download-only) ONLY_DOWNLOAD=1 ;; # test of download + checksums + unpacking on any OS, no starters
    *) echo "Unbekannte Option: $1"; exit 2 ;;
  esac
  shift
done
NLS_HOME="${NLS_HOME:-$HOME/NLS}"
DEST="${DEST:-$NLS_HOME/ffmpeg}"
if [ -z "$BIN" ]; then
  if [ "$(id -u)" -eq 0 ]; then BIN=/usr/local/bin; else BIN="$HOME/.local/bin"; fi
fi

say() { printf '  %s\n' "$*"; }
die() { printf '  FEHLER: %s\n' "$*" >&2; exit "${2:-1}"; }
PY="$(command -v python3 || command -v python || true)"
sha256() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

if [ "$ONLY_DOWNLOAD" -eq 0 ]; then
  [ "$(uname -s)" = Linux ] || die "nur für Linux" 3
  [ "$(uname -m)" = x86_64 ] || die "nur für x86_64 (diese CPU: $(uname -m))" 3
  glibc="$(first_line ldd --version | grep -o '[0-9]\+\.[0-9]\+$' | tr -d .)"
  if [ -z "$glibc" ] || [ "$glibc" -lt "$NEED_GLIBC" ]; then die "glibc ${glibc:-?} ist zu alt (braucht 2.39, z. B. Ubuntu 24.04)" 3; fi
fi

W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT
mkdir -p "$W/root"
ORIGIN=""

# ---------------------------------------------------------------- source 1: Hugging Face tarball
from_hf() {
  local f="$W/ffmpeg.tar.gz"
  curl -fsSL --retry 3 --retry-delay 2 "$HF_URL" -o "$f" || { say "Hugging Face nicht erreichbar"; return 1; }
  [ "$(sha256 "$f")" = "$HF_SHA256" ] || { say "Datei von Hugging Face: Prüfsumme falsch"; return 1; }
  # (Windows test runs cannot create the library symlinks; there only the download and checksums count)
  tar -xzf "$f" -C "$W/root" || [ "$ONLY_DOWNLOAD" -eq 1 ] || { say "Archiv ließ sich nicht entpacken"; return 1; }
  rm -f "$f"
  [ -f "$W/root/ffmpeg-linux-x64/bin/ffmpeg" ] || { say "ffmpeg fehlt im Archiv"; return 1; }
  mv "$W/root/ffmpeg-linux-x64" "$W/ffmpeg"
  ORIGIN="$HF_URL (sha256 $HF_SHA256)"
}

# ---------------------------------------------------------------- source 2: Docker image layers
fetch_manifest() {
  local reg="$1" auth=()
  if [ "$reg" = https://registry-1.docker.io ]; then
    local tok
    tok="$(curl -fsS --retry 3 "https://auth.docker.io/token?service=registry.docker.io&scope=repository:$IMAGE:pull" | "$PY" -c 'import sys,json;print(json.load(sys.stdin)["token"])')" || return 1
    printf '%s' "$tok" > "$W/token"
    auth=(-H "Authorization: Bearer $tok")
  else
    : > "$W/token"
  fi
  curl -fsS --retry 3 "${auth[@]}" -H 'Accept: application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json' \
    "$reg/v2/$IMAGE/manifests/$DIGEST" -o "$W/manifest.json" || return 1
  [ "sha256:$(sha256 "$W/manifest.json")" = "$DIGEST" ] || { say "Image-Beschreibung von $reg passt nicht zur festen Version"; return 1; }
}

from_docker() {
  [ -n "$PY" ] || { say "python3 fehlt (zum Lesen der Image-Beschreibung)"; return 1; }
  local reg="" r
  for r in https://registry-1.docker.io https://mirror.gcr.io; do
    if fetch_manifest "$r"; then reg="$r"; break; fi
    say "$r nicht erreichbar oder abgelehnt (Docker Hub begrenzt anonyme Abrufe)"
  done
  [ -n "$reg" ] || return 1
  "$PY" -c 'import sys,json
for l in json.load(open(sys.argv[1]))["layers"]: print(l["digest"], l["size"])' "$W/manifest.json" | tr -d '\r' > "$W/layers.txt" || return 1
  local digest size f="$W/layer.tgz" auth
  while read -r digest size; do
    auth=()
    [ -s "$W/token" ] && auth=(-H "Authorization: Bearer $(cat "$W/token")")
    # curl drops the Authorization header when the registry redirects to its CDN (another host): intended
    curl -fsSL --retry 3 "${auth[@]}" "$reg/v2/$IMAGE/blobs/$digest" -o "$f" || { say "Schicht ${digest:7:12} ließ sich nicht laden"; return 1; }
    [ "sha256:$(sha256 "$f")" = "$digest" ] || { say "Schicht ${digest:7:12}: Prüfsumme falsch"; return 1; }
    # list to a file first: with pipefail, "tar | grep -q" fails when grep stops reading early
    tar -tzf "$f" > "$W/list.txt" 2>/dev/null || { say "Schicht ${digest:7:12} ist kein gültiges Archiv"; return 1; }
    # the layer COPY'd from the build stage holds /usr/local with ffmpeg and all its libraries
    if grep -q '^usr/local/bin/ffmpeg$' "$W/list.txt"; then
      tar -xzf "$f" -C "$W/root" usr/local || [ "$ONLY_DOWNLOAD" -eq 1 ] || { say "Schicht ließ sich nicht entpacken"; return 1; }
    fi
    rm -f "$f"
  done < "$W/layers.txt"
  [ -f "$W/root/usr/local/bin/ffmpeg" ] || { say "ffmpeg fehlt im Image"; return 1; }
  mkdir -p "$W/ffmpeg/bin" && mv "$W/root/usr/local/bin/ffmpeg" "$W/root/usr/local/bin/ffprobe" "$W/ffmpeg/bin/" && mv "$W/root/usr/local/lib" "$W/ffmpeg/lib"
  local l
  for l in "$W/ffmpeg/lib/"*; do
    [ -e "$l" ] || [ -L "$l" ] || continue
    if [[ "$(basename "$l")" =~ $GLIBC_RE ]] || [ -d "$l" ]; then rm -rf "$l"; fi
  done
  ORIGIN="$IMAGE:$TAG ($DIGEST, $reg)"
}

for s in $SOURCES; do
  rm -rf "$W/root" "$W/ffmpeg" && mkdir -p "$W/root"
  case "$s" in
    hf) from_hf && break ;;
    docker) from_docker && break ;;
  esac
  ORIGIN=""
done
[ -n "$ORIGIN" ] || die "Konnte das fertige ffmpeg nicht laden (Hugging Face und Docker Hub)."
say "geladen und geprüft: $ORIGIN"

rm -rf "$DEST.new" && mkdir -p "$(dirname "$DEST")" && mv "$W/ffmpeg" "$DEST.new" || die "kann nicht nach $DEST schreiben"
rm -rf "$DEST.old"; [ -d "$DEST" ] && mv "$DEST" "$DEST.old"
mv "$DEST.new" "$DEST" && rm -rf "$DEST.old"
printf '%s\n' "$ORIGIN" > "$DEST/NLS-VERSION.txt"
if [ "$ONLY_DOWNLOAD" -eq 1 ]; then say "nur geladen und geprüft: $DEST"; exit 0; fi

# starters: the libraries come from $DEST/lib, nothing in the system is replaced
mkdir -p "$BIN" || die "kann $BIN nicht anlegen"
for b in ffmpeg ffprobe; do
  printf '#!/bin/sh\n# NLS Local: ffmpeg 8.0.3 aus %s\nLD_LIBRARY_PATH="%s/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" exec "%s/bin/%s" "$@"\n' \
    "$DEST" "$DEST" "$DEST" "$b" > "$BIN/$b" && chmod 755 "$BIN/$b" || die "kann $BIN/$b nicht schreiben"
done
hash -r 2>/dev/null

ffmpeg_has_filters "$BIN/ffmpeg" || die "ffmpeg startet nicht oder hat nicht alle Filter (whisper, zscale, ass): $(first_line "$BIN/ffmpeg" -version)"
"$BIN/ffprobe" -version >/dev/null 2>&1 || die "ffprobe startet nicht"
say "OK: $(first_line "$BIN/ffmpeg" -version | cut -c1-40) mit whisper, zscale, libass -> $BIN/ffmpeg"
exit 0
