'use strict'
const Journal=(()=>{
const sides=['买入','加仓','减仓','卖出','清仓','持有','观望']
const passive=o=>['持有','观望'].includes(o.side)
const enter=o=>['买入','加仓'].includes(o.side)
const isoToday=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
function day(value){
 let t=String(value??'').trim().replace(/^['"]|['"]$/g,'')
 if(/^\d{5}(\.\d+)?$/.test(t))t=new Date((Math.floor(+t)-25569)*86400000).toISOString().slice(0,10)
 const m=t.match(/^(\d{4})[-./年]?(\d\d?)[-./月]?(\d\d?)日?(?:[ T].*)?$/)
 if(!m)return ''
 const s=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0')
 return Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:''
}
function numeric(a){
 const t=String(a??'').trim().replace(/[,，￥¥\s]/g,'')
 if(!t||t==='--')return null
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(t)||!Number.isFinite(+t))throw Error('无法读取数字 '+t.slice(0,18))
 return Number(t)
}
function lines(text){
 if(text.length>4000000)throw Error('文件过大，请截取需要复盘的单个标的。')
 const s=text.replace(/^\uFEFF/,'').trim()
 if(s.startsWith('[')){
   const a=JSON.parse(s)
   if(!a.length)throw Error('没有记录')
   if(Array.isArray(a[0]))return a
   const h=Object.keys(a[0]);return [h,...a.map(x=>h.map(k=>x[k]))]
 }
 return s.split(/\r?\n|\r/).map(l=>{
   const sep=l.includes('\t')?'\t':l.includes(',')?',':l.includes('，')?'，':l.includes(';')?';':null
   if(!sep)return l.trim().split(/\s+/)
   const a=[];let q=false,v=''
   for(let i=0;i<l.length;i++){
     if(l[i]==='"'){if(q&&l[i+1]==='"'){v+='"';i++}else q=!q}
     else if(!q&&l[i]===sep){a.push(v.trim());v=''}
     else v+=l[i]
   }
   if(q)throw Error('引号未闭合，请检查表格换行。')
   return [...a,v.trim()]
 })
}
const aliases={
 date:'日期|交易日期|时间|交易时间|成交日期|操作日期|交易日|date|datetime|tradedate|time|day',
 open:'开|开盘|开盘价|open|o',high:'高|最高|最高价|high|h',low:'低|最低|最低价|low|l',
 close:'收|收盘|收盘价|现价|close|c',vol:'成交量|总手|volume|vol|v',
 code:'代码|证券代码|股票代码|标的|symbol|code|ticker|tscode',
 name:'证券名称|股票名称|名称|name',
 side:'买卖标记|买卖类别|业务类别|操作名称|买卖标志|买卖方向|操作|动作|操作类型|方向|交易方向|业务名称|买卖|交易类型|side|action',
 time:'成交时间|时分|操作时间|time|时间',price:'成交均价|成交价|价格|成交价格|操作价|price',
 qty:'成交股数|数量|股数|成交数量|成交量|qty|shares|quantity',
 fee:'合计费用|费用合计|总费用|费用|交易费用|fee',commission:'佣金|交易佣金|手续费',stamp:'印花税',transfer:'过户费',other:'其他费|其它费',gain:'盈亏|实现盈亏|盈亏金额|实际盈亏|盈亏率|pnl|profit',
 info:'当时信息|当时的信息|依据|信息|info',hyp:'假设|原计划|当时假设|投资假设|plan|hypothesis',
 why:'理由|操作理由|备注|原因|note|reason',later:'后续变化|后续|later'
}
const clean=t=>String(t??'').toLowerCase().replace(/[\s_\-]/g,'').replace(/[（(].*?[）)]/g,'')
function columns(header){
 const a=header.map(clean)
 return Object.fromEntries(Object.entries(aliases).map(([k,v])=>[k,v.split('|').map(x=>a.indexOf(x)).find(i=>i>=0)??-1]))
}
function symbol(raw){
 const c=String(raw||'').trim().toUpperCase().replace(/^'/,'')
 const match=c.match(/^(?:(SH|SZ)\.?)?(\d{1,6})(?:\.(SH|SZ))?$/)
 if(!match)return c
 const code=match[2].padStart(6,'0')
 if([match[1],match[3]].some(x=>x&&x!==(code.startsWith('6')?'SH':'SZ')))return c
 return code
}
function parse(rows,kind='bars'){
 const required=kind==='bars'?['date','open','high','low','close']:['date','side']
 const idx=rows.slice(0,18).findIndex(h=>{let m=columns(h);return required.every(k=>m[k]>=0)})
 if(idx<0)throw Error('缺少表头。需要 '+(kind==='bars'?'日期、开盘、最高、最低、收盘。':'日期、操作。')+'可先下载模板。')
 const h=rows[idx],m=columns(h),got=[],seen=new Set(),symbols=new Set(),names=new Set()
 const volUnit=m.vol<0?'':/万手/.test(h[m.vol])?'万手':/股/.test(h[m.vol])?'股':/手/.test(h[m.vol])?'手':'原表单位'
 for(let i=idx+1;i<rows.length;i++){
  const row=rows[i]
  if(!row.some(x=>String(x??'').trim())||/^(数据来源|以上数据|合计|来源[:：])/.test(row[0]))continue
  const v=k=>String(row[m[k]]??'').trim()
  try{
   const date=day(v('date'))
   if(!date||date>isoToday())throw Error('日期无效或晚于今天')
   if(v('code'))symbols.add(symbol(v('code')))
   if(v('name'))names.add(v('name'))
   if(kind==='bars'){
    if(seen.has(date))throw Error(date+' 日期重复，当前仅支持一日一根 K 线')
    seen.add(date)
    const [open,high,low,close,vol]=['open','high','low','close','vol'].map(k=>numeric(v(k)))
    if(!(low>0&&open>=low&&close>=low&&high>=open&&high>=close)||vol<0)throw Error('开高低收或成交量不合理')
    got.push({date,open,high,low,close,vol})
   }else{
    let side=v('side').replace(/^(证券|股票|普通|担保品)/,'')
    side=({B:'买入',S:'卖出',买:'买入',卖:'卖出',补仓:'加仓',BUY:'买入',SELL:'卖出'})[side.toUpperCase()]||side
    let time=m.time===m.date?'':v('time')
    if(!time&&/^\d{5}\.\d+$/.test(v('date')))time=String(+v('date')%1)
    if(!time)time=(v('date').match(/\d{1,2}:\d{2}(?::\d{2})?/)||[])[0]||''
    if(/^0\.\d+$/.test(time))time=new Date(Math.round(+time*86400)*1000).toISOString().slice(11,16)
    if(/^\d{5}$/.test(time))time='0'+time
    if(/^\d{6}$/.test(time))time=time.slice(0,2)+':'+time.slice(2,4)
    time=time.replace(/^(\d):/,'0$1:').slice(0,5)
    const gain=numeric(v('gain').replace(/[%％]$/,''))
    const parts=['commission','stamp','transfer','other'].map(k=>numeric(v(k))).filter(x=>x!=null)
    if(parts.some(x=>x<0))throw Error('请将费用换成正数')
    const fee=numeric(v('fee'))??(parts.length?+parts.reduce((a,b)=>a+b,0).toFixed(6):null)
    const qty=numeric(v('qty'))
    const o={date,time,side,price:numeric(v('price')),qty:qty<0&&['卖出','减仓','清仓'].includes(side)?-qty:qty,fee,gain,unit:/[%％率]/.test(String(h[m.gain])+v('gain'))?'%':'元',origin:'事后回忆',info:v('info'),hyp:v('hyp'),why:v('why'),later:v('later')}
    validate(o);got.push(o)
   }
  }catch(e){throw Error('第 '+(i+1)+' 行 · '+e.message)}
 }
 if(symbols.size>1||names.size>1)throw Error('检测到多个标的，请一次导入一只股票。')
 if(!got.length||got.length>(kind==='bars'?6000:500))throw Error('日线需 1–6000 行，操作需 1–500 行。')
 return {rows:sort(got),volUnit,code:[...symbols][0]||'',name:[...names][0]||''}
}
function sort(list){return [...list].sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))}
function validate(o,h){
 if(!o.date||day(o.date)!==o.date||o.date>isoToday())throw Error('请选择有效的历史日期。')
 if(o.published&&(!day(o.published)||o.published>isoToday()))throw Error('材料日期无效。')
 if(o.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.time))throw Error('成交时间无效。')
 if(!sides.includes(o.side))throw Error('不支持该操作类型。')
 if(h?.bars.length&&!h.bars.some(b=>b.date===o.date))throw Error(o.date+' 不在导入日线中。')
 if(o.price!=null&&(!Number.isFinite(o.price)||o.price<=0||o.price>1e7))throw Error('请核对价格，未知可留空。')
 if(o.qty!=null&&(!Number.isInteger(o.qty)||o.qty<=0||o.qty>1e8))throw Error('数量须为正整数。')
 if(o.fee!=null&&(!Number.isFinite(o.fee)||o.fee<0))throw Error('费用不能为负。')
 if(o.gain!=null&&!Number.isFinite(o.gain))throw Error('请核对盈亏。')
 if(['info','hyp','why','later'].some(k=>(o[k]||'').length>300))throw Error('每项笔记最多 300 字。')
 return o
}
function accounting(ops){
 let qty=0,cost=0,realized=0,fees=0,missing=false,invalid='',filled=false
 const map={},basis={},before={}
 for(const o of sort(ops)){
  if(passive(o))continue
  filled=true
  if(o.price==null||!o.qty)invalid='部分成交缺价格或数量'
  if(!enter(o)&&o.qty>qty)invalid='卖出超出已记录的持股，可能缺少期初持仓'
  if(o.side==='清仓'&&o.qty!==qty)invalid='清仓数量与已记录持股不符'
  if(invalid)break
  if(o.fee==null)missing=true
  const fee=Math.round((o.fee||0)*100),value=Math.round(o.price*o.qty*100)
  fees+=fee
  if(enter(o)){qty+=o.qty;cost+=value+fee}
  else{
   const out=Math.round(cost*o.qty/qty)
   basis[o.uid]=out/100;before[o.uid]=qty
   map[o.uid]=(value-fee-out)/100;realized+=value-fee-out;qty-=o.qty;cost-=out
  }
 }
 return {invalid:invalid||(!filled?'暂无可核算的成交':''),realized:realized/100,qty,fees:fees/100,missing,map,basis,before}
}
function facts(h,o){
 const prior=h.bars.filter(b=>b.date<o.date),after=h.bars.filter(b=>b.date>o.date)
 const same=h.bars.find(b=>b.date===o.date)
 const exact=o.price!=null&&!passive(o)&&!['前复权','后复权'].includes(h.adj)
 const base=exact?o.price:same?.close
 const checkpoints=[...new Set([1,5,20,after.length].filter(i=>i>0&&i<=after.length))].sort((a,b)=>a-b)
 const prices=base?checkpoints.map(i=>{const b=after[i-1];return {n:i,date:b.date,close:b.close,pct:(b.close/base-1)*100}}):[]
 const evidence=!o.published?(!o.info?'缺少信息记录':'可得日期未提供'):o.published===o.date?'仅知同日，先后未知':o.published>o.date?'材料日期晚于操作':'材料日期早于操作'
 const at=sort(h.ops).findIndex(x=>x.uid===o.uid)
 const next=sort(h.ops)[at+1]
 return {prior:prior.at(-1),priorPct:prior.length>=6?(prior.at(-1).close/prior.at(-6).close-1)*100:null,base,exact,prices,next,evidence,
  outside:exact&&!!same&&(o.price>same.high||o.price<same.low),same,
  declared:o.gain!=null?(o.gain>0?'+':'')+o.gain+o.unit:'未填报'}
}
function finding(h,o){
 const f=facts(h,o),out=[]
 if(o.published>o.date){
  const d=Math.round((Date.parse(o.published)-Date.parse(o.date))/86400000)
  out.push(o.side+'发生在'+(o.announcement?'公告标注':'材料可得')+'日期前 '+d+' 天。后来的材料无法证明你在操作时已经读过它。')
 }else if(o.published===o.date)out.push('操作与材料在同一天。没有材料的具体时刻，无法确定操作前是否已知。')
 const plan=String(o.hyp||'').replace(/\s+/g,''),later=String(o.later||'').replace(/\s+/g,'')
 const m=plan.match(/(营业收入|营收|净利润|订单量|销量)同比增长(超过|高于|至少|达到|不低于|大于|>=|>|≥)(\d{1,4}(?:\.\d+)?)%/)
 const actual=later.match(/(营业收入|营收|净利润|订单量|销量)同比增长(\d{1,4}(?:\.\d+)?)%/)
 if(m&&actual&&m[1]===actual[1]&&!/未|并非|没有|预计|预期|可能|有望/.test(later.slice(0,actual.index+actual[0].length))&&!/不超过|不能|并非|无需|不要/.test(plan)){
  const gap=Number(actual[2])-Number(m[3])
  out.push('笔记中的'+m[1]+'同比增速为 '+actual[2]+'%，原条件为'+m[2]+' '+m[3]+'%，两者相差 '+Math.abs(gap).toFixed(2)+' 个百分点。请先核对报告期和统计口径。')
 }
 if(!o.hyp)out.push('缺少当时的假设。仅凭'+(o.gain==null?'操作记录':'自报盈亏')+'无法判断决策依据是否成立。')
 if(!out.length&&f.prices.length){
  const x=f.prices.at(-1)
  out.push('到 '+x.date+'，收盘相对于'+(f.exact?'成交价':'操作日收盘')+'变化 '+(x.pct>0?'+':'')+x.pct.toFixed(2)+'%。'+(o.later?'请将事后补充的材料与原假设逐项核对。':'缺少后续材料，暂时无法判断原假设是否成立。'))
 }
 if(!out.length)out.push('已记录'+o.date+'的'+o.side+'决定。'+(o.later?'可对照事后补充内容核查原先的预期。':'缺少可对照的后续材料。'))
 return out.join(' ')
}
function cards(h,o){
 const f=facts(h,o)
 const pct=n=>n==null?'不足六根历史日线':(n>0?'+':'')+n.toFixed(2)+'%'
 const change=f.prices.at(-1)
 const past={action:o.side,price:f.exact?'有成交价':'成交价未知或不适用',context:f.prior?'前一根收盘相对五根前变化 '+pct(f.priorPct):'无历史日线',
  source:o.origin||'事后回忆',evidence:f.evidence,info:o.published&&o.published>o.date?'晚于操作，未作当时依据':o.published&&o.published===o.date?'同日先后未知，未作当时依据':o.info||'未记录',hyp:o.hyp||'未记录',why:o.why||'未记录'}
 const later={change:change?'截至样本末日，收盘相对'+(f.exact?'成交价':'当日收盘')+'变化 '+pct(change.pct):'后续价格不可用',outcome:o.gain==null?'未填报':o.gain>0?'自报盈利':o.gain<0?'自报亏损':'自报持平',note:o.later||'未补充',next:f.next?.side||'没有后续操作记录'}
 return {past,later}
}
return {symbol,day,numeric,lines,parse,sort,sides,validate,enter,passive,accounting,facts,finding,cards,isoToday}
})()
if(typeof module!=='undefined')module.exports=Journal
