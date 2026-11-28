#!/usr/bin/env bash
# ffmpeg 8 mit whisper-Filter, libass, zimg (zscale), x264/x265 für Linux x86_64 OHNE Kompilieren.
#
# Holt die fertigen Programme aus dem öffentlichen Docker-Image jrottenberg/ffmpeg 8.0.3-ubuntu2404 (gebaut auf
# Ubuntu 24.04, --enable-whisper), genau eine feste Version über ihre SHA-256 (Digest). Docker selbst wird nicht
# gebraucht: das Skript lädt die Image-Schichten direkt über die Registry-Schnittstelle (registry-1.docker.io, sonst
# mirror.gcr.io), prüft jede Schicht per SHA-256 und packt nur /usr/local aus (ffmpeg, ffprobe und ihre Bibliotheken).
# Diese Domains sind in der Claude-Cloud ("Limited") schon freigegeben und laufen nicht über GitHub.
#
#   bash install/ffmpeg-prebuilt.sh [--dest DIR] [--bin DIR]
#     --dest  wohin die Programme kommen (Standard: <NLS>/ffmpeg, also ~/NLS/ffmpeg)
#     --bin   wohin die Starter "ffmpeg" und "ffprobe" kommen (Standard: /usr/local/bin als root, sonst ~/.local/bin)
# Exit 0 = fertig und geprüft, 3 = passt nicht zu diesem Linux (CPU oder glibc zu alt), 1 = Download/Prüfung fehlgeschlagen.
set -uo pipefail
IMAGE=jrottenberg/ffmpeg
TAG=8.0.3-ubuntu2404
# linux/amd64 manifest of jrottenberg/ffmpeg:8.0.3-ubuntu2404 (index sha256:7098686f…), checked 2026-11-28
DIGEST=sha256:794e4e380632eee091f6618524e8cec8858c842f07e82f9cb238a29b2831cf6e
NEED_GLIBC=239

DEST=""
BIN=""
ONLY_DOWNLOAD=0
while [ $# -gt 0 ]; do
  case "$1" in
    --dest) DEST="$2"; shift ;;
    --bin) BIN="$2"; shift ;;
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
[ -n "$PY" ] || die "python3 fehlt (wird nur zum Lesen der Image-Beschreibung gebraucht)."
sha256() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

if [ "$ONLY_DOWNLOAD" -eq 0 ]; then
  [ "$(uname -s)" = Linux ] || die "nur für Linux" 3
  [ "$(uname -m)" = x86_64 ] || die "nur für x86_64 (diese CPU: $(uname -m))" 3
  glibc="$(ldd --version 2>/dev/null | head -1 | grep -o '[0-9]\+\.[0-9]\+$' | tr -d .)"
  if [ -z "$glibc" ] || [ "$glibc" -lt "$NEED_GLIBC" ]; then die "glibc ${glibc:-?} ist zu alt (braucht 2.39, z. B. Ubuntu 24.04)" 3; fi
fi

W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT

# registry base URL + auth header; Docker Hub wants an anonymous token, mirror.gcr.io none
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

REG=""
for r in https://registry-1.docker.io https://mirror.gcr.io; do
  if fetch_manifest "$r"; then REG="$r"; break; fi
  say "$r nicht erreichbar oder abgelehnt, nächste Quelle ..."
done
[ -n "$REG" ] || die "Konnte $IMAGE:$TAG nicht laden (Docker Hub und mirror.gcr.io). Internet/Netzwerk-Freigaben prüfen."
say "Quelle: $REG ($IMAGE:$TAG, ${DIGEST:7:12})"

"$PY" -c 'import sys,json
for l in json.load(open(sys.argv[1]))["layers"]: print(l["digest"], l["size"])' "$W/manifest.json" | tr -d '\r' > "$W/layers.txt" || die "Image-Beschreibung unlesbar"

mkdir -p "$W/root"
while read -r digest size; do
  f="$W/layer.tgz"
  auth=()
  [ -s "$W/token" ] && auth=(-H "Authorization: Bearer $(cat "$W/token")")
  # curl drops the Authorization header when the registry redirects to its CDN (another host): intended
  curl -fsSL --retry 3 "${auth[@]}" "$REG/v2/$IMAGE/blobs/$digest" -o "$f" || die "Schicht ${digest:7:12} ließ sich nicht laden"
  [ "sha256:$(sha256 "$f")" = "$digest" ] || die "Schicht ${digest:7:12}: Prüfsumme falsch"
  # list to a file first: with pipefail, "tar | grep -q" fails when grep stops reading early
  tar -tzf "$f" > "$W/list.txt" 2>/dev/null || die "Schicht ${digest:7:12} ist kein gültiges Archiv"
  # the layer COPY'd from the build stage holds /usr/local with ffmpeg and all its libraries
  if grep -q '^usr/local/bin/ffmpeg$' "$W/list.txt"; then
    # (Windows test runs cannot create the library symlinks; there only the download and checksums count)
    tar -xzf "$f" -C "$W/root" usr/local || [ "$ONLY_DOWNLOAD" -eq 1 ] || die "Schicht ${digest:7:12} ließ sich nicht entpacken"
    say "Schicht ${digest:7:12} ($((size / 1000000)) MB) entpackt"
  fi
  rm -f "$f"
done < "$W/layers.txt"
[ -f "$W/root/usr/local/bin/ffmpeg" ] && [ -f "$W/root/usr/local/bin/ffprobe" ] || die "ffmpeg fehlt im Image"

rm -rf "$DEST.new" && mkdir -p "$(dirname "$DEST")" && mv "$W/root/usr/local" "$DEST.new" || die "kann nicht nach $DEST schreiben"
rm -rf "$DEST.old"; [ -d "$DEST" ] && mv "$DEST" "$DEST.old"
mv "$DEST.new" "$DEST" && rm -rf "$DEST.old"
printf '%s:%s\n%s\n' "$IMAGE" "$TAG" "$DIGEST" > "$DEST/NLS-VERSION.txt"
if [ "$ONLY_DOWNLOAD" -eq 1 ]; then say "nur geladen und geprüft: $DEST"; exit 0; fi

# starters: the libraries come from $DEST/lib, nothing in the system is replaced
mkdir -p "$BIN" || die "kann $BIN nicht anlegen"
for b in ffmpeg ffprobe; do
  printf '#!/bin/sh\n# NLS Local: ffmpeg aus %s (%s:%s)\nLD_LIBRARY_PATH="%s/lib:%s/lib64${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" exec "%s/bin/%s" "$@"\n' \
    "$DEST" "$IMAGE" "$TAG" "$DEST" "$DEST" "$DEST" "$b" > "$BIN/$b" && chmod 755 "$BIN/$b" || die "kann $BIN/$b nicht schreiben"
done
hash -r 2>/dev/null

filters="$("$BIN/ffmpeg" -hide_banner -filters 2>&1)" || die "ffmpeg startet nicht: $(printf '%s' "$filters" | tail -2)"
for f in whisper zscale ass; do printf '%s' "$filters" | grep -qw "$f" || die "ffmpeg hat keinen $f-Filter"; done
"$BIN/ffprobe" -version >/dev/null 2>&1 || die "ffprobe startet nicht"
say "OK: $("$BIN/ffmpeg" -version | head -1 | cut -c1-40) mit whisper, zscale, libass -> $BIN/ffmpeg"
exit 0
