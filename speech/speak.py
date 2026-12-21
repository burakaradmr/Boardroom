import sys,re,pathlib,json
from supertonic import TTS
base=pathlib.Path(__file__).parent.parent/'voices'/'supertonic-3'
model=TTS(model_dir=base,auto_download=False,intra_op_num_threads=5,inter_op_num_threads=1)

def speak(name,out,text):
    style=model.get_voice_style(name)
    for word,say in [('Codex','Kodeks'),('Claude','Klod'),('Gemini','Ceminay'),('ChatGPT','Çet Ci Pi Ti'),('Windows','Vindovs'),('Fold','Fold'),('Rust','Rast'),('Ctrl','Kontrol'),('CEO','Si i o')]:
        text=re.sub(r'\b'+word+r'\b',say,text,flags=re.I)
    wav,_=model.synthesize(text,voice_style=style,lang='tr',total_steps=10,speed={'F2':1.02,'M3':1,'F4':1.055}.get(name,1.03),silence_duration=.23)
    model.save_audio(wav,out)

if sys.argv[1:] == ['--worker']:
    for line in sys.stdin:
        try:
            speak(*json.loads(line))
            print('BR_AUDIO_OK', flush=True)
        except Exception:
            print('BR_AUDIO_FAILED', flush=True)
else:
    speak(*sys.argv[1:])
