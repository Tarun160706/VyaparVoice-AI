import '../server/env.mjs'
import {readFileSync} from 'node:fs'
import {transcribe} from '../server/provider.mjs'
const file=process.argv[2]
if(!file || !process.env.GROQ_API_KEY)throw new Error('Supply a WAV recording and configure GROQ_API_KEY.')
const bytes=readFileSync(file)
if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw new Error('Expected a WAV recording.')
for(const model of ['whisper-large-v3-turbo','whisper-large-v3']){
  try{
    const text=await transcribe(bytes,'audio/wav','ta-IN',process.env.GROQ_API_KEY,fetch,model)
    console.log(model,text)
  }catch(error){
    console.error(model,error.message.startsWith('Transcription provider returned HTTP')?error.message:'No usable transcript or connection')
    process.exitCode=1
  }
}
