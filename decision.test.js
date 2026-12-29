'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const D=require('./decision'),J=require('./journal')
const c=require('./examples').examples()[0]
const item={...c,realTrial:true,demo:true,uid:'a',adj:'不复权'},o={...item.ops[1],uid:'b'}
test('决策时间线按日排序，区分用户记忆、披露标注和行情变化',()=>{
 const v=D.snapshot(item,o,c)
 assert.equal(v.relation,'操作后');assert.match(v.fact,/3 天/)
 assert.deepEqual(v.events.map(x=>x.date),['2024-10-22','2024-10-23','2024-10-23','2024-10-26','2024-10-30'])
 assert.match(v.events.at(-1).text,/-2.26%（非盈亏）/);assert.ok(v.events[3].url)
 assert.doesNotMatch(v.events[3].text,/门槛/)
})
test('同日不假设先后，缺少行情和异常价格不计算收益',()=>{
 const x={...o,published:o.date}
 assert.match(D.snapshot(item,x).fact,/同日/)
 assert.doesNotMatch(JSON.stringify(J.cards(item,x).past),/增长数据/)
 assert.match(D.snapshot({...item,bars:[]},x).unknown,/暂不可比/)
 assert.doesNotMatch(D.snapshot(item,{...x,price:1}).events.at(-1).text,/%/)
})
test('过期、冲突、部分来源、失败不按已知处理',()=>{
 const data={code:item.code,day:o.date,fetched:new Date().toISOString(),from:'2024-10-01',to:'2024-11-15',sourceStatus:[{ok:true}],docs:[{title:'第三季度报告',date:c.at}],metrics:[]}
 const check=(overrides,fail)=>D.snapshot(item,{...o,publicData:{...data,...overrides}},c,fail)
 assert.equal(check({}).issue,'')
 assert.match(check({fetched:'2024-11-15'}).issue,/缓存/)
 assert.match(check({docs:[{...data.docs[0],conflict:'2024-10-25'}]}).issue,/不一致/)
 assert.match(check({sourceStatus:[{ok:true,partial:true}]}).issue,/不完整/)
 assert.match(check({},true).issue,/失败/)
})
test('同标的笔记排除本人当前操作、未来记录、不同证券和模拟混入',()=>{
 const n={doc:'a',op:'x',text:'经验',date:'2024-10-10'}
 const records=[{...item,ops:[{uid:'x',date:n.date},o]}]
 const prior=(x,y)=>D.priorNote([x],records,y,o)
 assert.equal(prior(n,item),n)
 assert.equal(prior(n,{...item,uid:'c',demo:false}),undefined)
 assert.equal(prior(n,{...item,uid:'c',code:'300750'}),undefined)
 assert.equal(prior({...n,date:'2024-11-01'},item),undefined)
 assert.equal(prior({...n,op:o.uid},item),undefined)
})
test('公开构建只启用两条行情和公告接口，网页没有云端推理请求',()=>{
 const files=require('./build-web')()
 assert.deepEqual(Object.keys(files).filter(x=>x.startsWith('api/')).sort(),['api/candles.js','api/evidence.js'])
 assert.doesNotMatch(Object.values(files).join(''),/api\/reflect|ai-gateway|goCloud|AI_GATEWAY_API_KEY/)
})
test('财报更新日期晚于操作时，不能当作当时可得版本',()=>{
 const v=require('./analyst').examine({info:'2024年前三季度归母净利润同比增长15.04%',date:'2024-10-23'},{docs:[],metrics:[{period:'2024-09-30',profit:15.04,date:'2024-10-21',update:'2024-11-01'}]})
 assert.match(v.title,/仅供对照/);assert.match(v.reason,/事后|当时证据/)
})
test('同日另一笔及删除的历史交易不参与笔记复用',()=>{
 const n={doc:'a',op:'x',text:'经验',date:o.date}
 assert.equal(D.priorNote([n],[{...item,ops:[{uid:'x',date:o.date}]}],item,o),undefined)
 assert.equal(D.priorNote([{...n,date:'2024-10-10'}],[item],item,o),undefined)
})
