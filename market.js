'use strict'
const fs=require('node:fs'),path=require('node:path')
const catalog={
 C:{name:'贵州茅台',ticker:'sh600519',sector:'sz399997',sectorName:'中证白酒',
 dates:['2024-10-10','2024-10-23','2024-11-07'],at:'2024-10-26',pdf:'1221523519',
 plan:'等三季报披露，确认单季营业收入同比增长超过 10% 后再加仓。',
 memory:'我记得在加仓前，已经看到了三季报里的营收增长数据。',
 report:'第三季度营业收入同比增长 15.29%，超过原笔记中的 10% 门槛。',page:1,
 claim:'后来披露的数字符合预期，但这份报告的标注日晚于加仓。'},
 D:{name:'东方财富',ticker:'sz300059',sector:'sz399975',sectorName:'证券公司',
 dates:['2024-09-24','2024-10-08','2024-11-07'],at:'2024-10-26',pdf:'1221523945',
 plan:'等三季报确认单季营业总收入同比转正，再评估是否加仓。',
 memory:'我记得当时市场成交活跃，便觉得三季度收入肯定已经转正。',
 report:'第三季度营业总收入同比下降 13.86%，归母净利润同比增长 0.09%。营业总收入不含证券业务的投资收益和公允价值变动损益。',page:1,
 claim:'当季营业总收入同比没有转正。股价表现不能代替这一指标。'},
 E:{name:'宁德时代',ticker:'sz300750',sector:'sz399976',sectorName:'中证新能源汽车',
 dates:['2024-10-09','2024-10-22','2024-10-31'],at:'2024-10-19',pdf:'1221432744',
 plan:'三季报发布后，核对单季归母净利润同比是否增长超过 20%，再考虑加仓。',
 memory:'当时注意到利润增速，但没有记录收入和利润的变化是否一致。',
 report:'第三季度归母净利润同比增长 25.97%，同期营业收入同比下降 12.48%。',page:1,
 claim:'报告日期早于加仓，利润增速达到笔记门槛。营业收入与利润变化方向相反，值得分别核对。'}
}
const symbols=[...new Set(['sh000300',...Object.values(catalog).flatMap(c=>[c.ticker,c.sector])])]
function validate(d,symbol){
 if(d.symbol!==symbol||!Array.isArray(d.rows)||d.rows.length!==65||d.rows[0][0]!=='2024-08-01'||d.rows.at(-1)[0]!=='2024-11-08')throw Error('日线样本不完整 '+symbol)
 const url=new URL(d.source)
 if(url.origin!=='https://web.ifzq.gtimg.cn'||!url.searchParams.get('param')?.startsWith(symbol+',day,'))throw Error('来源不匹配')
 let last=''
 return d.rows.map(row=>{
   const [date,...v]=row,[open,close,high,low,vol]=v.map(Number)
   if(!/^2024-\d\d-\d\d$/.test(date)||date<=last||v.length!==5||v.some(n=>n==null||n===''||!Number.isFinite(+n))||low<=0||low>Math.min(open,close)||high<Math.max(open,close)||vol<0)throw Error('日线异常 '+symbol+' '+date)
   last=date
   return {date,open,close,high,low,vol}
 })
}
function loadMarket(dir=path.join(__dirname,'data')){
 const feeds={}
 for (const s of symbols){
  const file=JSON.parse(fs.readFileSync(path.join(dir,s+'.json'),'utf8').replace(/^\uFEFF/,''))
  const bars=validate(file,s)
  if(feeds.sh000300&&bars.some((b,i)=>b.date!==feeds.sh000300.bars[i].date))throw Error('交易日期不一致 '+s)
  const feed=feeds[s]={bars,symbol:s,source:file.source,fetched:file.fetched}
  if(Object.values(catalog).some(meta=>meta.ticker===s)){
   const check=JSON.parse(fs.readFileSync(path.join(dir,'verify-'+s.slice(2)+'.json'),'utf8'))
   if(new URL(check.url).origin!=='https://q.stock.sohu.com'||check.rows.length!==29)throw Error('复核材料不完整')
   feed.secondary=check.url
   const expected=bars.filter(b=>b.date>='2024-09-24')
   check.rows.forEach(([d,o,c,h,l,v],i)=>{
    const b=expected[i]
    if(!b||b.date!==d||![o,c,h,l,v].every(Number.isFinite)||v<0)throw Error('复核日期或字段异常')
    if(b.open!==o||b.close!==c||b.high!==h||b.low!==l)throw Error('价位冲突，停止载入 '+d)
    b.checked=true
    if(v!==b.vol)b.otherVolume=v
   })
  }
 }
 return feeds
}
let feeds
function marketCase(id,stage){
 const meta=catalog[id];if(!Object.hasOwn(catalog,id)||![0,1,2].includes(stage))return null
 feeds??=loadMarket()
 const {name,ticker,sector,sectorName,dates,at,plan}=meta
 const cutoff=dates[stage],history=feeds[ticker].bars.filter(b=>b.date<=cutoff)
 const bars=history.map((b,i)=>({...b,index:feeds.sh000300.bars[i].close,sector:feeds[sector].bars[i].close}))
 const p=dates.slice(0,stage+1).map(d=>bars.find(b=>b.date===d).close)
 const c={id,name,ticker,plan,secondary:feeds[ticker].secondary,cutoff,sectorName,bars,p,buy:dates[0],heat:null,
   sources:[ticker,'sh000300',sector].map((s,i)=>({name:[name,'沪深300',sectorName][i],symbol:s,source:feeds[s].source,fetched:feeds[s].fetched}))}
 if(stage>=1)Object.assign(c,{day:dates[1],time:dates[1]+'T15:00'})
 if(stage===2)Object.assign(c,{sell:dates[2],memory:meta.memory,claim:meta.claim})
 if(at<cutoff)Object.assign(c,{at,report:meta.report,url:'https://static.cninfo.com.cn/finalpage/'+at+'/'+meta.pdf+'.PDF#page='+meta.page})
 return c
}
module.exports={marketCase,loadMarket,validate,catalog,symbols}
