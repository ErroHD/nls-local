# Slideshow Lab (local only)

Test page on this PC: generate a viral photo slideshow, pick its background music, watch it in a TikTok-style viewer
and export it as mp4. Not part of nls-studio, not deployed, not in git.

```
node server.mjs        # http://127.0.0.1:5199
```

- **One click**: pick a sound, press Generieren. The sound's mood (`sound-moods.json`, from the posts of
  @elitecoreg / @nls.gen that used it: Familie, Business mit Bro, Realtalk, Deep) picks the format and the text
  (`texts.mjs`, 22 formats, ~70 texts, written after every slide of their 70 slideshows: SPEC section 8).
  Never one of the last 12 texts, never the format of the last two, photo video and slideshow alternate, photos of the
  last presses avoided (`cache/history.json`). No earnings numbers, no promises.
- **Photos**: the 11 text-free photos of the library (the others have text burned in) plus anything in `fotos/`
  (`start_…` = the beginning, `mama_…` / `family_…` = the payoff, everything else = lifestyle). Own photos are
  preferred when there are some. Text is placed off the face (OpenCV YuNet, `nls-studio/worker/tools/face_boxes.py`).
- **Look** (`render.mjs`): TikTok's own text as measured on their posts: 9:16, TikTok Sans SemiBold, tracking
  -0.028 em, medium 0.036 W / large 0.056 W, line pitch 1.27×, white with a black outline 0.14× size, lines as typed,
  columns beside the person, off the face. `tools/measure_text.py` measures a post, `tools/cal.mjs` renders the same
  text for a side-by-side check. Emoji as Apple artwork.
- **Music**: every mp3 downloaded from the two accounts (`library/*/*/sound.mp3`), each with a play button.
- **MP4**: rendered in the background after every press: 1080x1920, 3 s per slide (last one 4 s), photo video 8 s,
  short fades, the chosen music, in `out/<id>/slideshow.mp4`.

## Licences (before anything goes live)

- **Music**: the sounds are "original sound" uploads of other TikTok users, mostly re-uploads of commercial songs.
  Playing them here for a local test is fine; on the live site they need a licence decision. Until then the site
  shows only name + TikTok link and the sound is added inside TikTok.
- **Emoji**: Apple's emoji images (package `emoji-datasource-apple` 16.0.0) are Apple's copyright. Fine for this local
  test, a licence question for the live product (Twemoji or Noto are freely licensed alternatives).
