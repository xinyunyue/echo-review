'use strict'
const {spawn}=require('node:child_process')
async function start(){
 const url='http://127.0.0.1:4178'
 let current
 try{current=await (await fetch(url+'/api/status',{signal:AbortSignal.timeout(1500)})).json()}catch{}
 if(current?.app!=='echo-3.0'){
  process.env.PORT='4178';process.env.ECHO_WARM='1'
  const server=require('./server')
  await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)})
 }
 if(process.platform==='win32')spawn('explorer.exe',[url],{stdio:'ignore',windowsHide:true}).unref()
 else console.log(url)
}
start().catch(e=>{console.error('无法启动小k笔记',e.code||e.message);process.exitCode=1})
