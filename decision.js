'use strict'
const Decision=(()=>{
 const J=typeof Journal==='undefined'?require('./journal'):Journal
 const A=typeof Analyst==='undefined'?require('./analyst'):Analyst
 const timing=(d,day)=>!d?'日期未知':d<day?'操作前':d>day?'操作后':'同日，先后未知'
 const ageLimit=24*3600*1000
 function warning(data,day,now=Date.now()){
  if(!data)return ''
  const t=Date.parse(data.fetched)
  if(!Number.isFinite(t)||t>now+60000||now-t>ageLimit)return '缓存超过一天或查询时间异常，请重新核验。'
  if(!(data.from<=day&&day<=data.to))return '查询区间未覆盖操作日。'
  if(!data.sourceStatus?.length||data.sourceStatus.some(s=>!s.ok||s.partial))return '部分来源缺失或返回不完整。'
  return ''
 }
 function snapshot(item,o,example,failed=false){
  const f=J.facts(item,o),data=o.publicData?.code===item.code&&o.publicData.day===o.date?o.publicData:null
  const r=data?A.examine(o,data):null
  const sample=example&&item.realTrial&&item.code===example.code&&example.day===o.date&&o.side==='加仓'&&example.at?example:null
  const hit=r?.hit
  const conflict=hit?.conflict||!!(sample&&hit&&sample.at!==hit.date)
  const issue=failed?'本次查询失败，已有资料仅供参考。':conflict?'相关公告日期不一致，请查阅各份原文。':warning(data,o.date)
  const event=sample?{title:'三季报 · 第 1 页',date:sample.at,url:sample.url,source:'内置摘录',text:sample.report.replace(/，超过原笔记中的.*$/,'。')}:hit
  const events=[]
  const add=(date,label,text,url,source)=>events.push({date,label,text,url,source})
  const market=(item.file||'日线')+' · '+(item.adj||'复权未知')
  if(f.prior)add(f.prior.date,'操作前 · 最近一根日线','收盘 '+f.prior.close+' 元',item.marketUrl||item.source,market)
  if(o.published)add(o.published,'材料 · '+timing(o.published,o.date),'用户填写的发布日期，未核实阅读时间。')
  if(event)add(event.date,'公告标注日 · '+(conflict?'日期有分歧':timing(event.date,o.date)),event.text||event.title,event.url,event.source+' · '+(sample?event.title:'相关标题'))
  const trade=o.side+(o.qty&&!J.passive(o)?' '+o.qty+' 股':'')+(o.price&&!J.passive(o)?' × '+o.price+' 元':'')
  if(o.hyp||o.info)add(o.date,'回忆 · 未独立验证',[(o.info?'当时听到或看到：'+o.info:''),(o.hyp?'原先预期：'+o.hyp:'')].filter(Boolean).join('　'))
  add(o.date,'操作 '+(o.time||'时间未录入'),trade+(o.why?'。'+o.why:''),null,(item.demo?'模拟成交':o.file||'操作记录')+(o.why?' · 理由来自回忆':''))
  const mark=f.prices.find(p=>p.n===5)||f.prices.at(-1)
  const unpriced=f.outside||(!f.same&&f.exact)||!['不复权','前复权','后复权'].includes(item.adj)
  if(mark)add(mark.date,'操作后 · 第 '+mark.n+' 根日线','收盘 '+mark.close+' 元'+(unpriced?'，价格口径待核实':'，较'+(f.exact?'成交价':'操作日收盘')+' '+f.base+' 元变化 '+A.pct(mark.pct)+'（非盈亏）'),item.marketUrl||item.source,market)
  const day=event?.date||o.published
  const gap=day?Math.round((Date.parse(day)-Date.parse(o.date))/86400000):null
  let fact=day?(event?'相关公告标注日':'填写的材料日期')+(gap===0?'与操作同日。':(gap>0?'晚于':'早于')+'操作 '+Math.abs(gap)+' 天。'):trade+'。尚无可对照的公开事件日期。'
  if(conflict)fact='不同来源给出的日期不一致，暂不判断先后。'
  let unknown=issue||(gap===0?'缺少精确发布时间，无法确定操作时是否已公开。':gap>0?'这份材料不能证明当时已知，也无法排除更早的其他来源。':day?'公开日期无法证明你当时读过原文。':'缺少带日期的材料，无法验证消息当时是否可得。')
  if(f.outside)unknown+=' 成交价超出当天高低价，请核对复权方式和成交记录。'
  if(unpriced&&mark&&!f.outside)unknown+=' 日线或复权口径不完整，未计算涨跌幅。'
  if(!f.prior||!mark)unknown+=' '+(!f.prior?'缺少此前日线。':'')+(!mark?'后续价格变化暂不可比。':'')
  if(r?.num&&(!r.num.r.update||r.num.r.update>o.date))unknown+=' 当前报表可能含事后修订。'
  return {fact,unknown,events:events.sort((a,b)=>a.date.localeCompare(b.date)),relation:issue?'资料待核实':timing(day,o.date),issue}
 }
 function priorNote(notes,records,item,o){
  return notes.filter(n=>n.op&&n.op!==o.uid&&n.text&&records.some(r=>r.uid===n.doc&&
   !!r.demo===!!item.demo&&(r.uid===item.uid||A.supported(item.code)&&r.code===item.code)&&
   r.ops.some(v=>v.uid===n.op&&v.date===n.date&&v.date<o.date)))
   .sort((a,b)=>b.date.localeCompare(a.date)||b.updated-a.updated)[0]
 }
 return {snapshot,priorNote,warning,timing}
})()
if(typeof module!=='undefined')module.exports=Decision
