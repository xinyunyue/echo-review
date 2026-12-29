'use strict'
const Desk=(()=>{
const J=Journal,uid=()=>crypto.randomUUID(),formats='.xlsx,.csv,.txt,.tsv,.json',images='.png,.jpg,.jpeg,.webp'
const template={bars:'日期,开盘,最高,最低,收盘,成交量(手)\n2024-06-03,10,10.4,9.9,10.2,12000\n2024-06-04,10.2,10.3,9.8,10,14100\n2024-06-05,10,10.1,9.6,9.8,12500\n2024-06-06,9.8,10.2,9.7,10.1,18400\n2024-06-07,10.1,10.5,10,10.4,16900',
 ops:'日期,成交时间,操作,成交价,股数,费用,盈亏,当时信息,假设,操作理由,后续变化\n2024-06-04,10:20,买入,10,200,5,,看到新品发布,新品能带动订单增长,想验证需求变化,还没有看到订单数据\n2024-06-05,11:00,加仓,9.8,100,5,,群内转发门店排队图片,需求增加,价格回落,图片日期未核实\n2024-06-07,14:30,卖出,10.4,300,5,125,,,,订单数据仍待核实'}
let records=[],storage,h,currentOp,picture=false,offset=0,dirty=false,masked=false,draftPoint=null
function access(method,value){
 return new Promise((resolve,reject)=>{
  if(!storage)return reject(Error('本地存储不可用'))
  const t=storage.transaction('journals',method==='getAll'?'readonly':'readwrite')
  const r=t.objectStore('journals')[method](value)
  t.oncomplete=()=>resolve(r.result)
  t.onabort=()=>reject(Error('本机存储不足或不可用'))
 })
}
async function init(){
 try{
  storage=await new Promise((resolve,reject)=>{
   const r=indexedDB.open('echo.personal',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('journals',{keyPath:'uid'})
   r.onsuccess=()=>resolve(r.result);r.onerror=reject
  })
  records=await access('getAll')
 }catch{storage=null}
}
async function persist(item){
 item.updated=Date.now()
 if(!records.includes(item))records.unshift(item)
 try{await access('put',item)}catch{item.temporary=true;toast('暂存于当前页面，刷新会丢失，请导出复盘。')}
}
async function reset(){if(storage)await access('clear')}
function download(name,content){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+content],{type:'text/plain;charset=utf-8'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function bindTemplates(){all('[data-tpl]').forEach(b=>b.onclick=()=>download(b.dataset.tpl==='bars'?'日线模板.csv':'操作模板.csv',template[b.dataset.tpl]))}
const examples='<button class="link" data-tpl="bars">日线模板 ↓</button>　<button class="link" data-tpl="ops">操作模板 ↓</button>'
const zone=type=>'<div class="drop" data-kind="'+type+'"><svg width="42" height="42" viewBox="0 0 42 42" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 26v6q0 4 4 4h22q4 0 4-4v-6M21 27V6m-9 9 9-9 9 9"/></svg><h2>'+({new:'导入你的 K 线',deals:'导入单只股票的交割单',ops:'导入操作记录',bars:'补充日线数据',image:'补充 K 线截图'})[type]+'</h2><p>'+(type==='image'?'PNG、JPG、WebP':['ops','deals'].includes(type)?'含日期与操作方向的 XLSX、CSV 或 TXT':type==='bars'?'含日期和开高低收的 XLSX、CSV 或 TXT':'日线表格 XLSX、CSV、TXT　或　截图 PNG、JPG')+'</p><button class="primary choose">选择文件</button>'+(type!=='image'?'<button class="outline paste">粘贴表格</button>':'')+'<input type="file" hidden accept="'+(type==='new'?formats+','+images:type==='image'?images:formats)+'"><small>也可拖入文件'+(['image','new'].includes(type)?'，或按 Ctrl + V 粘贴截图':'')+' · 最大 10 MB</small></div>'
function bindZone(){
 const z=main.querySelector('.drop')
 const box=dlg.open?dlg.querySelector('.drop'):z
 if(!box)return
 const input=box.querySelector('input')
 box.querySelector('.choose').onclick=()=>input.click()
 input.onchange=()=>{if(input.files[0])load(input.files[0],box.dataset.kind);input.value=''}
 box.ondragover=e=>{e.preventDefault();box.classList.add('drag')}
 box.ondragleave=()=>box.classList.remove('drag')
 box.ondrop=e=>{e.preventDefault();box.classList.remove('drag');if(e.dataTransfer.files.length===1)load(e.dataTransfer.files[0],box.dataset.kind);else toast('一次请选择一个文件')}
 const paste=box.querySelector('.paste')
 if(paste)paste.onclick=()=>{
  const type=box.dataset.kind
  popup('粘贴表格','<p class="mb">从表格中连同首行列名一起复制。</p><textarea rows="8" id="pasted" placeholder="'+(['ops','deals'].includes(type)?'日期,操作,成交价,股数,盈亏':'日期,开盘,最高,最低,收盘')+'"></textarea><button id="readPaste" class="primary full mt">预览数据</button>')
  $('#pasted').focus();$('#readPaste').onclick=()=>load(new File([$('#pasted').value],'粘贴记录.csv'),type)
 }
 bindTemplates()
}
function imports(type='new'){
 popup(type==='new'?'新建复盘':['ops','deals'].includes(type)?'批量录入':'补充材料',zone(type)+'<div class="center mt">'+examples+'</div>');bindZone()
}
function mayLeave(){return !dirty||tab!==3||!$('#jForm')||confirm('有内容尚未保存，确定放弃这些修改吗？')}
document.addEventListener('click',e=>{
 if(!e.target.closest('[data-profit]')&&e.target.closest('nav button,#jBack,#newOp,[data-op],#confirmImport')&&!mayLeave()){
  e.preventDefault();e.stopImmediatePropagation()
 }
},true)
window.addEventListener('beforeunload',e=>{if(dirty&&tab===3&&$('#jForm')){e.preventDefault();e.returnValue=true}})
document.addEventListener('paste',e=>{
 if($('#tour').open||tab!==3&&!dlg.open)return
 const box=(dlg.open?dlg:main).querySelector('.drop')
 if(dlg.open&&!box)return
 const file=e.clipboardData.files[0]
 if(file?.type.startsWith('image/')){
  e.preventDefault()
  load(file,box?.dataset.kind||(h&&!h.image?'image':'new'))
 }
})
const opts=(arr,v)=>arr.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('')
async function load(file,type){
 const target=h
 try{
  const d=await Sheet.read(file,type==='deals'?'ops':type),ops=['ops','deals'].includes(type),fresh=['new','deals'].includes(type)
  if(!fresh&&target!==h)return
  if(!fresh&&d.code&&h.code&&J.symbol(d.code)!==J.symbol(h.code))throw Error('证券代码与当前复盘不一致。')
  if(ops){
   d.rows.forEach(o=>J.validate(o,fresh?null:h))
   if((fresh?0:h.ops.length)+d.rows.length>500)throw Error('同一复盘最多 500 条操作。')
  }
  if(type==='bars')h.ops.forEach(o=>J.validate(o,{bars:d.rows}))
  const key=o=>[o.date,o.time,o.side,o.price,o.qty].join('|')
  const keys=new Set(ops&&!fresh?h.ops.map(key):[])
  const dup=ops&&d.rows.some(o=>{if(keys.has(key(o)))return true;keys.add(key(o));return false})
  const item=d.image?'<img class="thumb" alt="待导入的截图" src="'+d.image+'"><p>截图保留原图，点选位置后手填日期、成交价。补充日线表后可计算涨跌幅。</p>':
   '<h3>'+d.rows.length+(ops?' 笔操作':' 根日线')+'　'+d.rows[0].date+' 至 '+d.rows.at(-1).date+'</h3><div class="quote tiny">'+(ops?'日期　·　方向　·　价格　·　数量　·　盈亏':'日期　·　开　·　高　·　低　·　收')+d.rows.slice(0,4).map(x=>'<p>'+[x.date,...(ops?[x.side,x.price,x.qty,x.gain==null?'—':x.gain+x.unit]:[x.open,x.high,x.low,x.close])].map(y=>esc(y??'—')).join('　')+'</p>').join('')+'</div>'
  popup('确认导入',item+'<div class="gap mt">'+(fresh?'<label>标的名称或别名<input id="jTitle" maxlength="42" value="'+esc((d.name||d.code||file.name.replace(/\.[^.]+$/,'')).slice(0,42))+'"></label><label>证券代码（联网查询用）<input id="stockCode" maxlength="18" placeholder="选填，沪深 A 股六位代码" value="'+esc(d.code)+'" '+(d.code?'readonly':'')+'></label>':'<p>添加至「'+esc(h.title)+'」 · 请确认标的一致</p>')+
   (!ops&&!d.image?'<label>日线价格口径<select id="adj">'+opts(['未知','不复权','前复权','后复权'])+'</select></label><small>复权方式会影响成交价对比。使用不复权日线可直接对照历史成交。</small>':'')+
   (ops?'<p>按日期和时间追加，同日缺时间时按录入顺序。相同价格、数量的多笔成交请逐条核对。</p>':'')+
   (dup?'<label class="warm"><input type="checkbox" id="dup"> 含可能重复的成交，确认仍全部追加</label>':'')+'<button class="primary full" id="confirmImport">确认导入</button></div>')
  $('#confirmImport').onclick=async e=>{
   if($('#dup')&&!$('#dup').checked)return toast('请先核对疑似重复成交。')
   if(fresh&&!$('#jTitle').value.trim())return toast('请填写标的或别名')
   e.currentTarget.disabled=true
   if(fresh)h={uid:uid(),title:$('#jTitle').value.trim(),ops:[],bars:[],image:'',code:J.symbol($('#stockCode').value),simulation:/虚构|虚拟|模拟日线|SIM-/i.test([file.name,d.name,d.code].join(' '))}
   if(!h.code&&d.code)h.code=d.code
   if(ops)h.ops=J.sort([...h.ops,...d.rows.map(x=>({...x,uid:uid(),file:file.name}))])
   else if(d.image){h.image=d.image;h.imgFile=file.name}
   else Object.assign(h,{bars:d.rows,volUnit:d.volUnit,adj:$('#adj').value,file:file.name})
   picture=!!d.image||!!h.image&&!h.bars.length
   dlg.close();navTo(h,ops?h.ops[0]:fresh?null:currentOp)
   await persist(h)
  }
 }catch(e){toast(e.message||'无法读取文件，请对照模板检查。')}
}
function navTo(item,o){
 dirty=false
 tab=3;ticket++;all('nav button').forEach(x=>x.classList.toggle('on',x.dataset.nav==='3'))
 h=item;masked=false;offset=Math.max(0,h.bars.length-60);show(o)
 window.scrollTo(0,0)
}
function personalList(){
 return records.slice().sort((a,b)=>b.updated-a.updated).map(item=>'<div class="wrap between hist"><button class="jopen" data-open="'+item.uid+'"><strong>'+esc(item.title)+'</strong> '+(item.demo?badge('模拟操作'):badge(item.bars.length?item.bars.length+' 根日线':item.image?'截图':'交割单','blue'))+'<p>'+item.ops.length+' 笔操作　·　'+(item.ops.at(-1)?.date||'待记录')+(item.temporary?'　未持久保存':'')+'</p></button><div class="row"><button class="link" data-open="'+item.uid+'">继续复盘 →</button><button class="sub" data-remove="'+item.uid+'">删除</button></div></div>').join('')
}

function preview(c,short=false){
 const bars=c.bars.filter(b=>b.date<c.day).slice(short?-15:-34)
 return chart(bars,c.ops.filter(o=>o.date<c.day),'',true)
}
async function realExample(c){
 let item=records.find(x=>x.realTrial&&x.code===c.code)
 if(!item){
  item={uid:uid(),title:c.name+(c.practice?' · 模拟交割单':' · 真实行情体验'),realTrial:true,demo:true,code:c.code,ops:c.ops.map(o=>({...o,uid:uid()})),bars:c.bars,adj:'不复权',file:'腾讯行情 · 历史快照',source:c.source,url:c.url,secondary:c.secondary,volUnit:'手'}
  await persist(item)
 }
 picture=false;navTo(item,item.ops.find(x=>x.date===c.day&&x.side==='加仓')||item.ops[0]);focusEdit()
}
function emptyMarket(panel,d){
 if(Research.virtual(h)||location.protocol==='file:'){
  panel.innerHTML='<h2>补充行情</h2><button id="attachBars" class="link">导入日线</button>'
  $('#attachBars').onclick=()=>imports('bars')
  return
 }
 const code=Analyst.supported(h.code)?h.code:''
 panel.innerHTML='<div class="wrap between"><h2>日 K 线</h2><button id="attachBars" class="link">导入日线</button></div><p class="mt">已导入成交，可补充这一段的行情。</p><div class="wrap mt">'+(code?'<b>'+code+'</b>':'<input id="quoteCode" placeholder="沪深六位股票代码" maxlength="6" aria-label="沪深股票代码">')+'<button class="light" id="prices">联网加载日线</button></div><small>'+(typeof WebReview!=='undefined'?'向本站提交证券代码和操作日期，查询腾讯不复权日线。':'按代码和日期范围查询腾讯不复权日线。')+'不会上传交割单。</small><p id="marketMsg" role="status"></p>'
 $('#attachBars').onclick=()=>imports('bars')
 $('#prices').onclick=async e=>{
  const item=h,b=e.currentTarget,msg=$('#marketMsg'),c=code||$('#quoteCode').value.trim()
  b.disabled=true;msg.textContent='正在加载行情…'
  try{
   const r=await Research.query('candles',c,d)
   if(!b.isConnected)return
   if(item.ops.some(x=>!r.bars.some(y=>y.date===x.date)))throw Error('日线没有覆盖全部操作日期，请导入完整日线或检查停牌、日期与代码。')
   msg.textContent=''
   if(!confirm('查到 '+(r.name||c)+'（'+c+'）共 '+r.bars.length+' 根日线，确认与本次交易一致？'))return
   Object.assign(item,{code:c,bars:r.bars,file:'腾讯行情 · '+r.fetched.slice(0,10),marketUrl:r.url,volUnit:'手',adj:'不复权'})
   picture=false;paint(true);persist(item)
  }catch(err){msg.textContent=err.message}
  finally{b.disabled=false}
 }
}
function linked(n){
 const item=records.find(x=>x.uid===n.doc)
 return {item,o:item?.ops.find(x=>x.uid===n.op)}
}
function outcome(n){
 const {item,o}=linked(n)
 return Analyst.performance(item,o)
}
function detail(n){
 const {item,o}=linked(n),p=outcome(n)
 let html='<div class="noteDetail gap"><p class="noteFull">'+esc(n.text)+'</p>'
 if(item&&o){
  const i=item.bars.findIndex(x=>x.date===o.date),start=Math.max(0,Math.min(i-30,item.bars.length-60))
  const turns=o.turns||keys.map((k,i)=>({question:names[i],answer:o[k]})).filter(x=>x.answer)
  html+='<div><b>'+esc(p.label)+'　'+esc(p.value)+'</b>'+(p.cost?'<small>盈亏 '+money(p.gain)+' ÷ 成本 '+money(p.cost)+'。'+(p.label.includes('本轮')?'本轮从建仓到清仓，按全部买入成本计算。':'按移动平均成本分摊。')+(p.missing?'缺失费用按零。':'')+'</small>':'')+'</div>'+
   '<h3>日 K 线 · '+esc(o.date)+'</h3>'+(item.bars.length?chart(item.bars.slice(start,start+60),item.ops,o.date):item.image?'<img class="thumb" src="'+esc(item.image)+'" alt="交易截图">':'<p>这份记录还没有日线，可回到交易补充。</p>')+
   '<h3>操作记录</h3><div class="scroll"><table><thead><tr><th>时间</th><th>方向</th><th>成交价</th><th>数量</th><th>费用</th></tr></thead><tbody>'+item.ops.map(x=>'<tr class="'+(x===o?'focus':'')+'">'+[x.date+' '+(x.time||''),x.side,x.price,x.qty,x.fee].map(v=>'<td>'+esc(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
   '<h3>复盘对话</h3>'+(turns.map(t=>'<div><small>小k　'+esc(t.question)+'</small><p class="myReply">'+esc(t.answer||'已跳过')+'</p></div>').join('')||'<p>这笔交易没有保存对话。</p>')+
   (o.publicData?.day===o.date&&o.publicData.code===item.code?'<h3>公开资料核验</h3>'+Research.render(o.publicData,o)+(o.publicComment?.basis===snapshotKey(item,o)?'<p>'+esc(o.publicComment.text)+'</p>':''):'')+
   '<button class="light" id="toOp">回到这笔交易 →</button>'
 }else html+='<small>未关联可回看的交易。</small>'
 popup(esc(n.title),html+'</div>')
 dlg.scrollTop=0
 if($('#toOp'))$('#toOp').onclick=()=>{dlg.close();reopen(n.doc,n.op)}
}

function home(){
 dirty=false;h=null;currentOp=null
 main.innerHTML='<div class="welcome"><div><h1>今天，想聊哪笔交易？</h1><p>我是小k，你的投资好朋友~</p></div><button id="meet" aria-label="重看入场引导">'+fox('wave',128)+'</button></div>'+
 '<div class="grid landing"><section class="card">'+zone('new')+'<button class="light full mt" id="deals">直接导入交割单</button><div class="wrap between mt tiny"><span>每次导入一只股票，读取首个工作表</span><div>'+examples+'</div></div></section>'+
 '<section class="card example"><div class="row between"><h2>跟小k试一笔</h2>'+badge('真实行情 · 模拟成交','warm')+'</div><select id="caseChoice" aria-label="选择历史行情示例"></select><p id="caseQuestion"></p><div id="mini"></div><div class="steps"><span>① 核对成交</span><span>② 回忆判断</span><span>③ 保存笔记</span></div><button class="light full" id="realTrial">开始体验 →</button></section></div>'+
 '<section class="card mt"><div class="row between"><h2>近期复盘</h2>'+badge(storage?'共 '+records.length+' 份':'仅当前页面有效',storage?'':'warm')+'</div>'+(personalList()||'<p class="mt">第一次来？导入一份日线表，或者从上面的真实行情示例开始。</p>')+'</section>'
 $('#deals').onclick=()=>imports('deals')
 $('#meet').onclick=tutorial
 bindZone()
 all('[data-open]').forEach(b=>b.onclick=()=>{const item=records.find(x=>x.uid===b.dataset.open);picture=!!item.image&&!item.bars.length;navTo(item,item.ops.find(x=>x.uid===item.last)||item.ops[0])})
 all('[data-remove]').forEach(b=>b.onclick=()=>{
  popup('删除这份复盘？','<p>日线、截图和操作将从本浏览器移除。已保存的复盘笔记会保留。</p><button id="remove" class="outline mt">确认删除</button>')
  $('#remove').onclick=async()=>{try{if(storage)await access('delete',b.dataset.remove);records=records.filter(x=>x.uid!==b.dataset.remove);dlg.close();home()}catch{toast('无法删除，请稍后重试')}}
 })
 const chooser=$('#caseChoice'),trial=new URLSearchParams(location.search).get('test')
 const practice=typeof tradeCases!=='undefined'&&(trial==='1'||tradeCases.some(c=>c.code===trial))
 const choices=practice?tradeCases:realCases
 if(!choices.length){
  $('.example').innerHTML='<h2>导入一笔交易，和小k聊聊</h2><p>本地示例行情尚未准备好，或校验未通过。仍可导入自己的日线和脱敏交割单。</p><p>如需加载教学案例，按 README 运行 npm run samples 后重启服务。</p><a href="https://xiaok-notes.vercel.app/" target="_blank" rel="noopener noreferrer">在线体验教学案例 ↗</a>'
  return
 }
 chooser.innerHTML=choices.map(c=>'<option value="'+c.code+'">'+esc(c.name)+'</option>').join('')
 if(practice){
  $('.example h2').textContent='模拟交割单'
  if(trial!=='1')chooser.value=trial
  $('.steps').textContent='每组 5 笔 · 模拟费用每笔 5 元'
 }
 function refresh(){
  const c=choices[chooser.selectedIndex]
  $('#mini').innerHTML=preview(c)
  $('#caseQuestion').textContent=c.question
  $('#realTrial').textContent='复盘 '+c.day.slice(5).replace('-',' 月 ')+' 日的加仓 →'
  $('#realTrial').onclick=()=>realExample(c)
 }
 chooser.onchange=refresh;refresh()
}
function exists(doc,op){return records.some(i=>i.uid===doc&&i.ops.some(o=>o.uid===op))}
function reopen(doc,op){
 const item=records.find(x=>x.uid===doc)
 if(!item)return
 picture=!!item.image&&!item.bars.length;navTo(item,item.ops.find(x=>x.uid===op));focusEdit()
}
function oldNotes(){
 return records.flatMap(item=>item.ops.filter(o=>o.lesson).map(o=>({title:item.title,op:o.uid,doc:item.uid,date:o.date,side:o.side,text:o.lesson})))
}
function focusEdit(){
 const target=$('#jForm')
 target.focus({preventScroll:true})
 target.scrollIntoView({block:'start'})
}
const money=n=>n==null?'—':(n>0?'+':'')+amount(n)+' 元'
const pct=n=>(n>0?'+':'')+n.toFixed(2)+'%'
function chart(bars,ops,date,mini=false){
 if(!bars.length)return '<p class="quote">操作日前没有可展示的日线。</p>'
 const W=mini?480:760,H=mini?150:326,L=mini?14:70,B=mini?123:218,R=W-L-(mini?14:10)
 const low=Math.min(...bars.map(x=>x.low)),high=Math.max(...bars.map(x=>x.high)),spread=high-low||.1
 const vol=Math.max(1,...bars.map(x=>x.vol)),dx=R/bars.length,y=n=>28+(high-n)/spread*(B-28)
 const labels=mini?2:5
 let g='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="日 K 线，红涨绿跌">'
 for(let i=0;i<5;i++){
  const v=high-i*spread/4
  g+='<path d="M'+L+' '+y(v)+'H'+W+'" stroke="#e9eef5"/>'+(mini?'':'<text x="0" y="'+(y(v)+4)+'">'+v.toFixed(2)+'</text>')
 }
 bars.forEach((b,i)=>{
  const x=L+(i+.5)*dx,w=Math.min(dx*.65,20),c=b.close>=b.open?'#df5255':'#0d9984'
  if(date===b.date)g+='<rect x="'+(x-dx/2)+'" width="'+dx+'" height="'+(H-20)+'" fill="#315cf51a"/><path d="M'+x+' 0V'+(mini?123:300)+'" stroke="#315cf5" stroke-dasharray="4 3"/>'
  g+='<path d="M'+x+' '+y(b.high)+'V'+y(b.low)+'" stroke="'+c+'"/><rect x="'+(x-w/2)+'" y="'+y(Math.max(b.open,b.close))+'" width="'+w+'" height="'+Math.max(1.4,Math.abs(y(b.open)-y(b.close)))+'" fill="'+c+'"/>'
  if(!mini&&b.vol!=null)g+='<rect x="'+(x-w/2)+'" y="'+(295-b.vol/vol*53)+'" width="'+w+'" height="'+b.vol/vol*53+'" fill="'+c+'" opacity=".6"/>'
  const dayOps=ops.filter(o=>o.date===b.date)
  if(dayOps.length){
   const cy=y(b.high)-15
   g+='<circle cx="'+x+'" cy="'+cy+'" r="11" fill="#315bf4"/><text x="'+x+'" y="'+(cy+4)+'" text-anchor="middle" style="fill:white;font-size:13px">'+(dayOps.length>1?dayOps.length:dayOps[0].side[0])+'</text>'
  }
  if(i%Math.max(1,Math.ceil((bars.length-1)/(labels-1)))===0&&i<bars.length-3||i===bars.length-1)
   g+='<text x="'+Math.max(45,Math.min(W-43,x))+'" y="'+(H-4)+'" text-anchor="middle">'+b.date+'</text>'
 })
 return g+'</svg>'
}
const fmtBar=b=>b?b.date+'　开 '+b.open+'　高 '+b.high+'　低 '+b.low+'　收 '+b.close+(b.vol!=null?'　量 '+b.vol+' '+h.volUnit:''):'移动查看，点击选择操作日'
function protect(on){
 masked=on
 $('.jledger').hidden=on
 $('#jExport').parentElement.hidden=on
 $('#jForm [name=gain]').closest('label').hidden=on
 if(on)picture=false
 else if(!h.bars.length)picture=!!h.image
 paint(true)
}
function paint(center=false){
 const panel=$('#jp'),d=$('#jDate').value,idx=h.bars.findIndex(b=>b.date===d)
 if(masked&&currentOp){
  const bars=h.bars.filter(b=>b.date<d).slice(-60)
  panel.innerHTML='<div class="wrap between mb"><h2>回到 '+esc(d)+'</h2>'+badge('仅看操作前','green')+'</div>'+
   '<div id="candles">'+(bars.length?chart(bars,h.ops.filter(o=>o.date<d),d):'<p class="quote">暂无操作前日线。截图和后续记录会在回忆后展示。</p>')+'</div>'+
   '<div class="wrap between sub"><span>已收起当日及之后的行情、截图和盈亏</span>'+(!$('#jForm').hidden?'<button id="reveal" type="button" class="link">查看完整记录</button>':'')+'</div>'
  if($('#reveal'))$('#reveal').onclick=()=>protect(false)
  return
 }
 if(!h.bars.length&&!h.image)return emptyMarket(panel,d)
 const bars=masked?h.bars.filter(b=>b.date<d):h.bars
 if(masked&&picture)picture=false
 if(center&&idx>=0)offset=idx-30
 offset=Math.min(Math.max(0,offset),Math.max(0,bars.length-60))
 const win=bars.slice(offset,offset+60)
 panel.innerHTML='<div class="wrap between mb"><div class="row"><h2>'+(picture?'截图标记':'日 K 线')+'</h2>'+badge(picture?'手动定位':h.adj+' · '+h.bars.length+' 根')+'</div><div class="wrap">'+
 (h.bars.length&&h.image?'<button class="link" id="swap">'+(picture?'看日线':'看截图')+'</button>':'')+
 (!h.image?'<button id="attach" class="link">＋ 补充截图</button>':!h.bars.length?'<button id="attach" class="link">＋ 补充日线</button>':'')+
 (h.bars.length&&!picture?'<label><input type="checkbox" id="blind" '+(masked?'checked':'')+'> 只看操作前</label>':'')+'</div></div>'+
 (picture?'<p class="sub mb">点击原图标记位置，再填写实际日期和价格。图片仅供对照，不识别图中文字。</p><div id="photo"><img alt="本机导入的 K 线图" src="'+h.image+'">'+[...h.ops.filter(o=>o!==currentOp),draftPoint].filter(o=>o?.x!=null).map(o=>'<span style="left:'+o.x*100+'%;top:'+o.y*100+'%" class="'+(o===draftPoint?'active':'')+'">'+(o===draftPoint?(currentOp?.side[0]||'+'):o.side[0])+'</span>').join('')+'</div><button class="link tiny" id="unmark">清除当前标记</button>':
 '<div class="sub" id="jQuote">'+(masked?'已隐藏操作当日及之后的日线':fmtBar(h.bars[idx]))+'</div><div id="candles">'+chart(win,masked?h.ops.filter(o=>o.date<d):h.ops,d)+'</div>'+
 (bars.length>60?'<label class="row tiny">平移<input type="range" id="pan" min="0" max="'+(bars.length-60)+'" value="'+offset+'"></label>':'')+'<div class="wrap between sub"><span>'+(masked?'取消勾选后可重新选点':'点击 K 线选日期，蓝点表示已保存的操作')+'</span><span>'+esc(h.file)+(h.marketUrl?' '+Research.link(h.marketUrl,'原始日线'):'')+'</span></div>')
 if($('#blind'))$('#blind').onchange=e=>currentOp?protect(e.target.checked):(masked=e.target.checked,paint(true))
 if($('#swap'))$('#swap').onclick=()=>{masked=false;picture=!picture;paint(true)}
 if($('#attach'))$('#attach').onclick=()=>imports(picture?'bars':'image')
 if($('#pan'))$('#pan').onchange=e=>{offset=+e.target.value;paint()}
 if(picture){
  $('#photo').onclick=e=>{
   const r=e.currentTarget.getBoundingClientRect()
   if($('#jForm').hidden)return toast('请先返回交易详情，再调整标记。')
   dirty=true;draftPoint={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
   paint();$('#jDate').focus({preventScroll:true})
  }
  $('#unmark').onclick=()=>{if($('#jForm').hidden)return toast('请先返回交易详情。');dirty=true;draftPoint=null;paint()}
 }else{
  const svg=$('#candles svg')
  if(!svg)return
  const at=e=>{const r=svg.getBoundingClientRect();return win[Math.floor(((e.clientX-r.left)/r.width*760-70)/680*win.length)]}
  svg.onpointermove=e=>{$('#jQuote').textContent=fmtBar(at(e))}
  svg.onpointerleave=()=>{$('#jQuote').textContent=masked?'已隐藏操作当日及之后的日线':fmtBar(h.bars[idx])}
  if(!masked)svg.onclick=e=>{const b=at(e);if(b){const saved=h.ops.find(x=>x.date===b.date);if(saved&&!dirty){show(saved,true);focusEdit();return}if($('#jForm').hidden)return toast('请先返回交易详情，再修改日期。');dirty=true;$('#jDate').value=b.date;paint();if(currentOp)toast('正在修改这笔操作的日期，保存后生效。')}}
 }
}

function table(){
 const a=J.accounting(h.ops)
 const rows=h.ops.map(o=>{
  const value=o.gain!=null?o.gain:a.map[o.uid]
  const pnl=value==null?'—':'<button data-profit="'+o.uid+'" class="'+(value>0?'up':value<0?'down':'')+'">'+(o.gain!=null?esc(J.facts(h,o).declared):money(value)+' <small>估算</small>')+'</button>'
  return '<tr data-op="'+o.uid+'" class="'+(o===currentOp?'focus':'')+'"><td>'+o.date+' '+esc(o.time)+'</td><td class="'+(J.passive(o)?'':J.enter(o)?'up':'down')+'">'+o.side+'</td><td>'+(o.price??'—')+'</td><td>'+(o.qty??'—')+'</td><td>'+pnl+'</td><td><button class="link">编辑</button></td></tr>'
 }).join('')
 return '<section class="card jledger"><div class="wrap between mb"><h2>操作记录　'+h.ops.length+'</h2><div class="wrap"><button class="link" id="addOps">导入交割记录</button><button id="newOp" class="light">＋ 新增操作</button></div></div>'+
 (rows?'<div class="scroll"><table><thead><tr><th>操作时间</th><th>方向</th><th>成交价</th><th>数量</th><th>盈亏</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div><details class="mt"><summary>'+(a.invalid?'查看盈亏说明':'累计卖出盈亏（估算） '+money(a.realized)+'　剩余 '+a.qty+' 股')+'</summary><p class="sub">'+(a.invalid?esc(a.invalid)+'。':'')+'单笔优先展示你填写或导入的盈亏。累计值按成交和移动平均成本另算，费用留空按零，不含分红和浮动盈亏。</p></details>':'<div class="quote">在图上点选日期，或导入成交记录。'+examples+'</div>')+'</section>'
}
function explain(o){
 const a=J.accounting(h.ops),value=a.map[o.uid]
 popup('这笔盈亏怎么算？','<div class="gap">'+(o.gain!=null?'<p>你填写或导入的盈亏为 <b>'+esc(J.facts(h,o).declared)+'</b>，表格优先显示这个数字。</p>':'')+
 (value!=null?'<p>按成交估算为 <b>'+money(value)+'</b>。</p><p>卖出 '+o.qty+' 股 × '+o.price+' 元，减去卖出费用 '+amount(o.fee||0)+' 元和分摊的持股成本 '+amount(Math.round(o.qty*o.price*100)/100-(o.fee||0)-value)+' 元。</p>':'<p>没有足够的卖出成交或持仓成本，无法单独估算这笔盈亏。</p>')+
 '<small>成本按移动加权平均法分摊，包含已录入的买入费用。两种数字不会相加。</small></div>')
}
function fields(o){
 const num=(k,label,ph)=>'<label>'+label+'<input name="'+k+'" inputmode="decimal" value="'+esc(o[k])+'" placeholder="'+ph+'"></label>'
 return '<form id="jForm" tabindex="-1" class="card gap"><div class="row between"><h2>'+(currentOp?'编辑这笔操作':'记录一笔操作')+'</h2></div>'+
 '<div class="duo"><label>操作日期<input required type="date" max="'+J.isoToday()+'" id="jDate" name="date" value="'+esc(o.date)+'"></label><label>时间<input type="time" name="time" value="'+esc(o.time)+'"></label></div>'+
 '<div class="duo"><label>操作<select name="side">'+opts(J.sides,o.side)+'</select></label><label>盈亏 <span class="sub">亏损填负数</span><div class="junit"><input name="gain" inputmode="decimal" placeholder="如 -350" value="'+esc(o.gain)+'"><select aria-label="盈亏单位" name="unit">'+opts(['元','%'],o.unit)+'</select></div></label></div>'+
 '<div id="fills"><div class="trio">'+num('price','成交价','元')+num('qty','成交数量','股')+num('fee','合计费用','元')+'</div></div>'+
 '<div class="say">'+fox('wave',76)+'<p>'+(h.realTrial&&o.side==='加仓'&&(o.hyp||o.reference?.hyp)&&!o.turns?.length?'先核对模拟成交，点「和小k聊聊」。你可以自己回答，也可以试试四句模拟回答。':'先核对一下这笔操作。准备好了，我们再聊聊当时的想法。')+'</p></div>'+
 '<div class="wrap between"><button class="outline" type="submit">保存交易</button><button class="primary" type="submit" value="chat">'+(o.turns?.length?'继续和小k聊':'和小k聊聊')+' →</button></div>'+
 (o.reviewed===snapshotKey(h,o)&&o.uid?'<button type="button" class="link" id="showLast">查看上次复盘</button>':'')+
 (currentOp?'<button type="button" class="sub" id="deleteOp">删除本笔操作</button>':'')+'</form>'
}
function show(o,selected=false){
 masked=false
 dirty=false
 currentOp=o||null;draftPoint=o?.x!=null?{x:o.x,y:o.y}:null
 main.innerHTML='<div class="wrap top between"><div class="wrap"><button class="link" id="jBack">‹ 我的复盘</button><h1>'+esc(h.title)+'</h1>'+badge(h.foxDemo?'模拟行情 · 模拟操作':h.demo?'真实行情 · 模拟操作':h.temporary?'临时记录':'个人记录',h.demo||h.temporary?'warm':'green')+'</div><div class="wrap">'+(h.source?'<a target="_blank" rel="noreferrer" href="'+esc(h.source)+'">日线来源 ↗</a>':'')+(h.url||h.secondary?'<a target="_blank" rel="noreferrer" href="'+esc(h.url||h.secondary)+'">'+(h.url?'财报原文':'日线复核')+' ↗</a>':'')+'<button class="outline" id="jExport">导出复盘</button></div></div>'+
 '<div class="grid journal"><div class="stack"><section class="card" id="jp"></section>'+table()+'</div><div id="conversation"><button id="editAgain" class="link mb" hidden>‹ 返回交易详情</button>'+fields(o||{})+'<section class="card gap" id="talk" hidden></section><section class="card gap" id="report" hidden></section></div></div>'
 $('#jBack').onclick=()=>nav(3)
 $('#jExport').onclick=exportReview
 $('#addOps').onclick=()=>imports('ops')
 $('#newOp').onclick=()=>{masked=false;show();focusEdit()}
 bindTemplates()
 all('[data-op]').forEach(row=>row.onclick=()=>{show(h.ops.find(x=>x.uid===row.dataset.op),true);focusEdit()})
 all('[data-profit]').forEach(b=>b.onclick=e=>{e.stopPropagation();explain(h.ops.find(x=>x.uid===b.dataset.profit))})
 if($('#showLast'))$('#showLast').onclick=()=>{if(mayLeave()){dirty=false;report(h,o)}}
 if($('#deleteOp'))$('#deleteOp').onclick=()=>{
  popup('移除这笔操作？','<p>这笔操作的对话会移除，已保存的复盘笔记会保留。其他记录将重新核算。</p><button id="doDelete" class="outline mt">确认移除</button>')
  $('#doDelete').onclick=()=>{h.ops=h.ops.filter(x=>x!==o);dlg.close();persist(h);show(h.ops[0])}
 }
 const form=$('#jForm')
 form.oninput=()=>{dirty=true}
 const adjust=()=>$('#fills').hidden=J.passive({side:form.elements.side.value})
 form.elements.side.onchange=adjust;adjust()
 $('#jDate').onchange=()=>paint(true)
 form.onsubmit=e=>{
  e.preventDefault()
  try{
   if(!o&&h.ops.length>=500)throw Error('同一复盘最多 500 笔操作')
   const x=Object.fromEntries(new FormData(form))

   for(const k of ['qty','price','fee','gain'])x[k]=J.passive(x)&&k!=='gain'?null:J.numeric(x[k])
   J.validate(x,h)
   const next={...o,...x,x:draftPoint?.x,y:draftPoint?.y,uid:o?.uid||uid(),file:o?.file||'手动录入',rev:(o?.rev||0)+1}
   if(o&&['date','time','side','price','qty','gain','fee','unit'].some(k=>o[k]!==next[k])){delete next.reviewed;delete next.ai}
   if(o)h.ops[h.ops.indexOf(o)]=next;else h.ops.push(next)
   h.ops=J.sort(h.ops);h.last=next.uid;masked=false;show(next,e.submitter?.value==='chat')
   if(e.submitter?.value==='chat')begin(h,next)
   else{persist(h);toast('交易已保存')}
  }catch(err){toast(err.message)}
 }
 if(o&&(selected||h.realTrial&&!o.reviewed))protect(true);else paint(true)
}

const keys=['why','info','hyp','later']
const names=['当时的理由','信息来源','原先的预期','后来的变化']
const short=(s,n=54)=>s&&s.length>n?s.slice(0,n)+'…':s
function warmQuestion(o,i){
 const when=+o.date.slice(5,7)+' 月 '+ +o.date.slice(8)+' 日'
 const action=J.passive(o)?'选择了'+o.side:(o.price?'以 '+o.price+' 元':'')+o.side+'了'+(o.qty?' '+o.qty+' 股':'')
 if(!i)return when+'，你'+action+'。还记得当时做这个决定的原因吗？'
 if(i===1){
  if(/截图|转发|群里|朋友/.test(o.why))return '还记得那条消息最早的出处吗？'
  if(/回调|下跌|跌|价格|便宜/.test(o.why))return '除了价格变化，还有什么信息影响了你的决定？'
  return '我们往前想一步。当时你手里有哪些信息？'
 }
 if(i===2)return /订单|销量|业务|利润/.test(o.info+o.why)?'你原本期待这些数据发生什么变化？':'你当时期待发生什么，才觉得这个判断站得住？'
 return '我们再把时间往后拨。后来有什么事，让你改变或保留了最初的想法？'
}
async function ask(payload){
 if(typeof WebReview!=='undefined')return WebReview.ask(payload)
 if(location.protocol==='file:')throw Error('OFFLINE')
 const r=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(90000)})
 const d=await r.json()
 if(!r.ok)throw Error(d.error||'OFFLINE')
 return d
}
const errorHint=e=>({BUSY:'本机模型正忙',OFFLINE:'本机模型未连接',BOUNDARY:'只聊历史决定，跳过预测和交易指令',INVALID:'这次回答没通过核验'})[e.message]||'本机模型暂不可用'
function respond(o,i){
 const recent=o.turns.at(-1)?.answer
 if(!i||i===4)return ''
 if(!recent||/不记得|记不清|忘了|不确定/.test(recent))return '没关系，这里先留白。'
 if(i===1&&/担心|害怕|紧张|焦虑|怕|慌/.test(recent))return '谢谢你愿意说出当时的感受。'
 if(i===2&&/没.*(原文|核实)|只看.*截图/.test(recent))return '那我们先把这条消息标成待核实。'
 if(i===3)return '我记下你的预期了。'
 return i===1?'好，我们再往前想一步。':'我记下了。'
}
function chat(item,o){
 const box=$('#talk')
 const active=()=>tab===3&&h===item&&currentOp===o&&box.isConnected
 let seq=0
 const draw=(pending=false)=>{
  if(!active())return
  const i=o.turns.length,k=keys[i]
  const ref=o.reference?.[k]
  protect(i<3)
  if(i<3&&$('#reveal'))$('#reveal').remove()
  const earlier=i===3&&!pending&&Notebook.earlier(records,item,o)
  const msg=i<4?(respond(o,i)+(o.pendingAsk||warmQuestion(o,i)).replace(/^我们往前想一步。/,'')):'谢谢你把这次经历说给我听。我们一起看看，哪些是当时就知道的，哪些是后来才知道的。'
  box.innerHTML='<div class="row between"><h2>和小k聊聊</h2>'+badge(i<4?(i+1)+' / 4 · '+names[i]:'回忆已整理','green')+'</div>'+
  (i?'<details class="dialogue"><summary>之前的对话 · '+i+' 条</summary>'+o.turns.map((t,j)=>'<div class="history"><small>小k　'+esc(t.question)+'</small><p>'+esc(t.answer||'已跳过')+'</p><button class="link tiny" data-revise="'+j+'">改一下</button></div>').join('')+'</details>':'')+
  (i&&o.turns.at(-1).answer?'<div class="myReply">'+esc(short(o.turns.at(-1).answer,82))+'</div>':'')+
  '<div class="say" aria-live="polite">'+fox(pending?'think':i===4?'happy':i?'listen':'wave',82)+'<div><b>小k</b><p>'+esc(pending?'我想想，接下来我们聊哪一点…':msg)+'</p></div></div>'+
  (i===3&&!pending?'<p class="phaseNote">现在可以对照后续行情和盈亏了。</p>':'')+
  (earlier?'<details class="memory"><summary>上次复盘同一标的，你留下了一句话</summary><small>'+esc(earlier.date)+' 的复盘笔记 · 事后记录</small><p>'+esc(earlier.text)+'</p><b>这次的决定，有用到这条经验吗？</b></details>':'')+
  (pending?'<button id="skipWait" class="link">直接用引导问题</button>':(o.aiHint?'<small>'+esc(o.aiHint)+'</small>':'')+
  (k?'<textarea id="answer" maxlength="300" rows="3" aria-label="'+names[i]+'" placeholder="想到什么就写什么，记不清可以跳过"></textarea>'+
   (ref&&!(i===1&&o.published>=o.date)?'<details><summary class="sub">查看原记录中的备注</summary><p>'+esc(ref)+'</p><button id="useRef" class="link tiny">引用这段话</button></details>':'')+
   (i===1?'<label>材料发布日期（可选）<input id="published" type="date" max="'+J.isoToday()+'" value="'+esc(o.published)+'"></label>':'')+
   '<div class="wrap between"><button id="skip" class="link">跳过</button><button id="send" class="primary">'+(i===3?'回答并复盘':'发送 →')+'</button></div>':'')+
   '<button id="finish" class="'+(k?'outline':'primary')+' full">'+(k?'直接生成复盘':'生成复盘')+'</button>')
  if(item.realTrial&&!pending&&!i&&o.reference?.hyp&&o.side==='加仓'){
   box.insertAdjacentHTML('beforeend','<button class="light full" id="trialAnswers">用四句模拟回答体验复盘</button>')
   $('#trialAnswers').onclick=()=>{
    if($('#answer').value.trim()&&!confirm('改用模拟回答？当前未发送的文字将被替换。'))return
    o.turns=keys.map((k,j)=>{const question=warmQuestion(o,j);o[k]=o.reference[k];return {question,answer:o[k]}})
    dirty=false;persist(item);analyse(item,o)
   }
  }
  if(!pending&&i>0)box.scrollIntoView({block:'nearest'})
  if(pending){
   $('#skipWait').onclick=()=>{seq++;o.aiHint='引导问题';draw()}
   return
  }
  if(k){
   $('#answer').oninput=()=>{dirty=true}
   if($('#published'))$('#published').oninput=()=>{dirty=true}
   if($('#useRef'))$('#useRef').onclick=()=>{$('#answer').value=ref;dirty=true;$('#answer').focus()}
   $('#answer').onkeydown=e=>{if(e.key==='Enter'&&e.ctrlKey&&!e.isComposing)$('#send').click()}
   $('#send').onclick=()=>submit(false,i===3)
   $('#skip').onclick=()=>submit(true,false)
  }
  all('[data-revise]').forEach(b=>b.onclick=()=>{
   const j=+b.dataset.revise,t=o.turns[j]
   popup('修改回答','<div class="gap"><p>'+esc(t.question)+'</p><textarea maxlength="300" id="revise">'+esc(t.answer)+'</textarea>'+(j===1?'<label>材料发布日期<input type="date" id="editPub" value="'+esc(o.published)+'" max="'+J.isoToday()+'"></label>':'')+'<button class="primary" id="updateAnswer">保存回答</button></div>')
   $('#updateAnswer').onclick=()=>{
    if($('#editPub')&&!$('#editPub').checkValidity())return $('#editPub').reportValidity()
    if($('#editPub'))o.published=$('#editPub').value
    t.answer=$('#revise').value.trim();o[keys[j]]=t.answer;delete o.ai;delete o.pendingAsk;delete o.reviewed
    const draft=$('#answer')?.value||'',pub=$('#published')?.value
    persist(item);dlg.close();draw();if($('#answer'))$('#answer').value=draft;if($('#published'))$('#published').value=pub||''
   }
  })
  $('#finish').onclick=()=>submit(false,true)
  async function submit(skip,finish){
   if(skip&&$('#answer')?.value.trim()&&!confirm('跳过会放弃这句话，继续吗？'))return
   const text=skip?'':$('#answer')?.value.trim()||''
   if(k&&!skip&&!finish&&!text)return toast('可以写一句，也可以点跳过。')
   if($('#published')&&!$('#published').checkValidity())return $('#published').reportValidity()
   if($('#published'))o.published=$('#published').value
   if(k&&(text||skip)){
    o[k]=text;o.turns.push({question:msg,answer:text})
    delete o.ai;delete o.pendingAsk;delete o.reviewed
   }
   dirty=false;persist(item)
   if(finish)return analyse(item,o)
   if(skip||i===3||location.protocol==='file:'){o.aiHint='';draw();return}
   const token=++seq
   draw(true)
   try{
    const response=await ask({phase:'talk',turn:keys[i+1],why:o.why,info:o.info,hyp:o.hyp})
    if(!active()||seq!==token)return
    o.pendingAsk=response.questions.ask
    o.aiHint=response.guided?'':response.questions.generated?'本机 AI 追问':'本机 AI 辅选问题'
    persist(item)
   }catch(e){if(!active()||seq!==token)return;o.aiHint=errorHint(e)+' · 使用引导问题'}
   draw()
  }
 }
 draw()
}
function session(o){
 if(!o.turns){
  o.reference=Object.fromEntries(keys.map(k=>[k,o[k]||'']))
  o.turns=[]
  for(const k of keys)o[k]=''
  o.origin='用户回答'
  delete o.ai
 }
 return o
}
function begin(item,o){
 session(o)
 persist(item)
 const form=$('#jForm')
 form.hidden=true
 $('#talk').hidden=false
 $('#report').hidden=true
 $('#editAgain').hidden=false
 $('#editAgain').onclick=()=>{if(mayLeave()){show(o);focusEdit()}}
 chat(item,o)
 $('#conversation').scrollIntoView({block:'start'})
}
function snapshotKey(item,o){return JSON.stringify(J.cards(item,o))}
async function analyse(item,o){
 const box=$('#report'),token=++ticket
 const active=()=>token===ticket&&box.isConnected&&tab===3&&item===h&&currentOp===o
 if(!active())return
 $('#talk').hidden=true
 $('#jForm').hidden=true
 $('#editAgain').hidden=false
 $('#editAgain').onclick=()=>{if(mayLeave()){show(o);focusEdit()}}
 box.hidden=false
 box.innerHTML='<div class="say" role="status">'+fox('think',88)+'<div><b>小k</b><p>我在整理你的原话，先看当时的线索，再核对后来的变化。</p><button id="basic" class="link tiny">先看基础复盘</button></div></div>'
 $('#conversation').scrollIntoView({block:'start'})
 const cards=J.cards(item,o),basis=snapshotKey(item,o)
 function done(ai,error=''){
  if(!active())return
  ticket++;o.ai=ai;o.reviewed=basis;persist(item);report(item,o,error)
 }
 if(location.protocol==='file:')return done(null)
 if(typeof WebReview!=='undefined'){
  const prepared=WebReview.example(item,o,basis)
  if(prepared)return done(prepared)
 }
 $('#basic').onclick=()=>done(null,'已选择基础复盘')
 try{
  const past=await ask({phase:'past',past:cards.past})
  if(!active())return
  const later=await ask({phase:'later',...cards})
  done({...past.questions,...later.questions,basis,model:later.model})
 }catch(e){done(null,e.message==='GUIDED'?'':errorHint(e))}
}

function headline(item,o){
 const f=J.facts(item,o)
 if(o.published>o.date)return '这份材料的发布日期比你'+o.side+'晚了 '+Math.round((Date.parse(o.published)-Date.parse(o.date))/86400000)+' 天。我们可以用它检验预期，但不能据此认定你当时看过原文。'
 if(o.published===o.date)return '材料和操作在同一天。还得知道具体时间，才能确定你当时是否看得到它。'
 if(f.outside)return '成交价不在当天的高低价之间。先核对成交价和复权方式，再看价格变化。'
 if(!o.hyp)return '还不清楚你当时期待什么。只看盈亏，很难判断这次决定是否符合初衷。'
 if(!o.later)return '我们找到了当时的预期。还缺一条后来的事实，能帮你检验这个想法。'
 const metric=J.finding(item,o).match(/笔记中的[^。]+个百分点。/)
 if(metric)return metric[0]+'先确认比较的是同一时期、同一指标。'
 return '你记下了最初的预期，也补上了后来的变化。再想想，哪条新信息真正改变了你的判断？'
}
function summaryRows(item,o){
 const f=J.facts(item,o),change=f.prices.at(-1)
 return [
  ['当时的信息',o.info||'还没想起来'],
  ['原先的预期',o.hyp||'暂未记录'],
  ['实际操作',o.side+(o.qty&&!J.passive(o)?' '+o.qty+' 股':'')+(o.why?' · '+o.why:'')],
  ['后来的变化',o.later||(change?'到 '+change.date+'，收盘较'+(f.exact?'成交价':'当日收盘')+'变化 '+pct(change.pct)+'，仅反映价格。':'暂无后续材料')]
 ]
}
function report(item,o,error=''){
 const ai=o.ai?.basis===snapshotKey(item,o)?o.ai:null
 protect(false)
 const note=Notebook.forOp(o.uid)
 const draft=note?.text||'',lens=Analyst.lens(item,o)
 const options=[...new Set([lens.notes[0],ai?.draft||ai?.lesson||lens.notes[1],lens.notes[2]])]
 const box=$('#report')
 $('#jForm').hidden=true;$('#talk').hidden=true;box.hidden=false
 $('#editAgain').hidden=false
 $('#editAgain').onclick=()=>{if(mayLeave()){show(o);focusEdit()}}
 box.innerHTML='<div class="wrap between"><h2>'+o.date+' · '+o.side+'</h2>'+badge(ai?.prepared?'AI 示例 · 预先生成':ai?ai.model==='浏览器端模型'?'浏览器 AI 复盘':'本机 AI 复盘':'基础复盘','green')+'</div>'+
 (error?'<small>'+esc(error)+'，保留原始记录与计算结果。</small>':'')+
 '<div id="story"></div><div id="research"></div>'+
 '<details><summary>回看这次决定</summary><dl class="four">'+summaryRows(item,o).map(([label,v])=>'<dt>'+label+'</dt><dd>'+esc(short(v))+'</dd>').join('')+'</dl></details>'+
 '<div class="wrap between"><h2>复盘笔记</h2><small id="noteStatus">'+(note?'已保存':'')+'</small></div><textarea id="lesson" aria-label="复盘笔记" maxlength="1200" rows="4" placeholder="写下自己的想法，或从下方选择一句">'+esc(draft)+'</textarea>'+
  '<div class="suggestions"><small>推荐笔记 · 点击添加，可继续修改</small>'+options.map((x,i)=>'<button class="suggest" data-pick="'+i+'">'+(ai&&x===(ai.draft||ai.lesson)?'<small>AI 参考 · </small>':'')+esc(x)+'</button>').join('')+'</div>'+
 '<div class="wrap between"><button id="again" class="link">继续聊聊</button><button id="keep" class="primary">保存复盘笔记</button></div>'
 const refresh=failed=>Story.mount(item,o,lens,failed)
 refresh(false)
 Research.mount(item,o,persist,ask,refresh)
 all('[data-pick]').forEach(b=>b.onclick=()=>append(options[+b.dataset.pick]))
 function append(t){
  const input=$('#lesson')
  if(input.value.includes(t))return input.focus()
  const next=input.value+(input.value?'\n':'')+t
  if(next.length>1200)return toast('笔记最多 1200 字，原文已保留。')
  input.value=next;input.oninput();input.focus()
 }
 $('#lesson').oninput=()=>{dirty=true;$('#noteStatus').textContent='待保存'}
 $('#keep').onclick=()=>{
  const text=$('#lesson').value.trim()
  if(!text)return toast('先写点想记住的事吧。')
  if(Notebook.write(item,o,text,note?.tag)){
   dirty=false;$('#noteStatus').textContent='已保存';toast('已保存到「复盘笔记」')
  }
 }
 $('#again').onclick=()=>{if(mayLeave()){dirty=false;begin(item,o)}}
 $('#conversation').scrollIntoView({block:'start'})
}
function exportReview(){
 const a=J.accounting(h.ops)
 const txt=['小k笔记 · '+h.title,h.demo?'练习记录':'个人复盘',h.file||h.imgFile,h.adj||(h.image?'截图':'暂无日线'),a.invalid||'累计卖出盈亏估算 '+money(a.realized)+'（移动加权成本，未填费用按零，不含股息和浮盈亏）',
 ...h.ops.map(o=>{
  const ai=o.ai?.basis===snapshotKey(h,o)?o.ai:null
  return '\n—— '+o.date+' '+(o.time||'')+' '+o.side+' ——\n'+(o.price??'—')+' 元 × '+(o.qty??'—')+' 股，费用 '+(o.fee??'—')+'，盈亏 '+J.facts(h,o).declared+'\n'+
  summaryRows(h,o).map(row=>row.join(' · ')).join('\n')+'\n'+(o.turns?headline(h,o):'')+'\n'+(ai?.afterQuestion||'')+'\n复盘笔记 · '+(Notebook.forOp(o.uid)?.text||'未保存')
 })].join('\n')
 download('小k笔记-历史复盘.txt',txt)
}
return {preview,detail,outcome,init,home,imports,reset,oldNotes,exists,reopen,count:()=>records.length}
})()
