import sys, json, pathlib
from vosk import Model,KaldiRecognizer,SetLogLevel
SetLogLevel(-1)
model=Model(str(pathlib.Path(__file__).parent.parent/'voices'/'vosk-model-small-tr-0.3'))
rec=KaldiRecognizer(model,16000)
with open(sys.argv[1],"rb") as f:
    results=[]
    while data:=f.read(8000):
        if rec.AcceptWaveform(data): results.append(json.loads(rec.Result())["text"])
    results.append(json.loads(rec.FinalResult())["text"])
print(json.dumps({"text":" ".join(results).strip()}))
