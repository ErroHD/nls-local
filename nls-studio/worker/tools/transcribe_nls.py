"""Word-level transcript for NLS voiceovers, tuned to the niche vocabulary.

Usage:  python tools/transcribe_nls.py audio.(mp4|m4a|wav) words.json [model]

Same output as the editor's transcriber ([{w, s, e}]), plus hotwords so faster-whisper hears the
words these videos are about (user 2026-11-14: "bei Business sagst du BIS, das macht gar keinen Sinn").
"""
import json
import os
import subprocess
import sys
import tempfile

from faster_whisper import WhisperModel

HOTWORDS = (
    'Business Business-Modell Dropshipping Digistore Digistore24 Skill Skills High-Ticket Closing Closer Setter '
    'Affiliate Marketing Vertrieb Startkapital TikTok Instagram FYP Coaching Kunden Umsatz Provision Online-Business'
)

src, out = sys.argv[1], sys.argv[2]
model_name = sys.argv[3] if len(sys.argv) > 3 else 'medium'
wav = os.path.join(tempfile.mkdtemp(), 'a.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vn', '-ac', '1', '-ar', '16000', wav], check=True)
model = WhisperModel(model_name, device='cpu', compute_type='int8')
segs, _ = model.transcribe(wav, language='de', word_timestamps=True, vad_filter=True, beam_size=5, hotwords=HOTWORDS)
words = []
for s in segs:
    for w in s.words or []:
        if w.word.strip():
            words.append({'w': w.word.strip(), 's': round(w.start, 2), 'e': round(w.end, 2)})
with open(out, 'w', encoding='utf-8') as f:
    json.dump(words, f, ensure_ascii=False)
print(len(words), 'words')
