'use strict'
// Public OHLC and dated filings, with explicitly fictional decisions and answers.
const {marketCase}=require('./market')
const stories=[
 ['C','披露时间','加仓时，三季报已经发布了吗？','我以为三季报已经披露，原计划的条件满足了。'],
 ['D','股价与业绩','股价上涨，能说明当季收入也增长了吗？','看到成交活跃、股价上涨，我就把它当成收入转好的证据，提前加了仓。'],
 ['E','利润与收入','利润增长时，收入也在增长吗？','我只看了三季报里的利润增速，就认定公司的收入也在增长。']
]
function examples(){
 return stories.map(([id,topic,question,why])=>{
  const c=marketCase(id,2)
  const ops=[c.buy,c.day,c.sell].map((date,i)=>({date,time:'15:00',side:['买入','加仓','清仓'][i],price:c.p[i],qty:i===2?200:100,fee:null,unit:'元',gain:null,file:'模拟成交',
   ...(i===1?{why,info:c.memory,hyp:c.plan,later:c.report}:{})}))
  return {name:c.name,code:c.ticker.slice(2),topic,question,day:c.day,at:c.at,claim:c.claim,report:c.report,ops,
   bars:c.bars.map(({date,open,close,high,low,vol})=>({date,open,close,high,low,vol})),source:c.sources[0].source,url:c.url}
 })
}
function tradeSamples(){
 return require('./data/trades-2025.json').map(({rows,plan,...meta})=>{
  const bars=rows.map(([date,open,close,high,low,vol])=>({date,open,close,high,low,vol}))
  const ops=plan.map(([day,side,qty,why,info='',hyp='',later=''])=>{
   const date='2025-'+day,price=bars.find(b=>b.date===date).close
   return {date,time:'15:00',price,side,qty,fee:5,gain:null,unit:'元',why,info,hyp,later,file:'模拟成交 · 每笔费用 5 元'}
  })
  return {...meta,bars,ops,practice:true}
 })
}
function script(){
 try { return compiled() } catch {
  return "const realCases=[],tradeCases=[];"
 }
}
function compiled(){
 const literal=rows=>JSON.stringify(rows).replace(/</g,'\\u003c')
 return 'const realCases='+literal(examples())+';\nconst tradeCases='+literal(tradeSamples())+';\n'
}
module.exports={examples,script,tradeSamples,compiled}
