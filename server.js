const http=require('node:http'),fs=require('node:fs'),snapshot=require('./snapshot')
const files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/core.js':'core.js','/app.js':'app.js'}
module.exports=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost')
 if(u.pathname==='/api/snapshot'){
   req.query=Object.fromEntries(u.searchParams)
   res.status=n=>{res.statusCode=n;return res}
   res.json=v=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(v))}
   return snapshot(req,res)
 }
 if(!Object.hasOwn(files,u.pathname)){res.writeHead(404);return res.end()}
 const file=files[u.pathname]
 res.setHeader('Content-Type',file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html')
 res.end(fs.readFileSync(__dirname+'/'+file))
}).listen(process.env.PORT||4176,'127.0.0.1',()=>console.log('Echo ready'))
