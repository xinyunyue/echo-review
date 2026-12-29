'use strict'
const Analyst=(()=>{
 const J=typeof Journal==='undefined'?require('./journal'):Journal
 const supported=c=>/^(?:60[0135]|688|00[0123]|30[01])\d{3}$/.test(c)
 const pct=n=>n==null?'—':(n>0?'+':'')+n.toFixed(2)+'%'
 function performance(item,o){
  if(!item||!o)return {group:'未核算',label:'未关联交易',value:'—'}
  const ops=J.sort(item.ops),a=J.accounting(ops),basis=a.basis[o.uid]
  let rate=null,gain=o.gain,label=o.side==='观望'?'仅观望，没有成交':a.invalid.includes('价格或数量')?'缺少成交价或数量':'缺少买入成本',cost=null
  if(gain!=null&&o.unit==='%'){rate=gain;gain=null;label='记录比例'}
  else if(basis>0){
   cost=basis
   label=gain==null?'本次卖出估算':'记录盈亏 ÷ 卖出成本'
   gain=gain??a.map[o.uid];rate=gain*100/basis
  }else if(gain!=null)label='仅记录金额'
  else if((J.enter(o)||o.side==='持有')&&!a.invalid){
   let qty=0,paid=0,total=0,inside=false
   label='仍有持仓，尚未清仓'
   for(const x of ops){
    if(J.enter(x)){qty+=x.qty;paid+=Math.round(x.price*x.qty*100)+Math.round((x.fee||0)*100)}
    else if(!J.passive(x)){qty-=x.qty;total+=Math.round(a.map[x.uid]*100)}
    if(x.uid===o.uid){if(!qty){label='缺少持仓';break}inside=true}
    if(!qty){
     if(inside&&paid>0){gain=total/100;cost=paid/100;rate=100*total/paid;label='本轮清仓估算';break}
     total=0;paid=0
    }
   }
  }
  const n=rate??gain
  return {rate,gain,cost,label,value:rate!=null?pct(rate):gain!=null?gain.toFixed(2)+' 元':'—',group:n==null?'未核算':n>0?'盈':n<0?'亏':'持平',missing:a.missing}
 }
 const topics=[
  [/丑闻|违规|立案|造假|处罚|传闻|爆雷|暴雷|澄清|辟谣|调查/,/立案|违规|处罚|澄清|调查|诉讼|问询|风险提示|媒体报道|监管/,'监管或澄清'],
  [/回购/,/回购/,'回购'],[/减持|增持/,/减持|增持/,'股东变动'],[/订单|签约|合同|中标/,/订单|合同|中标|项目|协议/,'合同或订单'],
  [/分红|派息/,/权益分派|分红|利润分配/,'分红'],
  [/三季|第三季度/,/第三季度报告|三季度报告/,'三季报'],[/半年|中报|二季/,/半年度报告/,'半年报'],[/一季/,/第一季度报告/,'一季报'],
  [/年报|年度报告/,/年年度报告/,'年报'],[/营收|营业|净利|业绩|财报|收入|利润/,/季度报告|年度报告|业绩快报|业绩预告/,'经营数据']
 ]
 const raw=o=>[o.info,o.hyp,o.why].filter(Boolean).join('。')
 const period=p=>p.slice(0,4)+'年'+({'03':'一季度','06':'上半年','09':'前三季度','12':'全年'}[p.slice(5,7)]||p)
 function compare(o,metrics){
  // Only compare an explicit historical statement, never a threshold or an expectation.
  for(const part of (o.info||o.why||'').split(/[。；！？\n]/)){
   const m=part.trim().match(/^(?:我看到|公告显示|报告显示|据称|群里说)?\s*(\d{4})年(一季度|上半年|前三季度|全年)(营业总收入|归母净利润)同比(增长|下降|上升|下滑)?\s*([+-]?\d+(?:\.\d{1,2})?)\s*[%％]$/)
   if(!m)continue
   const field=m[3]==='归母净利润'?'profit':'revenue',rows=metrics.filter(x=>period(x.period)===m[1]+'年'+m[2]&&x[field]!=null)
   if(rows.length!==1||m[4]&&/^[+-]/.test(m[5]))continue
   const r=rows[0],v=+m[5]*(/下降|下滑/.test(m[4])?-1:1),digits=m[5].split('.')[1]?.length||0
   return {match:+r[field].toFixed(digits)===v,text:period(r.period)+m[3]+'同比，你记得 '+pct(v)+'，公开报表为 '+pct(r[field])+'。',r}
  }
 }
 function examine(o,data){
  const text=raw(o),topic=topics.find(t=>t[0].test(text)),years=text.match(/20\d{2}(?=年)/g)
  const docs=data.docs.filter(x=>topic&&topic[1].test(x.title)&&(!years||years.some(y=>x.title.includes(y)))).sort((a,b)=>Math.abs(Date.parse(a.date)-Date.parse(o.date))-Math.abs(Date.parse(b.date)-Date.parse(o.date)))
  const hit=docs[0],num=compare(o,data.metrics)
  let title='待核实',reason=topic?'检索范围内没有找到“'+topic[2]+'”相关标题。没有查到，不能据此判定消息为假。':'还缺少可比对的具体说法。可以补充公告主题，或年份、报告期和同比指标。'
  if(hit){
   const n=Math.round((Date.parse(hit.date)-Date.parse(o.date))/86400000)
   title=hit.conflict?'日期有分歧':!n?'同日，先后未知':n>0?'这份公告标注日晚于操作':'找到较早的相关公告'
   reason=hit.conflict?'两处公告日期不同，请核对原文与发布时刻。':!n?'缺少发布时间，无法判断操作时是否已公开。':n>0?'相差 '+n+' 天。它不能证明当时已经看到正式披露，也不能排除有其他消息。':'早 '+(-n)+' 天。仅凭标题无法确认原话、消息来源或你当时是否读过。'
   if(topic[2]==='监管或澄清')reason+=' 涉及具体指控，需核对事件、主体和调查结论，不能把问询当作定论。'
  }
  if(num){title=num.match?'数值与当前报表相符':'数值与当前报表不符';reason=num.text+(num.r.date>o.date?'披露标注日晚于操作。':num.r.date===o.date?'同日先后不明。':'')+'这只能核对数字，无法证实转述来源。'}
  if(num&&(!num.r.update||num.r.update>o.date)) {title='当前报表仅供对照';reason+=' 版本时间未知或晚于操作，不能作为当时证据。'}
  if(hit?.conflict)title='日期有分歧，待核实'
  return {title,reason,hit,num,docs}
 }
 function lens(item,o){
  const text=raw(o),a=J.accounting(item.ops),q=a.before[o.uid],f=J.facts(item,o)
  let idea='当时的判断依据',body='先把消息写成能核查的一句话。比如谁在何时披露了什么指标，什么结果会让你改观？',note='下次我会记下依据的出处、日期和可能推翻它的事实。'
  if(/大佬|大神|老师|牛人|跟着|前几次|很准|都准/.test(text)){
   idea='可能更看重说话的人';body='如果因为对方之前说中过几次，就更相信这次的消息，可能有权威偏差。过去说错了几次也要算进去。把发言人的名字遮掉，剩下哪条证据还能说服你？';note='我会把消息本身和发言人的过往战绩分开，连同说错的记录一起核对。'
  }else if(/群|截图|转发/.test(text)){
   idea='多次转发，可能只有一个来源';body='多人转述同一条消息，容易让消息显得更可信。试着沿转发链找到首发时间和完整原文，再看有没有独立证据。';note='下次我会找到消息的原文和首发时间，把重复转发算作同一个来源。'
   }else if(/听说|朋友|传闻|小道/.test(text)){
   idea='先把转述和事实分开';body='听到的评价可能省略了比较基准。同一个结果，和去年比、和原先的预期比，结论可能不同。原话能对应到哪条可核实的事实？';note='我会把转述写成一句能核对的事实，再找有日期的独立来源。'
  }else if(/怕错过|踏空|追高|来不及|抢入|赶紧|错失/.test(text)){
   idea='紧迫感可能改变了判断';body='价格快速变化时，害怕错过可能会缩短核查时间。若当时看不到分时涨跌，手里的信息还满足原计划吗？';note='我会分别写下紧迫感和新证据，看看原定的条件有没有改变。'
  }else if(/回本|解套|摊低|不甘心|舍不得|扳回/.test(text)){
   idea='成本价可能成了参照点';body='希望回本很自然，但买入价只记录了你的经历。假如当时没有持仓，你会怎样评价公司刚披露的信息？';note='我会把回本的愿望和公司实际发生的变化分开记录。'
  }else if(/等到|等.*披露|确认|披露|超过|低于|计划/.test(text)){
   idea='检查计划和执行的先后';body='把“预计会发生”和“已经确认”分开。若原计划要求等正式披露，后来数字符合预期，也无法补上当时缺少的证据。';note='下次我会分别记下预计值、实际披露值和首次看到原文的时间。'
  }else if(o.hyp){body='先给这个预期定一个可以检验的期限，再找一条和它相反的证据。只看最后赚没赚，容易忽略判断过程。'}
  let action=q?'这次卖出 '+o.qty+' 股，占操作前 '+q+' 股的 '+(100*o.qty/q).toFixed(1)+'%。'+(o.qty<q?'还保留 '+(q-o.qty)+' 股。是按原计划控制风险，还是临时改变了想法？':'当时的退出条件是什么？'):J.enter(o)&&o.price&&o.qty?'这笔'+o.side+'的成交金额为 '+(o.price*o.qty).toFixed(2)+' 元（未计费用）。当时是哪条新证据让你决定行动？':J.passive(o)?'选择'+o.side+'也是一个决定。你原本准备等到什么变化再重新判断？':'成交信息有限，暂时无法还原持仓变化。'
  if(f.outside)action+=' 成交价超出当日高低价，请先核对代码、日期与复权方式。'
  let check=''
  if(o.published&&o.published>=o.date)check=f.evidence+'。请把后来补充的材料与操作时的依据分开。'
  else if(f.prices.length){
   const mark=f.prices.find(x=>x.n===5)||f.prices.at(-1)
   check=mark.date+' 收盘较'+(f.exact?'这笔成交价':'操作日收盘')+'变化 '+pct(mark.pct)+'。'+(q?'这是卖出后的走势，不计入本笔盈亏。':'价格变化无法验证消息真伪。')
  }
  return {idea,body,action,check,notes:[note,q?'我会记录这次卖出比例的理由，再和原计划对照。':'我会写下决定行动或等待的具体条件。','我会单独检查后来发生的事实，不用最后的涨跌倒推当时的判断。']}
 }
 return {supported,performance,examine,compare,lens,pct,period}
})()
if(typeof module!=='undefined')module.exports=Analyst
