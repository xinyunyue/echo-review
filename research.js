'use strict'
const Research=(()=>{
 const A=Analyst
 const virtual=item=>item.simulation||item.foxDemo||/^SIM/i.test(item.code)||/虚构|虚拟|模拟标的/.test(item.title)
 async function query(type,code,day){
  if(location.protocol==='file:')throw Error('请通过本机服务打开小k笔记。')
  if(!A.supported(code)||!day)throw Error('请确认沪深 A 股六位代码和交易日期。')
  const res=await fetch('/api/'+type,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,day}),signal:AbortSignal.timeout(29000)}).catch(()=>null)
  if(!res)throw Error('连接超时，原始记录已保留。')
  const d=await res.json()
  if(!res.ok)throw Error(d.error==='NO_MATCH'?'未匹配到公开数据，请核对代码和交易日期。':'公开接口暂不可用，请稍后重试。')
  return d
 }
 const link=(url,label)=>/^https:\/\/(?:static\.cninfo\.com\.cn|datacenter-web\.eastmoney\.com|data\.eastmoney\.com|web\.ifzq\.gtimg\.cn)\//.test(url)?'<a href="'+esc(url)+'" rel="noreferrer" target="_blank">'+esc(label)+' ↗</a>':''
 function render(data,o){
  const r=A.examine(o,data),doc=x=>'<p class="doc"><small>'+esc(x.date)+' · '+(x.date<o.date?'操作前':x.date>o.date?'操作后':'同日')+' · '+esc(x.source)+'</small>'+link(x.url,x.title)+(x.alternative?' '+link(x.alternative,'东方财富'+(x.conflict?' · 日期 '+x.conflict:'')):'')+'</p>'
  const ordered=[...new Set([...r.docs,...data.docs])]
  const warning=Decision.warning(data,o.date)
  return '<div class="rFacts">'+(warning?'<p class="caution">待核实 · '+esc(warning)+'</p>':'')+'<small>'+esc(data.name)+' · '+esc(data.code)+'　'+esc(data.from)+' 至 '+esc(data.to)+'</small><h3>'+esc(warning?"仅供对照":r.title)+'</h3><p>'+esc(r.reason)+'</p>'+
   (r.hit?doc(r.hit):'')+(r.hit?.url==='https://static.cninfo.com.cn/finalpage/2024-10-26/1221523519.PDF'&&data.code==='600519'?'<p>示例人工核对 · 原文第 1 页<br>第三季度营业收入同比 +15.29%，前三季度营业收入同比 +16.95%。这两项不能与下方的累计营业总收入混用。</p>':'')+
   (data.metrics.length?'<details '+(r.num?'open':'')+'><summary>财报指标 · 年初至期末同比</summary>'+data.metrics.map(m=>'<p><strong>'+esc(A.period(m.period))+'</strong>　'+link(m.url,'东方财富数据')+'<br>营业总收入 '+A.pct(m.revenue)+'　归母净利润 '+A.pct(m.profit)+'<small>标注 '+esc(m.date)+' · 数据更新 '+esc(m.update||'未知')+(m.update>o.date?'，可能含事后修订':'')+'</small></p>').join('')+'<small>仅自动比对信息来源中明确写出的年份、累计期间、指标和同比百分比。预测、门槛与单季数据请对照原文。</small></details>':'')+
   '<details><summary>公告与检索范围 · '+ordered.length+' 份</summary><small>查询于 '+esc(new Date(data.fetched).toLocaleString('zh-CN'))+'。公告按标注日分组，标题相关不等于内容已证实。</small>'+ordered.map(doc).join('')+'</details>'+
   '<small>'+data.sourceStatus.map(x=>esc(x.source)+(x.ok?x.partial?' · 部分返回':' ✓':' · 不可用')).join('　')+'</small><div id="reasonAI" aria-live="polite"></div></div>'
 }
 function mount(item,o,persist,ask,refresh){
  const el=$('#research')
  if(virtual(item)){el.innerHTML='<small>虚拟标的无法核验真实公告。</small>';return}
  if(location.protocol==='file:'){
   el.innerHTML='<small>单文件版可查看导入记录，联网核验需使用在线版或本机服务。</small>'
   return
  }
  let code=A.supported(item.code)?item.code:''
  const cached=o.publicData?.day===o.date&&o.publicData.code===code?o.publicData:null
  el.innerHTML='<div class="wrap between"><b>公开资料核验</b><div class="row">'+(code?'<span>'+code+'</span>':'<input aria-label="沪深股票代码" id="checkCode" maxlength="6" placeholder="沪深代码">')+'<button class="light tiny" id="checkPublic">'+(cached?'重新查询':'联网核验')+'</button></div></div><small>'+(typeof WebReview!=='undefined'?'向本站提交证券代码和操作日期，按日期范围查询巨潮资讯和东方财富。':'向巨潮资讯和东方财富查询公告与财报，仅用证券代码和日期范围。')+'</small><p role="status" id="networkStatus"></p><div id="publicResult">'+(cached?render(cached,o):'')+'</div>'
  if(cached&&!Decision.warning(cached,o.date)&&o.publicComment?.basis===JSON.stringify(Journal.cards(item,o)))$('#reasonAI').textContent=o.publicComment.text
  $('#checkPublic').onclick=async e=>{
   const btn=e.currentTarget,c=code||$('#checkCode').value.trim(),status=$('#networkStatus'),result=$('#publicResult')
   if(!A.supported(c))return status.textContent='请填写六位沪深 A 股代码。'
   if(!code&&!confirm('用 '+c+' 查询公开资料？'))return
   btn.disabled=true;status.textContent='正在查询公告和财报…'
   try{
    const d=await query('evidence',c,o.date)
    if(!el.isConnected)return
    if(!code&&!confirm('查到 '+d.name+'（'+c+'），确认与记录为同一证券？')){status.textContent='已取消关联。';return}
    item.code=c;o.publicData=d;delete o.publicComment;persist(item)
    if(!code){$('#checkCode').replaceWith(document.createTextNode(c));code=c}
    btn.textContent='重新查询';status.textContent='';result.innerHTML=render(d,o);refresh(false)
    if(Decision.warning(d,o.date))return
    const r=A.examine(o,d),slot=$('#reasonAI')
    if(o.info||o.hyp||o.why){
     slot.textContent='小k正在本机比对你的判断…'
     const cards=Journal.cards(item,o),basis=JSON.stringify(cards)
     try{
      const res=await ask({phase:'audit',...cards,context:r.title+'。'+r.reason+(r.hit?' 相关标题 '+r.hit.title:'')})
      let {focus,reflection}=res.questions
      const cues=[o.why,o.info,o.hyp].join(' ')
      if(r.num)focus='统计口径'
      else if(/群里|群聊|炒股群|大佬|朋友|转发|听说|小道/.test(cues))focus='来源独立性'
      else if(r.hit&&r.hit.date>=o.date)focus='执行时点'
      if(/未记录|未补充|信息缺失|未提供|缺少信息|信息不透明/.test(reflection))reflection=''
      const notes={
       '执行时点':r.hit&&r.hit.date>o.date&&!r.hit.conflict?'如果你原本想等正式披露，这份公告无法证明当时已满足条件。即便后来预期兑现，也要单独检查执行过程。':'把最早看到消息、阅读原文和成交的时间分别记下来，才看得出原定条件是否先于行动。',
       '来源独立性':/大佬|跟着|老师|朋友|听说|群|转发/.test(cues)?'如果所有报道都引用了同一条消息，实质上仍只有一个来源。可以再找一份独立披露，核对事件、涉及对象和日期是否一致。':'多篇报道可能引用同一份公告。可以沿引用找到原始出处，再核实有没有独立证据。',
       '统计口径':r.num?'即使复述的百分比准确，也要确认你当时比较的是同一期间、同一指标和当时可得的版本。':'先核对报告期，再区分累计与单季、实际值与预期值。相似的数字可能回答了不同的问题。',
       '结果偏差':'把后来发生的事先遮住，只凭操作前能找到的材料再做一次判断。答案若变了，值得看是哪条事后信息影响了回忆。'
      }
      const text=notes[focus]?focus+' · '+notes[focus]+(reflection?' '+reflection:''):reflection
      if(slot.isConnected&&text){slot.textContent='小k分析 · '+text;o.publicComment={basis,text:slot.textContent};persist(item)}
      else slot.textContent='已按公开数据核对，未生成额外追问。'
     }catch{slot.textContent='已按公开数据核对，本机 AI 解读暂不可用。'}
    }
   }catch(err){if(!el.isConnected)return;refresh(true);result.innerHTML='';status.textContent=err.message+' 本次核验未完成。'}
   finally{btn.disabled=false}
  }
 }
 return {query,mount,virtual,link,render}
})()
