import '../server/env.mjs'
import { createApp } from '../server/app.mjs'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'

// Test this shell's network access independently of the running server.
const {app,ledger}=createApp({path:':memory:'})
const server=app.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port+'/api/'
const json=body=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
try {
  let audio
  if(process.argv[2])audio=readFileSync(process.argv[2])
  else {
    audio=Buffer.alloc(32044)
    audio.write('RIFF');audio.writeUInt32LE(32036,4);audio.write('WAVEfmt ',8)
    audio.writeUInt32LE(16,16);audio.writeUInt16LE(1,20);audio.writeUInt16LE(1,22)
    audio.writeUInt32LE(16000,24);audio.writeUInt32LE(32000,28);audio.writeUInt16LE(2,32)
    audio.writeUInt16LE(16,34);audio.write('data',36);audio.writeUInt32LE(32000,40)
    console.log('Whisper probe uses silence. Upstream HTTP 200 can still produce a local no-speech rejection.')
  }
  for(const [path,options] of [
    ['intent',json({text:'Sold tea for 50 rupees',language:'en-IN'})],
    ['transcribe?language=ta-IN',{method:'POST',headers:{'Content-Type':'audio/wav'},body:audio}],
    ['tamil-speech',json({text:'\u0bb5\u0ba3\u0b95\u0bcd\u0b95\u0bae\u0bcd'})]
  ]){
    const res=await fetch(base+path,options)
    console.log(path,'local HTTP',res.status)
    if(path==='intent'){const d=await res.json();console.log('Intent engine:',d.engine,'Fallback:',d.fallbackReason??'none')}
    else await res.arrayBuffer()
  }
  const status=await (await fetch(base+'providers')).json()
  console.log('Groq:',status.groq,'Tamil playback configured:',status.tamilPlayback)
  console.table(status.attempts)
} finally {
  await new Promise(resolve=>server.close(resolve));ledger.close()
}
