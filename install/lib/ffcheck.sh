# NLS Local: does an ffmpeg have what NLS needs (whisper, zscale, libass)? Sourced by the Linux/macOS installers.
#
#   . install/lib/ffcheck.sh
#   ffmpeg_has_filters [ffmpeg]     exit 0 when all three filters are there
#   first_line CMD ARGS...          first output line of a command
#
# No pipes on purpose: with "set -o pipefail", "ffmpeg -filters | grep -q x" fails with 141 (SIGPIPE) whenever grep
# stops reading before ffmpeg finished writing, which made a good ffmpeg look broken (cloud test 2026-11-28).

ffmpeg_has_filters() {
  local bin="${1:-ffmpeg}" out f
  out="$("$bin" -hide_banner -filters 2>/dev/null)" || return 1
  for f in whisper zscale ass; do
    grep -qw -- "$f" <<<"$out" || return 1
  done
  return 0
}

first_line() {
  local out
  out="$("$@" 2>&1)"
  printf '%s\n' "${out%%$'\n'*}"
}
