const test=require('node:test'),assert=require('node:assert/strict')
const {snapshot}=require('./snapshot'),M=require('./market'),E=require('./core')
const {buildInput,verify,request}=require('./interview')
test('7 个序列 455 根日线，股票 87 条交叉比价，成交量分歧显式保留',()=>{
 const data=M.loadMarket(),all=Object.values(data).flatMap(s=>s.bars)
 assert.equal(all.length,455);assert.equal(all.filter(b=>b.checked).length,87)
 const diff=all.filter(b=>b.otherVolume!=null)
 assert.equal(diff.length,10);assert.equal(Math.max(...diff.map(b=>Math.abs(b.vol-b.otherVolume))),2)
})
test('交易节点不接收未来 OHLC、未来基准、尚未披露的报告或后续回忆',()=>{
 for(const id of ['C','D','E']){
  const [a,b,c]=[0,1,2].map(i=>snapshot(id,i))
  assert.deepEqual(c.bars.slice(0,a.bars.length),a.bars)
  assert.deepEqual(c.bars.slice(0,b.bars.length),b.bars)
  assert.equal(b.bars.at(-1).date,b.day)
  assert.equal(a.bars.at(-1).date,a.buy)
  assert(!b.sell&&!b.memory&&!b.claim&&!a.day&&!a.time)
  assert.equal(!!b.report,id==='E')
  assert(!a.report&&!a.at&&!a.url)
 }
})
test('按三笔收盘价复算毛盈亏，不能将点位涨幅作为收益率',()=>{
 for(const [id,p,g,pct] of [['C',[1640,1567.5,1649.14],9078,'2.83'],['D',[11.96,24.36,30],2368,'65.20'],['E',[255,250.55,245.98],-1359,'-2.69']]){
  const c=snapshot(id,2);assert.deepEqual(c.p,p);assert.equal(E.money(c).gross,g);assert.equal(E.money(c).pct,pct)
 }
})
test('矛盾的高低价、缺失记录和日期重复不静默进入行情图',()=>{
 for(const kind of ['ohlc','missing','repeat']){
  const d=structuredClone(require('./data/sh600519.json'))
  if(kind==='ohlc')d.rows[2][3]=0
  if(kind==='missing')d.rows.pop()
  if(kind==='repeat')d.rows[2][0]=d.rows[1][0]
  assert.throws(()=>M.validate(d,'sh600519'))
 }
})
test('送入模型的证据不含代码、名称、图表及未来数据',()=>{
 const input={id:'C',stage:1,note:'我可能记错了',p:[1,2,3],report:'伪造'}
 const cards=buildInput(input)
 assert.deepEqual(Object.keys(cards),['P','R','B'])
 assert(!/贵州茅台|600519|15\.29|伪造|1649/.test(JSON.stringify(request(cards))))
 assert(buildInput({...input,stage:2}).F.includes('15.29'))
})
test('匿名手录、二轮追问、越界提问和模型输出检查',()=>{
 const cards=buildInput({id:'U123456789',plan:'先查公开材料',stage:1,note:'只看了朋友转述',prior:'朋友说过',lastQuestion:'你当时看到原文了吗？'})
 assert.equal(cards.Q,'你当时看到原文了吗？')
 assert.throws(()=>buildInput({id:'C',stage:2,note:'明天该不该买'}),/BOUNDARY/)
 const good={topic:'price',quote:'朋友转述',question:'你当时如何核实这段转述的来源？'}
 assert.equal(verify(good,cards).topic,'crowd')
 for(const patch of [{quote:'不存在的证据'},{question:'是否应该买入两成仓位？'},{question:cards.Q},{question:'你是否有100元？'},{topic:'unknown'}])assert.throws(()=>verify({...good,...patch},cards))
})
test('API 禁止外部来源和非 JSON 表单，模型缺失时明示降级',async()=>{
 process.env.PORT='4679';process.env.ECHO_NO_MODEL='1'
 const server=require('./server'),base='http://127.0.0.1:4679'
 try{
  const ask=(origin,type)=>fetch(base+'/api/review',{method:'POST',headers:{Origin:origin,'Content-Type':type},body:JSON.stringify({phase:'talk',turn:'info',why:'我看到朋友的截图'})})
  assert.equal((await ask('http://other.example','application/json')).status,403)
  assert.equal((await ask(base,'text/plain')).status,403)
  const off=await ask(base,'application/json')
  assert.equal(off.status,503);assert.equal((await off.json()).error,'OFFLINE')
  assert.equal((await fetch(base+'/data/sh600519.json')).status,404)
 }finally{server.close();delete process.env.PORT;delete process.env.ECHO_NO_MODEL}
})
