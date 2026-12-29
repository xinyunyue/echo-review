'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const snapshot=require('./snapshot'),ai=require('./local-model')
const files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/app.js':'app.js'}
for(const f of ['decision.js','story.js','insight.css','analyst.js','research.js','lingbao.js','notebook.js','companion.css','sheet.js','journal.js','desk.js','desk.css'])files['/'+f]=f
const port=Number(process.env.PORT||4178)
let lastRequest=Date.now()
const server=http.createServer(async(req,res)=>{
 lastRequest=Date.now()
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 res.status=n=>{res.statusCode=n;return res}
 res.json=v=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(v))}
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return res.status(403).end()
 try{
  const u=new URL(req.url,'http://localhost')
  if(req.method==='POST'&&['/api/review','/api/evidence','/api/candles'].includes(u.pathname)){
   if(req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')return res.status(403).json({error:'ORIGIN'})
   let raw=''
   req.setEncoding('utf8')
   for await(const chunk of req){raw+=chunk;if(raw.length>4800)return res.status(413).json({error:'INPUT'})}
   let input
   try{input=JSON.parse(raw);if(!input||Array.isArray(input))throw Error()}catch{return res.status(400).json({error:'INPUT'})}
   if(u.pathname!=='/api/review'){
    const feed=require('./evidence')
    try{return res.json(await (u.pathname==='/api/evidence'?feed.lookup:feed.candles)(input))}
    catch(e){const name=e.message;return res.status(name==='INPUT'?422:name==='NO_MATCH'?404:503).json({error:['INPUT','NO_MATCH'].includes(name)?name:'UNAVAILABLE'})}
   }
   try{return res.json(await ai.run(input))}
   catch(e){
    const code=['INPUT','OFFLINE','BOUNDARY','BUSY','START','INVALID'].includes(e.message)?e.message:'MODEL'
    return res.status(['INPUT','BOUNDARY'].includes(code)?422:503).json({error:code})
   }
  }
  if(req.method!=='GET')return res.status(405).end()
  if(u.pathname==='/api/status')return res.json({...ai.status(),app:'echo-3.0',version:'3.6'})
  if(u.pathname==='/api/snapshot'){
   req.query=Object.fromEntries(u.searchParams)
   return snapshot(req,res)
  }
  if(u.pathname==='/examples.js'){
   res.setHeader('Content-Type','text/javascript; charset=utf-8')
   return res.end(require('./examples').script())
  }
  if(u.pathname==='/favicon.ico')return res.status(204).end()
  if(!Object.hasOwn(files,u.pathname))return res.status(404).end()
  const file=files[u.pathname]
  res.setHeader('Content-Type',(file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html')+'; charset=utf-8')
  res.end(fs.readFileSync(path.join(__dirname,file)))
 }catch{return res.status(503).json({error:'UNAVAILABLE'})}
})
server.listen(port,'127.0.0.1',()=>{
 if(process.env.ECHO_WARM==='1')ai.warm()
 console.log('小k笔记 3.6   http://127.0.0.1:'+port+'   Ctrl+C to stop')
})
server.on('close',()=>ai.stop())
for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>{ai.stop();server.close();process.exit(0)})
if(process.env.ECHO_AUTOSTOP==='1')setInterval(()=>{if(Date.now()-lastRequest>3600000&&!ai.status().busy){ai.stop();server.close()}},60000).unref()
module.exports=server
