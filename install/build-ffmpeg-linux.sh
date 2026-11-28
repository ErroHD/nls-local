#!/usr/bin/env bash
# Baut ffmpeg 8 mit whisper-Filter (whisper.cpp), libass, zimg (zscale), x264/x265, freetype/harfbuzz für Linux.
# Ubuntu/Debian ffmpeg (6.x) und die BtbN-Builds haben keinen whisper-Filter; NLS braucht ihn (Just-Cut-Transkript).
#
#   bash install/build-ffmpeg-linux.sh --bundle DIR        baut und legt ein eigenständiges Bündel nach DIR
#                                                          (ffmpeg, ffprobe + lib/ mit allen .so außer glibc), für das
#                                                          Materialpaket (Teil tools-linux-x64). Für den Verkäufer.
#   bash install/build-ffmpeg-linux.sh --install-to /usr/local   baut und installiert direkt (Notlösung beim Kunden)
#
# Dauer auf 4 Kernen ca. 15-25 Minuten. Braucht Internet zu github.com (Quellcode) und dem apt-Spiegel.
set -euo pipefail
FFMPEG_TAG=n8.0.1
WHISPER_TAG=v1.8.2
BUNDLE=""
PREFIX=""
while [ $# -gt 0 ]; do
  case "$1" in
    --bundle) BUNDLE="$2"; shift ;;
    --install-to) PREFIX="$2"; shift ;;
    *) echo "Unbekannte Option: $1"; exit 2 ;;
  esac
  shift
done
[ -n "$BUNDLE$PREFIX" ] || { echo "--bundle DIR oder --install-to PREFIX angeben"; exit 2; }
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo
J="$(nproc)"
W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT

echo "== Build-Abhängigkeiten (apt)"
$SUDO apt-get update -qq
$SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
  build-essential cmake ninja-build pkg-config nasm git ca-certificates patchelf \
  libx264-dev libx265-dev libass-dev libfreetype-dev libharfbuzz-dev libfribidi-dev libfontconfig-dev \
  libzimg-dev libmp3lame-dev libopus-dev libvorbis-dev libdav1d-dev libsoxr-dev zlib1g-dev

echo "== whisper.cpp $WHISPER_TAG"
git clone -q --depth 1 -b "$WHISPER_TAG" https://github.com/ggml-org/whisper.cpp.git "$W/whisper"
cmake -S "$W/whisper" -B "$W/whisper/build" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$W/prefix" \
  -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_EXAMPLES=OFF -DWHISPER_BUILD_SERVER=OFF \
  -DGGML_NATIVE=OFF -DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON -DGGML_OPENMP=OFF
cmake --build "$W/whisper/build" -j "$J"
cmake --install "$W/whisper/build"
# static ggml needs the C++ runtime and its CPU backend on the link line
sed -i 's/^Libs:.*$/Libs: -L${libdir} -lwhisper -lggml -lggml-base -lggml-cpu -lstdc++ -lm -lpthread/' "$W/prefix/lib/pkgconfig/whisper.pc"

echo "== ffmpeg $FFMPEG_TAG"
git clone -q --depth 1 -b "$FFMPEG_TAG" https://github.com/FFmpeg/FFmpeg.git "$W/ffmpeg"
cd "$W/ffmpeg"
DEST="${PREFIX:-$W/out}"
PKG_CONFIG_PATH="$W/prefix/lib/pkgconfig" ./configure --prefix="$DEST" \
  --enable-gpl --enable-version3 --disable-doc --disable-debug --disable-ffplay \
  --enable-whisper --enable-libx264 --enable-libx265 --enable-libass --enable-libfreetype --enable-libharfbuzz \
  --enable-libfribidi --enable-libfontconfig --enable-libzimg --enable-libmp3lame --enable-libopus --enable-libvorbis \
  --enable-libdav1d --enable-libsoxr --extra-libs="-lstdc++ -lpthread -lm"
make -j "$J"
if [ -n "$PREFIX" ]; then $SUDO make install; else make install; fi

check() { "$1" -hide_banner -filters | grep -qw whisper && "$1" -hide_banner -filters | grep -qw zscale && "$1" -hide_banner -filters | grep -qw ass; }

if [ -n "$BUNDLE" ]; then
  echo "== Bündel nach $BUNDLE"
  mkdir -p "$BUNDLE/lib"
  for b in ffmpeg ffprobe; do cp "$DEST/bin/$b" "$BUNDLE/$b"; done
  # copy every shared library except glibc/ld-linux, then point the binaries at ./lib
  for b in ffmpeg ffprobe; do
    ldd "$BUNDLE/$b" | awk '/=> \//{print $3}' | while read -r so; do
      case "$(basename "$so")" in libc.so*|libm.so*|libpthread.so*|libdl.so*|librt.so*|ld-linux*|libresolv.so*) continue ;; esac
      cp -nL "$so" "$BUNDLE/lib/"
    done
  done
  for f in "$BUNDLE"/lib/*.so*; do patchelf --set-rpath '$ORIGIN' "$f" 2>/dev/null || true; done
  for b in ffmpeg ffprobe; do patchelf --set-rpath '$ORIGIN/lib' "$BUNDLE/$b"; done
  check "$BUNDLE/ffmpeg" || { echo "FEHLER: Bündel-ffmpeg hat keinen whisper/zscale/ass-Filter"; exit 1; }
  "$BUNDLE/ffmpeg" -version | head -1 > "$BUNDLE/VERSION.txt"
  echo "glibc: $(ldd --version | head -1)" >> "$BUNDLE/VERSION.txt"
  echo "OK: $(du -sh "$BUNDLE" | cut -f1) in $BUNDLE"
else
  check "$PREFIX/bin/ffmpeg" || { echo "FEHLER: ffmpeg ohne whisper/zscale/ass"; exit 1; }
  echo "OK: $PREFIX/bin/ffmpeg"
fi
