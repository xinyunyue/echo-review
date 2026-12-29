'use strict'
// Self-contained demo. Local inference requires running server.js, intentionally not embedded.
const fs=require('node:fs'),path=require('node:path')
const read=f=>f==='examples.js'?require('./examples').script():fs.readFileSync(path.join(__dirname,f),'utf8')
const html=read('index.html').replace(/<link rel="stylesheet" href="([\w.-]+)">/g,(_,f)=>'<style>'+read(f)+'</style>')
 .replace('<body>','<body><aside style="background:#e4f4ee;text-align:center;padding:8px">单文件体验版 · 教学行情以本地准备情况为准，使用引导问题，不调用大模型或在线查询。</aside>')
 .replace(/<script src="([\w.-]+)"><\/script>/g,(_,f)=>'<script>'+read(f)+'</script>')
fs.writeFileSync(path.join(__dirname,fs.existsSync(path.join(__dirname,'data'))?'Echo-samples.html':'Echo.html'),html)
