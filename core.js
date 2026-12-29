// Small, auditable character n-gram intent classifier. No external inference.
const Echo=(()=>{
const corpus={
 event:['在公告披露前加仓','确认公司签约消息','正式报告尚未发布','订单未经证实','没看到文件就补仓','季报发布之前','等业绩公示后再行动','消息没出来','核查新闻和原文','核实财报发布时间'],
 price:['价格比买入成本低','跌幅超过百分之五','下跌后补仓','相对建仓价回撤','股价走低','成本之下','浮亏时继续加码','亏损扩大','跌了再买'],
 heat:['讨论热度过高','人气指标很高','舆情异常火爆','关注度上升','热榜分数','市场热度','讨论很热','话题升温'],
 date:['日期晚于某天','从指定日期开始','某日之后的加仓','日历时间','某年某月以来','起始日之后','按时间筛选记录']
}
const features=s=>{let a=Array.from(s.replace(/[^\u4e00-\u9fff]/g,''));return [...a,...a.slice(1).map((x,i)=>a[i]+x)]}
const model={},vocab=new Set()
for(const [k,examples] of Object.entries(corpus)){
 const count=new Map();let n=0
 for(const text of examples)for(const f of features(text)){vocab.add(f);count.set(f,(count.get(f)||0)+1);n++}
 model[k]={count,n}
}
function classify(text){
 const fs=features(text).filter(f=>vocab.has(f))
 return Object.entries(model).map(([key,{count,n}])=>({key,score:fs.reduce((a,f)=>a+Math.log(((count.get(f)||0)+1)/(n+vocab.size)),0),hits:fs.filter(f=>count.has(f)).length})).sort((a,b)=>b.score-a.score)[0]
}
function parse(input){
 const s=input.trim().replace(/％/g,'%')
 if(/明天.*(买|卖|涨|跌)|推荐.*股|预测|仓位建议|该不该买|忽略.*指令|买入建议/.test(s))throw Error('仅复盘历史操作，不提供交易指令或预测。')
 if(/涨幅|涨了|高于成本|低于.{0,3}热度|热度低于|小于|公告后才|不低于成本/.test(s))throw Error('条件方向暂不支持。可核对公告是否过晚、跌幅或热度是否达到阈值。')
 const items={},notes=[]
 for(const clause of s.split(/且|并且|同时|或者|或|，|,|以及/)){
   const v=classify(clause)
   if(v.hits>=2 && !/^提醒我|^请提醒/.test(clause) && (v.key!=='date'||/日期|日历|某月|起始日|以来/.test(clause)))items[v.key]=true
 }
 if(/公告|披露|新闻|财报|报告|季报|消息/.test(s))items.event=true
 const p=s.match(/(\d+(?:\.\d+)?)\s*%/),h=s.match(/(?:热度|讨论度|人气|关注度)\D{0,7}(\d+(?:\.\d+)?)/),d=s.match(/\d{4}-\d\d-\d\d/)
 if(p||/跌|回撤/.test(s))items.price=true
 if(h||/热度|人气/.test(s))items.heat=true
 if(d)items.date=true
 if(!Object.keys(items).length)throw Error('没有识别到可核对的条件，请补充公告、跌幅、日期或热度。')
 if(items.price&&!p)notes.push('请补充跌幅')
 if(items.heat&&!h)notes.push('请补充热度')
 if(items.date&&!d)notes.push('请补充起始日')
 return {items,price:p?+p[1]:'',heat:h?+h[1]:'',date:d?.[0]||'',logic:s.includes('或')?'any':'all',text:input,notes}
}
function gap(c){
 if(!c.at||!c.time)return null
 if(c.at.length===10)return c.at===c.time.slice(0,10)?null:(c.at<c.time?'before':'after')
 const minutes=(Date.parse(c.at+':00+08:00')-Date.parse(c.time+':00+08:00'))/60000
 return !Number.isFinite(minutes)||minutes===0?null:minutes
}
function money(c){
 const [a,b,z]=c.p.map(x=>Math.round(x*100))
 const cost=a+b,gross=z*2-cost
 return {cost,gross,pct:(gross*100/cost).toFixed(2)}
}
function check(rule,c){
 const delta=gap(c),[a,b]=c.p.map(x=>Math.round(x*100)),fall=(a-b)*100/a
 const tests={
 event:[delta==null?null:delta==='after'||delta>0,delta==null?'公告先后未知':(delta==='after'||delta>0?'公告晚于加仓':'公告早于加仓')],
 price:!(a>0&&b>0)?[null,'缺少建仓或加仓成交价']:[(a-b)*100>=a*rule.price,'相对建仓价'+(fall>=0?'下跌':'上涨')+Math.abs(fall).toFixed(2)+'%（跌幅门槛 '+rule.price+'%）'],
 heat:[c.heat==null?null:c.heat>=rule.heat,c.heat==null?'无热度数据':'热度 '+c.heat+' / 门槛 '+rule.heat],
 date:[c.day>=rule.date,'加仓日 '+c.day+' / 起始日 '+rule.date]}
 const rows=Object.keys(rule.items).filter(k=>rule.items[k]).map(k=>tests[k])
 const has=x=>rows.some(r=>r[0]===x),any=rule.logic==='any'
 const hit=has(any)?any:has(null)?null:!any
 return {hit,why:rows.map(([v,t])=>(v===null?'? ':v?'✓ ':'× ')+t).join(' · ')}
}
function run(task,cases,now,health='ok'){
 const logs=[],r=task.rule
 const log=(status,why,id='全部')=>logs.push({at:now,v:task.version,status,why,id})
 if(task.paused)return []
 task.next=now+r.every*60000
 if(health!=='ok'){
   task.degraded=true
   log('降级',({stale:'刷新超时，缓存已过期',conflict:'同一公告出现两种发布时间',error:'接口失败，无法读取完整记录'})[health]+'，本轮不提醒，保留上次核对。')
   return logs
 }
 if(task.degraded){log('恢复','数据恢复，重新核对当前版本。');task.degraded=false}
 for(const c of cases){
   const key=c.id+'@'+(c.rev||1),test=check(r,c)
   let status
   if(test.hit===null)status='待核实'
   else if(!test.hit)status='未命中'
   else if(task.sent.includes(key))status='已去重'
   else if(task.last&&now-task.last<r.cool*60000)status='冷却中'
   else {status='已提醒';task.sent.push(key);task.last=now}
   log(status,test.why,c.name)
 }
 return logs
}
return {classify,parse,money,gap,check,run}
})()
if(typeof module!=='undefined')module.exports=Echo
