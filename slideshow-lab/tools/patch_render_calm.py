# One-off patch: render.mjs places the text block on the calmest band of the photo (least texture, off the face,
# near the preferred height) and adds a soft shadow under the outline for legibility on busy or bright photos.
import io
import os

p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'render.mjs')
s = io.open(p, encoding='utf-8').read()


def rep(a, b):
    global s
    assert a in s, a[:70]
    s = s.replace(a, b, 1)


rep("""function placeY(blockH, H, faces, prefer) {""", """function placeY(blockH, H, faces, prefer, busy = null) {""")
rep("""    const k = overlap * 100 + Math.abs(c - prefer)""", """    // busy: mean texture under the block (0-255 luminance steps); a calm band wins over the exact preferred height
    const k = overlap * 100 + Math.abs(c - prefer) * 1.5 + (busy ? busy(c - half, c + half) / 12 : 0)""")
rep("""  const centreY = placeY(blockH, H, faces, style.y ?? 0.5) * H""", """  // texture per row across the text width, from the photo as drawn: where text would sit on a busy spot
  const img0 = ctx.getImageData(0, 0, W, H).data
  const rowBusy = new Float32Array(H)
  for (let y = 0; y < H; y += 2) {
    let sum = 0
    let n = 0
    for (let x = Math.round(W * 0.12); x < W * 0.88 - 4; x += 4) {
      const i = (y * W + x) * 4
      const j = i + 16
      sum += Math.abs(img0[i] + img0[i + 1] + img0[i + 2] - img0[j] - img0[j + 1] - img0[j + 2]) / 3
      n++
    }
    rowBusy[y] = rowBusy[y + 1] = sum / n
  }
  const busy = (a, b) => {
    const y0b = Math.max(0, Math.round(a * H))
    const y1b = Math.min(H - 1, Math.round(b * H))
    let t = 0
    for (let y = y0b; y <= y1b; y++) t += rowBusy[y]
    return t / Math.max(1, y1b - y0b + 1)
  }
  const centreY = placeY(blockH, H, faces, style.y ?? 0.5, busy) * H""")
rep("""    for (const row of placed) for (const r of row) if (r.text?.trim()) ctx.strokeText(r.text, r.x, r.y)""",
    """    // a soft shadow under the outline (TikTok's text has one too) keeps it readable on bright or busy photos
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = sz * 0.25
    ctx.shadowOffsetY = sz * 0.04
    for (const row of placed) for (const r of row) if (r.text?.trim()) ctx.strokeText(r.text, r.x, r.y)
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0""")
io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
