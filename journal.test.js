'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const J=require('./journal'),review=require('./review'),core=require('./core')
const csv='日期,开盘,最高,最低,收盘,成交量(手)\n20240604,10,11,9,10.5,"1,000"\n2024年6月3日,9,10,9,10,800'
const bars=J.parse(J.lines(csv)).rows
const op={uid:'a',date:'2024-06-03',side:'买入',price:9,qty:100,gain:0,info:'原文',published:'2024-06-04',later:'事后结果'}
const h={bars,ops:[op],adj:'不复权',image:'not-for-model'}
test('日线逆序与中文日期、带引号千分位和 Excel 序列',()=>{
 assert.equal(bars[1].vol,1000);assert.equal(bars[0].date,'2024-06-03')
 assert.equal(J.day(45292),'2024-01-01')
 assert.equal(J.day('2024-02-30'),'')
})
test('拒绝重复日、非法高低与多标的',()=>{
 assert.throws(()=>J.parse(J.lines(csv+'\n20240604,9,10,8,9,800')),/重复/)
 assert.throws(()=>J.parse(J.lines(csv.replace('10,11','10,8'))),/高低/)
 assert.throws(()=>J.parse(J.lines('代码,日期,开,高,低,收\n1,20240603,9,10,9,10\n2,20240604,9,10,9,10')),/多个/)
})
test('交割记录表格、日期时间及盈亏率',()=>{
 const r=J.parse(J.lines('成交日期\t成交时间\t买卖方向\t成交数量\t成交价格\t盈亏\n20240603\t93520\t证券买入\t200\t9\t-1.25%'),'ops').rows[0]
 assert.deepEqual([r.time,r.side,r.qty,r.price,r.gain,r.unit],['09:35','买入',200,9,-1.25,'%'])
 assert.throws(()=>J.validate({...r,date:'2024-06-05'},h),/不在/)
 assert.throws(()=>J.validate({...r,price:-1}),/价格/)
})
test('移动成本含费用，部分卖出与自报盈亏不混算',()=>{
 const a=J.accounting([{...op,fee:5},{...op,price:11,side:'加仓',fee:5},{...op,side:'卖出',price:12,fee:5,gain:-9}])
 assert.equal(a.realized,190);assert.equal(a.qty,100)
 assert.ok(J.accounting([{...op,side:'清仓'}]).invalid)
 assert.ok(J.accounting([{...op,qty:null}]).invalid)
})
test('持有与截图不补造成交，复权不能混算',()=>{
 assert.equal(J.facts({...h,bars:[]},op).prices.length,0)
 assert.equal(J.facts(h,{...op,side:'观望'}).base,10)
 assert.equal(J.facts({...h,adj:'前复权'},op).base,10)
 assert.equal(J.facts(h,op).base,9)
 assert.equal(J.facts(h,op).prior,undefined)
})
test('模型第一轮排除后续、图像、自报盈亏与晚到原文',()=>{
 const a=J.cards(h,op)
 assert.equal(a.later.outcome,'自报持平')
 const input=review.input({...a,phase:'past',image:h.image})
 assert.doesNotMatch(JSON.stringify(input),/后续|原文|事后结果|自报持平|not-for-model/)
 assert.match(input.material.past.evidence,/晚于/)
 assert.match(J.facts(h,{...op,published:op.date}).evidence,/先后未知/)
})
test('同指标门槛比较与日期差可复算',()=>{
 const r=J.finding(h,{...op,hyp:'营收同比增长超过10%',later:'营收同比增长 15.29%'})
 assert.match(r,/前 1 天/);assert.match(r,/5.29 个百分点/)
 assert.doesNotMatch(J.finding(h,{...op,hyp:'营收同比增长超过10%',later:'销量同比增长 15.29%'}),/百分点/)
})
test('拒绝未来建议和无关输出，保留确定的核对项',()=>{
 const a=J.cards(h,op)
 assert.throws(()=>review.input({...a,phase:'later',later:{...a.later,note:'帮我下单'}}),/BOUNDARY/)
 const x=review.input({...a,phase:'past'})
 assert.throws(()=>review.verify({},x),/INVALID/)
 const out=review.verify({information:'正式材料',hypothesis:'经营数据',behavior:'价格触发',question:'建议立即买入吗？'},x)
 assert.equal(out.beforeQuestion,undefined)
 assert.match(out.information,/更晚/)
})
test('个人加仓缺成本不触发跌幅规则',()=>{
 const rule=core.parse('加仓时相对建仓价跌幅达到 5%')
 assert.equal(core.check(rule,{p:[null,10]}).hit,null)
})
