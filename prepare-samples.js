'use strict'
// Optional local sample builder. Keep vendor responses out of source control.
const fs=require('node:fs'),path=require('node:path')
const sources=require('./sources.json'), {loadMarket,validate}=require('./market')
async function read(url,host){
 if(new URL(url).origin!=='https://'+host)throw Error('来源无效')
 for(let attempt=0;attempt<3;attempt++){
 const res=await fetch(url,{signal:AbortSignal.timeout(16000),redirect:'error',headers:{'User-Agent':'Mozilla/5.0'}})
 if(attempt<2&&[502,503,504].includes(res.status)){await new Promise(done=>setTimeout(done,1500*(attempt+1)));continue}
 if(!res.ok)throw Error(host+' HTTP '+res.status)
 return res.json()
 }
}
async function quote(source,symbol,from,to){
 const raw=await read(source,'web.ifzq.gtimg.cn')
 const rows=raw.data?.[symbol]?.day
 if(!Array.isArray(rows))throw Error(symbol+' 缺少不复权日线')
 return rows.filter(r=>r[0]>=from&&r[0]<=to).map(r=>r.slice(0,6))
}
async function verify(url,code,from){
 const [raw]=await read(url,'q.stock.sohu.com')
 if(raw?.code!=='cn_'+code||!Array.isArray(raw.hq))throw Error(code+' 缺少复核数据')
 return raw.hq.filter(r=>r[0]>=from).map(([date,o,c,,,l,h,v])=>[date,+o,+c,+h,+l,+v]).sort((a,b)=>a[0].localeCompare(b[0]))
}
async function prepare(){
 const dir=path.join(__dirname,'data')
 if(fs.existsSync(dir))throw Error('已有 data 目录。请先将旧数据移到仓库外备份，再准备新样例。')
 const stage=fs.mkdtempSync(path.join(__dirname,'.samples-'))
 const save=(name,d)=>fs.writeFileSync(path.join(stage,name),JSON.stringify(d))
 for(const meta of sources.quotes){
  const {symbol,source}=meta
  console.log('日线',symbol)
  const rows=await quote(source,symbol,'2024-08-01','2024-11-08')
  validate({...meta,rows},symbol)
  save(symbol+'.json',{...meta,fetched:new Date().toISOString(),rows})
 }
 for(const {file,url} of sources.verify){
  const code=file.match(/^verify-(\d{6})\.json$/)?.[1]
  if(!code)throw Error('复核文件名无效')
  console.log('复核',code)
  save(file,{url,rows:await verify(url,code,'2024-09-24')})
 }
 loadMarket(stage)
 const trades=[]
 for(const meta of sources.cases){
  const {source,secondary,code}=meta
  console.log('模拟交割单',code)
  const raw=await quote(source,(code[0]==='6'?'sh':'sz')+code,'2025-08-01','2025-09-30')
  const rows=raw.map(([day,...nums])=>[day,...nums.map(Number)])
  const ref=await verify(secondary,code,'2025-08-01')
  if(rows.length!==43||ref.length!==43)throw Error(code+' 缺少日线')
  const differences=[]
  rows.forEach(([d,o,c,h,l,v],i)=>{
   if((i&&d<=rows[i-1][0])||![o,c,h,l,v,ref[i][5]].every(Number.isFinite)||v<0||l<=0||h<Math.max(o,c)||l>Math.min(o,c)||[d,o,c,h,l].some((x,j)=>x!==ref[i][j]))throw Error(code+' 行情异常或冲突 '+d)
   if(v!==ref[i][5])differences.push(d)
  })
  trades.push({...meta,rows,differences})
 }
 save('trades-2025.json',trades)
 fs.renameSync(stage,dir)
 console.log('已生成本地教学数据。重启服务即可使用。')
}
prepare().catch(e=>{console.error('样例准备中止，未覆盖原始数据。',e.message,e.cause?.message||'');process.exitCode=1})

