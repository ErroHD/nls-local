# KI-Story: siehe ../ANLEITUNG.md Abschnitt 5
import numpy as np, subprocess, json
from faster_whisper import WhisperModel
m = WhisperModel('small', compute_type='int8')
def transcribe(f):
    d = subprocess.run(['ffmpeg','-v','error','-i',f,'-ar','16000','-ac','1','-f','s16le','-'],
                       capture_output=True).stdout
    a = np.frombuffer(d, np.int16).astype('float32')/32768
    s,_ = m.transcribe(a, language='de', word_timestamps=True)
    return {'file': f, 'dur': len(a)/16000,
            'w': [(w.word.strip(), round(w.start,2), round(w.end,2)) for x in s for w in x.words]}
T = {'k1': transcribe('/pfad/KI-Audio 1.mp3')}
json.dump(T, open('tr.json','w'), ensure_ascii=False)
