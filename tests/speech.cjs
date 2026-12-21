const assert = require('node:assert/strict')
const fs = require('node:fs')
const speech = require('../speech/speech.cjs')
const file = 'work/'+require('node:crypto').randomUUID()+'.wav'

async function test(){
  try{
    for(const voice of ['F2','F2','M3']){
      const started = performance.now()
      await speech.synthesize(voice,file,'Günaydın. Bugün hangi kararı görüşelim?')
      const bytes = fs.readFileSync(file)
      assert.equal(bytes.toString('ascii',0,4),'RIFF')
      assert.equal(bytes.toString('ascii',8,12),'WAVE')
      assert(bytes.length>1000)
      console.log(voice,Math.round(performance.now()-started),'ms',bytes.length,'bytes')
      fs.unlinkSync(file)
    }
  }finally{
    speech.close()
    fs.rmSync(file,{force:true})
  }
}
test().catch(e=>{console.error(e);process.exitCode=1})
