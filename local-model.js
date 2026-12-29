'use strict'
const fs=require('node:fs'),path=require('node:path'),net=require('node:net')
const {randomBytes}=require('node:crypto')
const {spawn}=require('node:child_process')

const root=path.resolve(__dirname,'../echo-runtime')
const executable=path.join(root,'llama','llama-server.exe')
const weights=path.join(root,'Qwen3-1.7B-Q8_0.gguf')
let child,port,pending,token,idle,ready=false,busy=false,issue=''
const configured=()=>process.env.ECHO_NO_MODEL!=='1'&&[executable,weights].every(f=>fs.existsSync(f))
function status(){return {configured:configured(),ready,busy,loading:!!pending,issue,model:'Qwen3 1.7B · Q8'}}
function stop(){
 clearTimeout(idle)
 if(child){child.kill();child=null}
 ready=false
}
process.once('exit',stop)
function freePort(){
 return new Promise((resolve,reject)=>{
  const n=net.createServer();n.once('error',reject)
  n.listen(0,'127.0.0.1',()=>{const p=n.address().port;n.close(()=>resolve(p))})
 })
}
async function boot(){
 if(!configured())throw Error('OFFLINE')
 issue=''
 port=await freePort()
 token=randomBytes(32).toString('hex')
 const args=['-m',weights,'--host','127.0.0.1','--port',String(port),'-c','4096','-np','1','-t','6','-ngl',process.env.ECHO_CPU==='1'?'0':'auto','--no-webui','--alias','echo-local','--jinja','--reasoning','off']
 const proc=spawn(executable,args,{windowsHide:true,stdio:['ignore','ignore','ignore'],cwd:path.dirname(executable),env:{...process.env,LLAMA_API_KEY:token}})
 child=proc
 const failed=()=>{if(child===proc){ready=false;child=null;issue='START'}}
 proc.once('error',failed);proc.once('exit',failed)
 for(let i=0;i<120;i++){
  if(child!==proc)throw Error('START')
  try{
   const r=await fetch('http://127.0.0.1:'+port+'/v1/models',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(800),redirect:'error'})
   if(r.ok&&(await r.json()).data?.some(x=>x.id==='echo-local')&&child===proc){ready=true;return}
  }catch{}
  await new Promise(r=>setTimeout(r,260))
 }
 stop();issue='START';throw Error(issue)
}
async function ensure(){
 if(ready)return
 if(!pending)pending=boot().finally(()=>{pending=null})
 return pending
}
const review=require('./review')
async function run(input){
 const cards=review.input(input)
 if(busy)throw Error('BUSY')
 busy=true;clearTimeout(idle)
 try{
  const start=Date.now()
  await ensure()
  const body=review.request(cards)
  for(let i=0;i<2;i++){
   body.seed+=i
   const r=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(32000),redirect:'error'})
   if(!r.ok)throw Error('MODEL')
   const data=await r.json()
   try{
    return {questions:review.verify(JSON.parse(data.choices[0].message.content),cards),ms:Date.now()-start,model:status().model}
   }catch{
    if(i===1)throw Error('INVALID')
    body.messages[1].content+="\n仅中文，问句以问号结尾。"
   }
  }
 }finally{busy=false;idle=setTimeout(stop,10*60*1000);idle.unref()}
}
async function warm(){
 if(!configured()||busy||ready||pending)return
 try{await ensure();if(!busy){clearTimeout(idle);idle=setTimeout(stop,10*60*1000);idle.unref()}}catch{}
}
module.exports={status,ensure,stop,run,warm}
