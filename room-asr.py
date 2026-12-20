"""Local Turkish meeting transcription. Never download a model at runtime."""
import base64, json, pathlib, sys
import numpy as np
import torch, whisper
torch.set_num_threads(2)
model=whisper.load_model(str(pathlib.Path.home()/'.cache/whisper/large-v3.pt'),device='cpu')
# Avoid keeping a full precision replica on the same GPU as the 3D room.
model.half()
for layer in model.modules():
    if isinstance(layer,torch.nn.LayerNorm):
        layer.float()
model.cuda().eval()
hint='Toplantı. Burak, Gemini, Claude, Codex, Qwen. Fold, MacBook, laptop, Rust.'
for line in sys.stdin:
    try:
        audio=np.frombuffer(base64.b64decode(line),dtype='<i2').astype(np.float32)/32768.
        if len(audio)<3200 or np.max(np.abs(audio))<0.008:
            print('{}',flush=True)
            continue
        result=model.transcribe(audio,language='tr',temperature=0,initial_prompt=hint,
                                fp16=True,condition_on_previous_text=False,verbose=None)
        text=' '.join(z['text'].strip() for z in result['segments']
                      if z['no_speech_prob']<0.62 and z['avg_logprob']>-1.15)
        if text==hint or text.lower().startswith(('altyazı','izlediğiniz için teşekkür')): text=''
        print(json.dumps(dict(soz=text)),flush=True)
    except Exception:
        print('{"error":true}',flush=True)
