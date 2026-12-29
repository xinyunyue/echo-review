// Echo 2 market workspace. Only the bars included in this stage may appear.
const roundPct=n=>(n>0?'+':'')+n.toFixed(2)+'%'
const tone=n=>n>0?'up':n<0?'down':''
function historicalChart(c){
 const host=$('#plot'),bars=c.bars,mobile=innerWidth<610
 const first=bars.find(b=>b.date===c.buy),last=bars.at(-1)
 const W=mobile?395:760,H=mobile?241:278,L=8,R=W-(mobile?79:86),base=H-86
 const dx=(R-L)/bars.length,X=i=>L+dx*(i+.5)
 const high=Math.max(...bars.map(b=>b.high)),low=Math.min(...bars.map(b=>b.low))
 const y=p=>35+(high-p)/(high-low||1)*(base-44)
 const maxVol=Math.max(...bars.map(b=>b.vol))
 const ma=(i)=>bars.slice(i-4,i+1).reduce((s,b)=>s+b.close,0)/5
 let grid='',marks='',candles='',trend='',avg=''
 for(let i=0;i<5;i++){
  const v=high-i*(high-low)/4
  grid+='<path d="M'+L+' '+y(v)+'H'+R+'" stroke="#e2e8f4" stroke-dasharray="3 4"/><text x="'+(W-1)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v.toFixed(2)+'</text>'
 }
 bars.forEach(({date,open,close,high,low,vol},i)=>{
  const x=X(i),color=close>=open?'#d74749':'#06947c',width=dx*.65,h=vol/maxVol*38
  trend+=(i?'L':'M')+x+' '+y(close)
  if(i>=4)avg+=(i===4?'M':'L')+x+' '+y(ma(i))
  candles+='<g fill="'+color+'"><rect x="'+(x-width/2)+'" width="'+width+'" y="'+(H-30-h)+'" height="'+h+'" opacity=".55"/>'
  if(mode==='k')candles+='<path stroke="'+color+'" d="M'+x+' '+y(high)+'V'+y(low)+'"/><rect x="'+(x-width/2)+'" y="'+Math.min(y(close),y(open))+'" width="'+width+'" height="'+Math.max(1,Math.abs(y(close)-y(open)))+'"/>'
  candles+='</g>'
  const m=[c.buy,c.day,c.sell].indexOf(date)
  if(m>=0){
   const top=4+(m===1&&mobile?22:0),col=['#275be4','#5755ca','#13294b'][m]
   marks+='<g><path d="M'+x+' '+(top+20)+'V'+(H-26)+'" stroke="'+col+'" opacity=".42" stroke-dasharray="3 3"/><rect rx="5" x="'+(x-16)+'" y="'+top+'" width="32" height="19" fill="'+col+'"/><text fill="white" text-anchor="middle" x="'+x+'" y="'+(top+13)+'">'+['建仓','加仓','卖出'][m]+'</text><circle cx="'+x+'" cy="'+y(close)+'" r="3.5" fill="'+col+'" stroke="white"/></g>'
  }
  if(i===0||i===bars.length-1||i%Math.ceil(bars.length/(mobile?3:5))===0&&i<bars.length-6)
   grid+='<text text-anchor="'+(!i?'start':'middle')+'" x="'+x+'" y="'+(H-7)+'">'+date.slice(5)+'</text>'
 })
 host.innerHTML='<div id="bar-info"></div><svg class="daily" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="不复权日线与成交量">'+grid+candles+(mode==='line'?'<path d="'+trend+'" fill="none" stroke="#305bf0" stroke-width="2"/>':'')+'<path d="'+avg+'" stroke="#e9a32f" stroke-width="1.6" fill="none"/>'+marks+'<g id="cursor"></g></svg><input id="day-slider" type="range" aria-label="选择已公开的历史交易日" min="0" max="'+(bars.length-1)+'" value="'+(bars.length-1)+'">'
 const slider=$('#day-slider')
 function inspect(i){
  const b=bars[i];slider.value=i;slider.setAttribute('aria-valuetext',b.date)
  $('#bar-info').innerHTML='<b>'+b.date+'</b>'+[['开',b.open],['高',b.high],['低',b.low],['收',b.close]].map(([k,v])=>'<span>'+k+' '+amount(v)+'</span>').join('')+'<span>量 '+b.vol.toLocaleString('zh-CN')+' 手</span>'+(b.otherVolume!=null?'<span class="tag warm">搜狐 '+b.otherVolume.toLocaleString('zh-CN')+' 手 · 量有差异</span>':'')
  $('#cursor').innerHTML='<path d="M'+X(i)+' 27V'+(H-23)+'" stroke="#475775" stroke-dasharray="2 3"/><circle cx="'+X(i)+'" cy="'+y(b.close)+'" r="3.6" fill="#13294b" stroke="white"/>'
 }
 slider.oninput=()=>inspect(+slider.value)
 const svg=$('.daily')
 function point(e){const r=svg.getBoundingClientRect();inspect(Math.max(0,Math.min(bars.length-1,Math.floor(((e.clientX-r.left)*W/r.width-L)/dx))))}
 svg.onpointermove=point;svg.onpointerdown=point;inspect(bars.length-1)
 const sum=$('#bench')
 sum.innerHTML=[['close',c.name],['index','沪深300'],['sector',c.sectorName]].map(([key,name])=>{
   const change=(last[key]/first[key]-1)*100
   return '<div><small>'+name+'</small><b class="'+tone(change)+'">'+roundPct(change)+'</b><small>'+amount(first[key])+' → '+amount(last[key])+'</small></div>'
 }).join('')
}
function marketView(c){
 const checked=c.bars.filter(b=>b.checked),diff=checked.filter(b=>b.otherVolume!=null)
 const x=c.p.at(-1),pct=(x/c.p[0]-1)*100
 return '<section class="card market"><div class="row between"><div class="row"><h2>行情回放</h2>'+badge('日线 · 不复权','blue')+'</div><div class="tabs"><button data-mode="k" class="'+(mode==='k'?'on':'')+'">K 线</button><button data-mode="line" class="'+(mode==='line'?'on':'')+'">走势</button></div></div>'+
 '<div class="wrap mt"><span class="price">'+amount(x)+'</span><b class="'+tone(pct)+'">'+roundPct(pct)+'</b><small>相对建仓日</small><small style="margin-left:auto">截至 '+c.cutoff+' 收盘</small></div>'+
 '<div class="chart" id="plot"></div><div class="wrap between"><div class="legend"><span>模拟成交</span><span>MA5</span></div><small>滑动查看每日价量</small></div>'+
 '<div id="bench"></div><small>建仓日到当前节点的收盘价涨跌幅，未计入加仓。指数以点计。</small>'+
 (diff.length?'<div class="sub mt">'+badge('成交量有差异','warm')+'　'+diff.length+' 日存在来源差异，仅展示腾讯量柱，不用于复盘判断。</div>':'')+
 '<details><summary>核对行情来源与计算口径</summary><p>从 2024-09-24 起，本节点已交叉核对 '+checked.length+' 个交易日。开、高、低、收均与<a target="_blank" rel="noopener noreferrer" href="'+esc(c.secondary)+'">搜狐证券 ↗</a> 一致。'+(diff.length?'逐日滑动可查看差异量值。':'')+'</p><p>腾讯证券公开历史日线，采集于 '+c.sources[0].fetched.slice(0,10)+'。三个序列以同一交易日对齐，区间涨跌幅＝末日收盘值 ÷ 建仓日收盘值 − 1。黄线为近五日收盘均值，量柱按窗口最大成交量缩放。行业或主题指数仅作对照。</p><div class="wrap">'+c.sources.map(s=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(s.source)+'">'+esc(s.name)+' '+s.symbol.slice(2)+' ↗</a>').join('')+'</div><p>外部原始数据包含后续行情，如需盲测，请在揭晓后再访问。全部交易均假设按收盘价成交，不代表实际可成交。</p></details></section>'
}
function marketTimeline(c){
 const rows=[[c.buy+' 09:50','计划',c.plan],[c.buy+' 15:00','建仓','模拟买入 100 股 × '+amount(c.p[0])+' 元']]
 if(c.day)rows.push([c.day+' 15:00','加仓','模拟买入 100 股 × '+amount(c.p[1])+' 元'])
 if(c.at)rows.push([c.at,'财报',c.report,c.url])
 if(c.sell)rows.push([c.sell+' 15:00','清仓','模拟卖出 200 股 × '+amount(c.p[2])+' 元'])
 return '<section class="card evidence"><div class="wrap between mb"><h2>证据时间线</h2>'+badge(stage===2?'已揭晓':'截至当前节点','blue')+'</div>'+rows.sort((a,b)=>a[0].localeCompare(b[0])).map(([at,name,text,url])=>'<div class="events"><time>'+at.slice(5)+'</time><div>'+badge(name,url?'warm':'blue')+'</div><p>'+esc(text)+(url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">巨潮资讯 · 三季报第 1 页 ↗</a>':'')+'</p></div>').join('')+'<div class="sub mt">北京时间 · 财报按标注日期的次日起纳入，未推测精确首发时间。</div></section>'
}

function studioCoach(c){
 return '<section class="card coach"><div class="row between"><div class="row"><span class="star">✦</span><h2>复盘访谈</h2></div><span id="aiState" class="tag">检查本机模型</span></div>'+
 (stage===2?'<h1>'+verdict(c)+'</h1><p>'+esc(c.claim)+'</p><div class="note mt"><b>模拟计划</b>　'+esc(c.plan)+'<br><b>回忆（自述或示例）</b>　'+esc(db.interviews?.[c.id+'-1-1']?.[0]?.evidence.R||c.memory)+'</div>'+resultNumbers(c):
 '<h1>'+(stage?'当时，你凭什么决定加仓？':'当初的假设，要怎么验证？')+'</h1><small>模拟计划 · '+c.buy+'</small><div class="quote">'+esc(c.plan)+'</div><p>'+(stage?'写下当时相信的线索。揭晓前，模型看不到后续行情和未披露的报告。':'哪些信息会让你重新考虑这个假设？')+'</p>')+
 '<div id="interview" class="mt"></div>'+
 (stage===2?'<button id="go" class="primary full mt">转为可编辑的学习规则 →</button><button id="next" class="full link">换一笔复盘</button>':'<button id="go" class="outline full mt">'+(stage?'揭晓后续，核对证据':'回到加仓日')+' →</button>')+'</section>'
}
function resultNumbers(c){
 const {gross,cost,pct}=Echo.money(c)
 return '<div class="stats"><div><small>模拟毛盈亏（元）</small><div class="number '+tone(gross)+'">'+(gross>0?'+':'')+amount(gross)+'</div></div><div><small>简单毛收益率</small><div class="number '+tone(gross)+'">'+(gross>0?'+':'')+pct+'%</div></div></div><details><summary>展开计算依据</summary><p>('+amount(c.p[2])+' × 200) − ('+c.p.slice(0,2).map(amount).join(' + ')+') × 100 = '+amount(gross)+' 元。以累计买入额 '+amount(cost)+' 元为分母，不计税费、分红、资金时间成本。</p></details>'
}
const phrase={C:'我在群里看到一张财报截图，以为营收增长已经确认了。',D:'身边的朋友都在晒收益，我怕错过行情，没有仔细看报告。',E:'当时只关注到利润增长，没想到收入可能和利润走势不同。'}
function mountInterview(c){
 const box=$('#interview')
 if(!box)return
 const round=c.id+'-'+(c.rev||1)+'-'+stage
 db.interviews??={}
 const turns=db.interviews[round]||[]
 const previous=turns.at(-1)
 const ai=$('#aiState')
 const earlier=stage===2?db.interviews[c.id+'-'+(c.rev||1)+'-1']?.at(-1):null
 const sample=stage===2?(earlier?.evidence.R||c.memory):stage===1?phrase[c.id]:null
 function badgeStatus(msg,kind='blue'){ai.textContent=msg;ai.className='tag '+kind}
 if(location.protocol==='file:')badgeStatus('离线浏览','warm')
 else fetch('/api/status',{signal:AbortSignal.timeout(3000)}).then(r=>r.json()).then(s=>{
  if(s.configured)badgeStatus(s.ready?'Qwen3 · 本机就绪':s.loading?'Qwen3 · 首次准备':'Qwen3 · 仅本机','green')
  else badgeStatus('模型未配置','warm')
 }).catch(()=>badgeStatus('模型不可用','warm'))
 box.innerHTML=(previous?'<div class="reply"><div class="wrap between"><b>核对原话</b><small>'+esc(previous.model)+' · '+(previous.ms/1000).toFixed(1)+' 秒</small></div><p>“'+esc(previous.quote)+'”</p><h3>'+esc(previous.question)+'</h3><details><summary>查看访谈依据和修改分类</summary>'+Object.entries(previous.evidence).map(([k,v])=>'<p><b>'+({Q:'上次追问',P:'原计划',R:'事后回忆',H:'上次回答',N:'简讯',F:'报告',T:'时间核对',B:'成交对比'}[k]||k)+'</b>　'+esc(v)+'</p>').join('')+'<label>核对角度'+(previous.corrected?'（已按原文关键词修正）':'')+'<select id="topic">'+Object.entries(previous.topics).map(([k,[label]])=>'<option value="'+esc(k)+'" '+(k===previous.topic?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label></details><div class="lesson" id="lesson"></div></div>':'')+
 '<textarea id="recall" maxlength="600" aria-label="复盘回忆" placeholder="'+(previous?'补充你的回答，继续追问…':'例如：我记得看到了一份报告，但不确定是哪天。')+'"></textarea><div class="row between mt"><button class="link tiny" id="sample">'+(previous?'查看访谈记录':earlier?'带入上一节点原话':sample?'填入示例回忆':'用自己的话描述')+'</button><button class="primary" id="ask">✦ '+(previous?'继续追问':'请 AI 追问')+'</button></div><div id="response" role="status" class="sub mt">笔记仅在本机处理。请勿填写真实账号或身份信息。</div>'
 if(previous){
  const showLesson=()=>{
   const [label,text,rule]=previous.topics[previous.topic]
   $('#lesson').innerHTML='<b>'+esc(label)+' · 复盘检查项</b><p>'+esc(text)+'</p><button id="applyTopic" class="link">编辑关联规则 →</button>'
   $('#applyTopic').onclick=()=>{suggestion={text:rule,lesson:text,id:c.id};editing=null;nav(1)}
  }
  $('#topic').onchange=e=>{previous.topic=e.target.value;previous.corrected=true;save();showLesson()}
  showLesson()
 }
 $('#sample').onclick=()=>{
  if(previous)popup('本节点访谈',turns.map((t,i)=>'<div class="log"><b>第 '+(i+1)+' 轮</b><p>'+esc(t.evidence.R)+'</p><p>'+esc(t.question)+'</p></div>').join(''))
  else{if(sample)$('#recall').value=sample;$('#recall').focus()}
 }
 const input=$('#recall'),send=$('#ask'),status=$('#response')
 if(location.protocol==='file:'){
  status.textContent='离线页不运行模型。请用「启动回响 2.0」打开本机服务。'
  send.disabled=true
 }
 send.onclick=async()=>{
  const note=input.value.trim()
  if(note.length<4){status.textContent='请先写下至少四个字的回忆。';return}
  badgeStatus('本机推理中');send.disabled=true;input.disabled=true;$('#sample').disabled=true
  status.textContent='正在本机核对原话。首次加载模型可能需要半分钟。'
  const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),95000)
  try{
   const res=await fetch('/api/interview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:c.id,stage,note,plan:c.plan,prior:previous?.evidence.R||earlier?.evidence.R,lastQuestion:previous?.question||earlier?.question}),signal:ctl.signal})
   const body=await res.json()
   if(!res.ok)throw Error(body.error)
   if(!box.isConnected)return
   db.interviews[round]=[...turns,body].slice(-10);save();mountInterview(c)
  }catch(e){
   const msg={BOUNDARY:'只核对历史决策，不预测行情或提供买卖建议。',BUSY:'另一个访谈正在运行，请稍后重试。',INVALID:'回答未通过原文或安全校验，已隐藏。请改写回忆后重试。',OFFLINE:'未找到本地运行组件，仍可手工核对证据。',INPUT:'请检查输入长度。',START:'模型启动失败，可重试或使用手动复盘。'}
   status.textContent=msg[e.message]||'本地模型暂不可用。原文已保留在输入框，可重试或继续手工复盘。'
   badgeStatus('请重试','warm');send.disabled=false;input.disabled=false;$('#sample').disabled=false
  }finally{clearTimeout(timeout)}
 }
}
function renderHistory(c){
 return '<div class="grid replay"><div class="stack">'+marketView(c)+marketTimeline(c)+'</div>'+studioCoach(c)+'</div>'
}
function followup(c){
 const t=db.interviews?.[c.id+'-'+(c.rev||1)+'-'+stage]?.at(-1)||(stage===2?db.interviews?.[c.id+'-'+(c.rev||1)+'-1']?.at(-1):null)
 if(!t)return null
 const [,lesson,text]=t.topics[t.topic]
 return {id:c.id,text,lesson}
}
