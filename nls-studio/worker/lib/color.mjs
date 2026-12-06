// Colour handling shared by every ffmpeg chain (owner 2026-12-05: "du machst wieder so Farbfilter rein, das darf NIE NIE
// sein"). There was no filter command: the shift came from colour metadata.
//  - iPhone HDR clips (HLG, bt2020) whose HDR tag or HLG pixels reached the output: players show them with shifted,
//    garish colours. 33 of 138 prepared clips were cached without a tone map (the warm-up's ffprobe read
//    "arib-std-b67," with a trailing comma and never matched), then cut in with a BT.709 label.
//  - tone curves (mobius, hable) bend the colours themselves: an orange / grey cast, also a "filter".
//  - RGB (PNG, canvas, browser frames) to YUV with ffmpeg's default BT.601 matrix while the file says BT.709.
// Rule: every output is plain SDR BT.709 and says so. Rules: local/RULES.md "Keine Farbverschiebung".

/** Transfer characteristics of HDR video (iPhone HLG, PQ). */
export const HDR_TRANSFERS = ['arib-std-b67', 'smpte2084']

/**
 * The transfer of `ffprobe -show_entries stream=color_transfer -of csv=p=0` output. iPhone clips carry side data, so
 * the line reads "arib-std-b67," (trailing comma) and sometimes more lines; only the first field counts.
 */
export const parseTransfer = (stdout) => String(stdout ?? '').trim().split(/[\r\n]/)[0].split(',')[0].trim()

/** True for HLG / PQ transfers. */
export const isHdr = (transfer) => HDR_TRANSFERS.includes(transfer)

/**
 * HDR to SDR without a tone curve: linear light with reference white at 203 nits (BT.2408, what the phone shows as
 * white), bt2020 -> bt709 primaries, highlights clipped. No mobius / hable: those tint the picture (orange / grey cast).
 * Measured on the viral slideshow 2026-12-05: closest to how the iPhone displays the clip. Ends with a comma.
 */
export function hdrToSdr(transfer = 'arib-std-b67') {
  return `zscale=tin=${transfer}:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=clip,zscale=t=bt709:m=bt709:r=tv,`
}
export const HLG_TO_SDR = hdrToSdr('arib-std-b67')

/** Labels the frames as SDR BT.709, TV range (pixels unchanged). Put it last in a chain whose pixels already are. */
export const BT709 = 'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv'

/** RGB (PNG, canvas, browser frames) to YUV with the BT.709 matrix (ffmpeg's default is BT.601). */
export const RGB_TO_709 = 'scale=out_color_matrix=bt709:out_range=tv'

/** Encoder flags: the file header says BT.709, TV range. ffmpeg 8 also converts RGB with this matrix when they are set. */
export const BT709_FLAGS = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
