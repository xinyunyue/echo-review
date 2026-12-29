'use strict'
// Fictional case files. The browser and downloadable CSVs use the same deterministic records.
const practice=(()=>{
 const days=[]
 for(let d=Date.UTC(2025,6,1);d<=Date.UTC(2025,7,29);d+=86400000){
  const t=new Date(d)
  if(t.getUTCDay()%6)days.push(t.toISOString().slice(0,10))
 }
 function group(code,name,question,focus,points,transactions){
  let seed=7300+code
  function noise(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const round=n=>Math.round(n*100)/100
  const ops=transactions.map(([day,time,side,price,qty,fee,gain,why,info,hyp,later])=>({
   date:'2025-'+day,time,side,price,qty,fee,gain,unit:'元',why,info,hyp,later
  }))
  const targets=points.map(([d,v])=>[days.indexOf('2025-'+d),v])
  let last=points[0][1]
  const bars=days.map((date,i)=>{
   const j=targets.findIndex(([x])=>x>=i)
   const [end,b]=targets[j],[start,a]=targets[Math.max(0,j-1)]
   const close=round(end===i?b:(a+(b-a)*(i-start)/(end-start))*(.986+noise()*.028))
   const open=round(last*(.989+noise()*.022))
   const fills=ops.filter(o=>o.date===date&&o.price!=null).map(o=>o.price)
   const high=round(Math.max(open,close,...fills)*(1.004+noise()*.014))
   const low=round(Math.min(open,close,...fills)*(0.996-noise()*.012))
   const vol=Math.round((26000+noise()*21000)*(1+Math.abs(close/last-1)*22))
   last=close
   return {date,open,high,low,close,vol}
  })
  return {code:'SIM-K0'+code,name,question,focus,bars,ops}
 }
 const none=[null,null,null,null]
 return [
 group(1,'晴屿光电','那次买入，是看到了证据，还是怕错过？',1,
 [['07-01',10.52],['07-08',10.19],['07-11',11.3],['07-15',12.95],['07-17',13.4],['07-22',11.97],['07-24',11.56],['08-04',11.08],['08-12',12.1],['08-20',11.67],['08-29',11.29]],[
 ['07-10','14:35','观望',...none,'我想等到公司披露新产线的实际订单。','看到行业展会的新品照片。','能签下订单才说明有需求。','群聊里开始转发排队参观的照片。'],
 ['07-15','10:18','买入',12.8,400,5,null,'朋友都在晒收益，我怕再等就来不及了。','我看到了展台排队的视频，没找到采购合同。','我当时觉得排队的人多，订单也会多。','7月21日的展会总结提到的是参观人数，没有披露签约金额。'],
 ['07-24','13:48','清仓',11.65,400,7,-472,'我发现自己说不出订单到底有多少，价格回落时很慌。','展会总结里没有我期待的签约数据。','我原本想根据订单判断需求。','后来股价有过反弹，手头依然没有订单金额。']
 ]),
 group(2,'栖川家居','这笔交易赚了钱，最初的理由也成立吗？',1,
 [['07-01',23.78],['07-09',24.28],['07-11',24.6],['07-18',23.86],['07-24',24.92],['07-30',26.5],['08-04',25.8],['08-12',26.95],['08-18',27.67],['08-29',26.48]],[
 ['07-11','09:56','买入',24.5,200,5,null,'试营业那天两家店都很热闹，我觉得新品会带动复购。','我只在周末去过两家门店。','我想用下个月公布的复购率验证判断。','月底公司先公布了新店数量，复购率还没发布。'],
 ['07-30','14:26','减仓',26.4,100,6,181.5,'股价上涨后我想先留住一半盈利。','经营简报说新开门店增加了，没写复购率。','原计划等复购率出来，再判断新品有没有留住顾客。','8月8日用户报告显示老客复购率同比持平。'],
 ['08-12','11:15','清仓',26.8,100,6,221.5,'我看完用户报告后，决定结束这次交易。','老客复购率并没有像我预期的那样提高。','我希望区分门店扩张和单店复购。','后来股价仍有波动，我没有再跟踪复购率。']
 ]),
 group(3,'沐杉储能','价格回落时，有什么新信息支持加仓？',1,
 [['07-01',9.18],['07-08',9.69],['07-14',9.32],['07-21',8.84],['07-24',8.52],['08-01',9.26],['08-07',9.91],['08-15',9.3],['08-22',9.77],['08-29',9.48]],[
 ['07-08','10:06','买入',9.6,500,5,null,'我想观察新项目能不能按期交付。','项目进度说明里预计月底完成验收。','要等正式验收后再决定是否增加投入。','项目验收情况直到8月才公布。'],
 ['07-21','14:11','加仓',8.9,500,5,null,'价格比第一次买入低了不少，我想降低平均成本。','项目进度还停留在原来的预计验收时间。','原本想等正式验收，但那天我觉得项目大概率会按时完成。','8月1日的项目更新说只完成了一期验收，二期仍在调试。'],
 ['08-07','10:42','减仓',9.85,400,7,229,'我决定先减少部分持股，留下的继续观察。','只有一期通过了验收。','我把下一次核对的目标改成二期验收文件。','到样本末日仍有600股没有卖出。'],
 ['08-22','14:51','持有',...none,'我决定等原定核对日期，先不操作。','还没拿到二期验收文件。','我需要确认二期验收是否完成。','到8月29日，这份模拟记录还没有新的验收信息。']
 ])
 ]
})()
if(typeof module!=='undefined')module.exports=practice
