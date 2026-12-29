'use strict'
// Small deployment allowlist. It never includes the desktop service, user records or model binaries.
const fs=require('node:fs'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
function bundle(){
 const out={}
 const base=read('index.html')
 const script=base.replace('<script src="desk.js">','<script src="web-runtime.js"></script><script src="desk.js">')
 out['public/index.html']=script.replace('</head>','<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"></head>')
 for(const [,file] of base.matchAll(/(?:href|src)="([\w.-]+\.(?:js|css))"/g)){
  if(file==='examples.js')out['public/'+file]=require('./examples').script()
  else out['public/'+file]=read(file)
 }
 const wrap=s=>'(()=>{\n'+s.replace('module.exports=','return ')+'\n})()'
 const talk=wrap(read('talk.js'))
 const review=wrap(read('review.js').replace("require('./talk')",talk))
 out['public/web-runtime.js']='const WebPrompts='+review+';\nconst exampleInsights='+read('example-insights.json')+';\n'+read('web-runtime.js')
 for(const file of ['journal.js','evidence.js','public-query.js'])out['lib/'+file]=read(file)
 out['api/evidence.js']="module.exports=require('../lib/public-query')('lookup')\n"
 out['api/candles.js']="module.exports=require('../lib/public-query')('candles')\n"
 out['vercel.json']=JSON.stringify({framework:null,headers:[{source:'/(.*)',headers:[
  {key:'Content-Security-Policy',value:"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'"},
  {key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'no-referrer'},
  {key:'X-Robots-Tag',value:'noindex, nofollow'}]}],functions:{'api/*.js':{maxDuration:30}}})
 return out
}
module.exports=bundle
if(require.main===module)process.stdout.write(JSON.stringify(bundle()))
