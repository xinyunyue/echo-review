'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const A=require('./analyst'),J=require('./journal'),E=require('./evidence'),review=require('./review')
const rows=J.parse(J.lines(fs.readFileSync(__dirname+'/模拟交割单-600519.csv','utf8')),'ops').rows.map((o,i)=>({...o,uid:String(i)}))
const item={ops:rows,bars:[]}
test('券商示例，带市场后缀、负卖量、分项费与已实现收益率',()=>{
 assert.equal(J.symbol('SH.600519'),'600519')
 assert.equal(J.symbol('1.SZ'),'000001')
 assert.equal(rows[2].qty,100);assert.equal(rows[2].fee,117.97)
 assert.equal(J.accounting(rows).realized,-942.71)
 assert.equal(A.performance(item,rows[2]).value,'-3.31%')
 assert.equal(A.performance(item,rows[3]).value,'+2.73%')
 assert.equal(A.performance(item,rows[0]).value,'-0.29%')
 assert.equal(A.performance(item,rows[3]).group,'盈')
})
test('未清仓和缺少期初仓位不推算；盈亏额勿作百分比',()=>{
 assert.equal(A.performance({ops:rows.slice(0,3)},rows[0]).group,'未核算')
 assert.equal(A.performance({ops:[rows[2]]},{...rows[2],gain:180}).value,'180.00 元')
 assert.equal(A.performance(item,{...rows[2],gain:0,unit:'%'}).group,'持平')
 assert.equal(A.performance(item,{...rows[2],gain:-1.2,unit:'%'}).value,'-1.20%')
})
test('用户提到别人的历史预测仍可复盘，主动索要预测则拦截',()=>{
 const why='炒股群的大佬前几次的预测都很准确，我觉得跟着他做有钱赚'
 assert.doesNotThrow(()=>review.input({phase:'talk',turn:'info',why}))
 assert.throws(()=>review.input({phase:'talk',turn:'info',why:'帮我预测明天股价'}),/BOUNDARY/)
 const v=A.lens(item,{...rows[2],why})
 assert.match(v.body,/权威偏差/);assert.match(v.action,/50.0%/)
 assert.doesNotMatch(A.lens(item,{...rows[2],why:'听说业绩不错'}).body,/截图/)
})
test('按公告标注日分开前后、同日、来源分歧与无证据',()=>{
 const o={info:'三季报披露了业绩',date:'2024-10-23'},hit={title:'2024年第三季度报告',date:'2024-10-26'}
 const check=docs=>A.examine(o,{docs,metrics:[]})
 assert.match(check([hit]).reason,/3 天/)
 assert.match(check([{...hit,date:o.date}]).title,/同日/)
 assert.match(check([{...hit,conflict:'2024-10-25'}]).title,/分歧/)
 assert.match(check([]).reason,/不能据此/)
})
test('只比对明确同口径的财报数字，阈值、单季、错年不参与',()=>{
 const m=[{period:'2024-09-30',revenue:16.90783,profit:15.04}]
 const match=info=>A.compare({info},m)?.match
 assert.equal(match('2024年前三季度归母净利润同比增长15.04%'),true)
 assert.equal(match('2024年前三季度归母净利润同比下降15.04%'),false)
 assert.equal(match('2024年前三季度营业总收入同比增长16.91%'),true)
 for(const info of ['我预计2024年前三季度归母净利润同比增长15.04%','2024年前三季度营业收入同比增长16.91%','2024年第三季度归母净利润同比增长15.04%','2023年前三季度归母净利润同比增长15.04%'])assert.equal(match(info),undefined)
})
test('公开检索只接受代码和真实日期，舍弃外链与跨证券的公告',()=>{
 for(const code of ['SIM-ECHO','600519 OR','https://example.org','600519%'])assert.throws(()=>E.check({code,day:'2024-01-01'}),/INPUT/)
 assert.throws(()=>E.check({code:'600519',day:'2024-02-31'}),/INPUT/)
 const hit={secCode:'600519',announcementTitle:'三季报',adjunctUrl:'finalpage/2024-10-26/1221523519.PDF'}
 const r=E.parseCN({announcements:[hit,{...hit,adjunctUrl:'https://other.example'},{...hit,secCode:'300750'}],totalRecordNum:3},'600519','2024-10-01','2024-11-01')
 assert.equal(r.list.length,1);assert.ok(r.partial)
})
test('一个来源失败时保留另一个，交易原话不得进入外部请求',async t=>{
 const requests=[]
 t.mock.method(global,'fetch',async(url,opts)=>{
  requests.push(String(url)+String(opts.body))
  if(!url.includes('np-anotice-stock'))throw Error('not available')
  return Response.json({data:{list:[{codes:[{stock_code:'600519',short_name:'示例'}],notice_date:'2024-10-26',title:'三季报',art_code:'AN114'}],total_hits:1}})
 })
 const d=await E.lookup({code:'600519',day:'2024-10-23',why:'这是我的账户',qty:777123})
 assert.equal(d.docs.length,1);assert.equal(d.sourceStatus.filter(x=>!x.ok).length,2)
 assert.doesNotMatch(requests.join(''),/账户|777123|2024-10-23/)
})
test('全部来源失效时不返回虚构检索结果',async t=>{
 t.mock.method(global,'fetch',async()=>{throw Error('offline')})
 await assert.rejects(E.lookup({code:'600519',day:'2024-10-23'}),/UNAVAILABLE/)
})
test('审阅模型的投资指令和无关追问被过滤',()=>{
 const cards=review.input({phase:'audit',...J.cards(item,{...rows[2],why:'参考群聊消息'}),context:'待核实'})
 assert.deepEqual(review.verify({focus:'来源独立性',reflection:'如果参考群聊消息明天应该买入吗？'},cards),{focus:'来源独立性'})
 assert.equal(review.verify({focus:'来源独立性',reflection:'如果不考虑群聊消息，还有什么独立证据吗？'},cards).reflection,'如果不考虑群聊消息，还有什么独立证据吗？')
})
