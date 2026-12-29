const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('#main'),dlg=$('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,t=>'&#'+t.charCodeAt(0)+';')
const key='echo.v1',defaults={custom:[],tasks:[],logs:[],answers:{},seen:{}}
let db,tab=0,id='A',stage=1,mode='k',ticket=0,health='ok',busy=false,timer,current,editing=null
try{db=JSON.parse(localStorage.getItem(key))||defaults}catch{db=defaults}
const names=()=>[['A','海岚零部件'],['B','云谷制造'],['C','贵州茅台'],...db.custom.map(c=>[c.id,c.name])]
function toast(msg){$('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)}
function save(){try{localStorage.setItem(key,JSON.stringify(db))}catch{toast('本机存储不可用，请勿刷新。')}}
function popup(title,html){dlg.innerHTML='<div class="row between mb"><h2>'+title+'</h2><button class="close" aria-label="关闭">×</button></div>'+html;$('.close').onclick=()=>dlg.close();dlg.showModal()}
function nav(n){tab=n;ticket++;all('nav button').forEach((x,i)=>x.classList.toggle('on',i===n));window.scrollTo(0,0);if(n===0)replay();if(n===1)rules();if(n===2)logs()}
all('nav button').forEach((x,i)=>x.onclick=()=>{editing=null;nav(i)})
const badge=(s,k='')=>'<span class="tag '+k+'">'+esc(s)+'</span>'
const amount=n=>n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
async function get(k,s){
 const u=db.custom.find(x=>x.id===k)
 if(u){const c={...u,p:u.p.slice(0,s+1)}
 if(s<2){delete c.memory;delete c.sell;if(!s||!c.at||c.at>=c.time||c.time.startsWith(c.at)){delete c.at;delete c.report}}
 return c}
 if(window.localCases)return window.localCases[k][s]
 const res=await fetch('/api/snapshot?id='+encodeURIComponent(k)+'&stage='+s,{signal:AbortSignal.timeout(5500)})
 if(!res.ok)throw Error('无法加载记录')
 return res.json()
}
function timeline(c){
 const rows=[[c.buy+' 09:50','计划',c.plan],[c.buy+' 10:05','建仓','买入 100 股 × '+amount(c.p[0])+' 元']]
 if(stage>0)rows.push([c.time.replace('T',' '),'加仓','买入 100 股 × '+amount(c.p[1])+' 元'])
 if(stage&&c.news)rows.push([c.day+' 09:10',id==='C'?'笔记':'简讯',c.news])
 if(c.at&&stage)rows.push([c.at.replace('T',' '),'公告',c.report,c.url])
 if(stage===2)rows.push([c.sell+' 14:20','卖出','卖出 200 股 × '+amount(c.p[2])+' 元'])
 rows.sort((a,b)=>a[0].localeCompare(b[0]))
 return rows.map(([time,t,body,url])=>'<div class="events"><time>'+time.slice(5)+'</time><div>'+badge(t,t==='公告'?'warm':/加仓|建仓/.test(t)?'blue':'')+'</div><p>'+esc(body)+(url?'<a target="_blank" rel="noopener noreferrer" href="'+url+'">巨潮资讯 · 三季报第 1 页 ↗</a>':'')+'</p></div>').join('')
}
function chart(c){
 const mobile=innerWidth<600,W=mobile?380:740,H=mobile?226:265,n=[44,62,78][stage],a=c.p[0],b=c.p[1],end=c.p.at(-1)
 const pts=[0,.16,.27,.4,.55,.68,.85,1],scale=a/10
 const vals=[8.9,9.37,9.08,9.88,10.31,9.89,10.5,10].map(x=>x*scale)
 if(stage>0){pts[7]=1;vals[7]=a;pts.forEach((x,i)=>pts[i]=x*44/62);pts.push(.78,.88,1);vals.push(a*.985,b*.985,b)}
 if(stage===2){pts.forEach((x,i)=>pts[i]=x*62/78);pts.push(.9,1);vals.push(end*.96,end)}
 const limit=W-58,step=(limit-16)/n,X=i=>10+i*step,base=H-71
 let prev=vals[0],seed=21,rng=()=>((seed=seed*16807%2147483647)/2147483647)
 const series=Array.from({length:n+1},(_,i)=>{
 const t=i/n;let j=1;while(pts[j]<t)j++
 let close=vals[j-1]+(vals[j]-vals[j-1])*(t-pts[j-1])/(pts[j]-pts[j-1])+scale*(rng()-.5)*.26
 const m=[44,62,78].indexOf(i)
 if(m>=0)close=c.p[m]
 const open=prev+(rng()-.5)*.12*scale;prev=close
 return {close,open,high:Math.max(open,close)+rng()*.18*scale,low:Math.min(open,close)-rng()*.15*scale,vol:rng()*22+6,m}})
 const hi=Math.max(...series.map(q=>q.high))+.22*scale,lo=Math.min(...series.map(q=>q.low))-.2*scale
 const y=v=>24+(hi-v)/(hi-lo)*(base-24),line=path=>'<path d="'+path+'" fill="none" stroke="#dfe5ee" stroke-dasharray="3 3"/>'
 let svg='',labels='',ma='',trend=''
 for(let j=0;j<5;j++){let yy=24+j*(base-24)/4;svg+=line('M6 '+yy+' H'+limit)+'<text x="'+(W-2)+'" y="'+(yy+4)+'" text-anchor="end">'+(hi-j*(hi-lo)/4).toFixed(2)+'</text>'}
 series.forEach(({close,open,low,high,vol,m},i)=>{
 const x=X(i),red=close>=open,col=red?'#e04c51':'#0a9c82',w=step*.66
 trend+=(i?'L':'M')+x+' '+y(close)
 if(i>=4)ma+=(i===4?'M':'L')+x+' '+y(series.slice(i-4,i+1).reduce((v,r)=>v+r.close,0)/5)
 svg+='<g fill="'+col+'"><rect x="'+(x-w/2)+'" width="'+w+'" y="'+(H-32-vol)+'" height="'+vol+'" opacity=".48"/>'
 if(mode==='k')svg+='<path stroke="'+col+'" d="M'+x+' '+y(high)+' V'+y(low)+'"/><rect x="'+(x-w/2)+'" width="'+w+'" y="'+Math.min(y(open),y(close))+'" height="'+Math.max(1,Math.abs(y(open)-y(close)))+'"/>'
 svg+='</g>'
 if(m>=0){let yy=Math.max(12,y(high)-20);labels+=line('M'+x+' '+yy+' V'+(H-28))+'<rect x="'+(x-17)+'" y="'+(yy-11)+'" rx="5" width="34" height="20" fill="'+(m===2?'#213353':'#335ef3')+'"/><text fill="white" text-anchor="middle" x="'+x+'" y="'+(yy+3)+'">'+['建仓','加仓','卖出'][m]+'</text><text text-anchor="middle" x="'+x+'" y="'+(H-7)+'">'+[c.buy,c.day,c.sell][m].slice(5)+'</text>'}
 })
 $('#plot').innerHTML='<svg viewBox="0 0 '+W+' '+H+'" fill="#7c899e" font-size="11" aria-label="模拟路径，仅用于演示">'+svg+(mode==='line'?'<path d="'+trend+'" stroke="#305bf0" stroke-width="2" fill="none"/>':'')+'<path d="'+ma+'" stroke="#edac3c" stroke-width="1.7" fill="none"/>'+labels+'<text x="7" y="'+(H-7)+'">更早</text></svg><output hidden></output>'
 const root=$('#plot'),out=$('#plot output')
 root.onpointermove=e=>{let q=series[Math.max(0,Math.min(n,Math.round(((e.clientX-root.getBoundingClientRect().left)/root.clientWidth*W-10)/step)))];out.hidden=false;out.textContent='模拟  开 '+amount(q.open)+'  高 '+amount(q.high)+'  低 '+amount(q.low)+'  收 '+amount(q.close)}
 root.onpointerleave=()=>out.hidden=true
}
function verdict(c){
 const g=Echo.gap(c)
 if(g===null)return '无法确认公告与加仓的先后'
 if(typeof g==='string')return '公告标注日期'+(g==='after'?'晚于':'早于')+'加仓日'
 let t=Math.abs(g),h=Math.floor(t/60)
 return '这份公告比加仓'+(g>0?'晚':'早')+'了 '+(h?h+' 小时 ':'')+(t%60?t%60+' 分钟':'')
}
function coach(c){
 const head='<div class="row"><span class="star">✦</span><h2>AI 复盘教练</h2></div>'
 if(!stage)return head+'<h1>先看计划，再看发生了什么</h1><p>建仓时，你给后续加仓设定了什么前提？</p><div class="quote">'+esc(c.plan)+'</div><button class="primary full" id="go">回到加仓时刻 →</button>'
 if(stage===1)return head+'<h1>加仓那一刻，你看到了什么？</h1><p>先回忆当时的依据，再揭晓后续信息。</p><div class="hr"></div><small>建仓时的计划　'+c.buy.slice(5)+' 09:50</small><div class="quote">“'+esc(c.plan)+'”</div><h3 class="mb">你当时依据的是哪类信息？</h3>'+['公司正式公告','行业简讯或市场消息','其他材料 / 记不清了'].map((a,i)=>'<label class="pick"><input type="radio" name="answer" value="'+i+'" '+(db.answers[id]===i?'checked':'')+'>'+a+'</label>').join('')+'<button class="primary full mt" id="go">揭晓后续，核对记忆　→</button><div class="sub center mt">可跳过选择，系统不会推断你的动机</div>'
 const {gross,cost,pct}=Echo.money(c),g=Echo.gap(c),late=g==='after'||g>0,choice=db.answers[id]
 const help=g===null?'缺少足够精确的时间，暂时不能判断先后。':late?(choice===0?'你的选择与这份材料的日期不符。':'')+'现有记录无法用这份公告解释加仓。'+(c.id==='C'?'报告日期并非精确上线时刻。':'当时是否还有另一份更早的材料？'):'这份公告的时间符合先后条件。是否实际阅读、是否满足其他条件，仍需核实。'
 return head+'<h1>'+verdict(c)+'</h1><p>'+help+'</p><div class="note mt">加仓　'+c.time.replace('T',' ')+'<br>公告　'+(c.at?.replace('T',' ')||'未知')+'<br>原计划　'+esc(c.plan)+'</div><div class="stats"><div><small>毛盈亏（元）</small><div class="number '+(gross>=0?'up':'down')+'">'+(gross>0?'+':'')+amount(gross)+'</div></div><div><small>简单毛收益率</small><div class="number '+(gross>=0?'up':'down')+'">'+(gross>0?'+':'')+pct+'%</div></div></div><details><summary>查看计算依据</summary><p>卖出 '+amount(c.p[2])+' × 200 − 买入 ('+c.p.slice(0,2).map(amount).join(' + ')+') × 100 = '+amount(gross)+' 元。除以买入总额 '+amount(cost)+' 元得到毛收益率。未计税费、分红。</p></details><div class="hr"></div><h3>下一次复盘，检查哪一条？</h3><p class="mt">把正式公告和加仓的时间顺序，带到其他交易中核对。</p><button class="primary full mt" id="go">生成可编辑的学习规则 →</button><button id="next" class="full link">换一笔复盘</button>'
}
async function replay(){
 const t=++ticket
 let c
 try{c=await get(id,stage)}catch{if(t!==ticket)return;main.innerHTML='<div class="card empty mt"><h2>未能读取这笔决策</h2><p>接口超时或数据不可用，未用旧值替代。</p><button class="primary" id="retry">重试</button></div>';$('#retry').onclick=replay;return}
 if(t!==ticket)return
 current=c
 if(stage===2){db.seen[id]=true;save()}
 const x=c.p.at(-1),pct=(x/c.p[0]-1)*100,sim=['A','B','C'].includes(id)
 main.innerHTML='<div class="top wrap between"><div class="wrap"><select aria-label="切换案例" id="stock">'+names().map(([k,v])=>'<option value="'+k+'" '+(k===id?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'+badge(id==='C'?'真实报告 · 模拟成交':sim?'模拟案例 '+id:'本人录入')+(stage!==2&&db.seen[id]?badge('已看过结果','warm'):'')+(!sim?'<button class="link" id="editTrade">编辑</button>':'')+'</div><div class="steps">'+['初次建仓','再次加仓','揭晓结果'].map((s,i)=>'<button data-s="'+i+'" class="'+(stage===i?'on':'')+'"><b>0'+(i+1)+'</b>'+s+'</button>').join('')+'</div></div>'+
 '<div class="grid replay"><div class="stack"><section class="card"><div class="row between"><h2>行情回放</h2><div class="tabs"><button data-mode="k" class="'+(mode==='k'?'on':'')+'">K 线</button><button data-mode="line" class="'+(mode==='line'?'on':'')+'">走势</button></div></div><div class="wrap mt"><span class="price">'+amount(x)+'</span><b class="'+(pct>=0?'up':'down')+'">'+(pct>0?'+':'')+pct.toFixed(2)+'%</b><small>相对建仓价</small><small style="margin-left:auto">'+[c.buy+' 10:05',c.time?.replace('T',' '),c.sell+' 14:20'][stage]+'</small></div><div class="chart" id="plot"></div><div class="wrap between"><div class="legend"><span>成交节点</span><span>MA5</span></div><small>模拟走势与量柱，不代表真实行情</small></div></section><section class="card evidence"><div class="wrap between mb"><h2>证据时间线</h2>'+badge(stage===2?'完整记录':'仅显示当时可见信息','blue')+'</div>'+timeline(c)+(stage===2&&c.memory?'<div class="note mt">事后回忆　'+esc(c.memory)+'</div>':'')+(stage?'<div class="sub mt">北京时间 · '+(c.heat==null?'暂无热度':(sim?'模拟':'自填')+'热度 '+c.heat+' / 100')+'</div>':'')+'</section></div><section class="card coach">'+coach(c)+'</section></div>'
 if(sim)chart(c)
 else $('#plot').innerHTML='<div class="note mt">仅有成交记录，未补造行情。下方展示原始成交与笔记。</div>'
 if(!sim){$('.tabs').remove();$('.legend').parentElement.remove();$('.replay h2').textContent='成交回放';$('#editTrade').onclick=()=>entry(db.custom.find(x=>x.id===id))}
 $('#stock').onchange=e=>{id=e.target.value;stage=1;replay()}
 all('[data-s]').forEach(b=>b.onclick=()=>{stage=+b.dataset.s;replay()})
 all('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;replay()})
 all('[name=answer]').forEach(b=>b.onchange=()=>{db.answers[id]=+b.value;save()})
 $('#go').onclick=()=>{if(stage<2){stage++;nav(0)}else{editing=null;nav(1)}}
 if($('#next'))$('#next').onclick=()=>{id=id==='A'?'B':'A';stage=1;nav(0)}
}
const labels={event:'指定公告晚于加仓',price:'相对建仓价跌幅 ≥（%）',heat:'加仓时热度 ≥',date:'加仓日不早于'}
const describe=r=>Object.keys(labels).filter(k=>r.items[k]).map(k=>k==='event'?labels[k]:k==='price'?'跌幅 ≥ '+r.price+'%':labels[k]+' '+r[k]).join(r.logic==='any'?' 或 ':' 且 ')
function taskList(){
 return db.tasks.length?db.tasks.map((task,i)=>'<div class="log"><div class="wrap between"><strong>规则 '+(i+1)+'　v'+task.version+'</strong>'+badge(task.paused?'已暂停':task.degraded?'降级中':'运行中',task.paused?'':task.degraded?'warm':'green')+'</div><p>'+esc(describe(task.rule))+'</p><small>每 '+task.rule.every+' 分钟 · 冷却 '+task.rule.cool+' 分钟'+(task.paused?'':' · 下次 '+clock(task.next))+'</small><div class="wrap mt"><button class="link" data-edit="'+i+'">编辑</button><button class="link" data-pause="'+i+'">'+(task.paused?'恢复':'暂停')+'</button><button class="link" data-run="'+i+'">立即核对</button><button class="link" data-hist="'+i+'">版本</button></div></div>').join(''):'<div class="empty"><h3>还没有学习规则</h3><p>从左侧创建，保存后会对全部案例执行一次。</p></div>'
}
const clock=ms=>new Date(ms).toLocaleTimeString('zh-CN',{hour12:false})
const opt=(n,t)=>'<option value="'+n+'">'+t+'</option>'
function rules(){
 const task=db.tasks[editing],r=task?.rule||{...Echo.parse('如果正式公告晚于加仓，提醒我核对当时的依据。'),every:30,cool:60}
 main.innerHTML='<div class="top"><h1>学习规则</h1><p>把复盘心得变成可重复检查的条件，应用于所有加仓记录。</p></div><div class="grid"><div class="stack"><section class="card"><div class="row between mb"><h2>'+(task?'编辑规则 '+(editing+1):'新建复盘规则')+'</h2>'+badge('本地 AI · 可编辑','blue')+'</div><textarea id="nl" maxlength="300" aria-label="复盘心得">'+esc(r.text)+'</textarea><div class="wrap between mt"><div class="wrap"><button class="light tiny" id="ex1">公告与跌幅</button><button class="light tiny" id="ex2">日期与热度</button></div><button class="primary" id="parse">✦ 解析为条件</button></div><div class="hr"></div><div class="row between"><h3>提醒我复查的条件</h3><select id="logic" style="width:134px"><option value="all">全部满足</option><option value="any">任一满足</option></select></div>'+
 Object.entries(labels).map(([k,label])=>'<div class="cond"><label><input type="checkbox" id="on'+k+'"> '+label+'</label>'+(k==='event'?'':k==='date'?'<input id="date" aria-label="起始日" type="date">':'<input id="'+k+'" aria-label="'+label+'" type="number" min="0" max="100" step=".01">')+'</div>').join('')+
 '<div class="fields mt"><label>执行频率<select id="every">'+[1,5,30,60,1440].map(n=>opt(n,n+' 分钟')).join('')+'</select></label><label>提醒冷却<select id="cool">'+[0,1,10,60,1440].map(n=>opt(n,n+' 分钟')).join('')+'</select></label></div><div class="note mt" id="preview"></div><p class="error mt" id="warning"></p><div class="wrap mt"><button class="primary" id="saveRule">'+(task?'保存新版本':'保存并核对全部决策')+'</button>'+(task?'<button class="outline" id="cancel">取消</button>':'')+'</div></section></div><div class="stack"><section class="card"><div class="wrap between"><h2>我的规则 ('+db.tasks.length+')</h2><button class="link" id="see">运行记录 →</button></div><div id="list">'+taskList()+'</div></section><div class="note">仅在此页面打开期间定时复查历史记录。重新打开会补跑一次到期任务。提醒显示在运行记录中，不连接实盘。<br><br>本地中文分类模型识别意图，程序提取数字。下方结构化条件为执行依据，请核对方向和阈值。</div></div></div>'
 let dirty=false
 function read(){
   const items={},r={items,text:$('#nl').value,logic:$('#logic').value,every:+$('#every').value,cool:+$('#cool').value}
   for(const k of Object.keys(labels))if($('#on'+k).checked){
     items[k]=true
     if(k!=='event'){const el=$('#'+k);if(!el.value||!el.checkValidity())throw Error('请填写有效的'+labels[k]);r[k]=k==='date'?el.value:+el.value}
   }
   if(!Object.keys(items).length)throw Error('请至少选择一个条件。')
   if(dirty)throw Error('原文已变更，请重新解析并确认。')
   return r
 }
 function preview(){
   for(const k of ['price','date','heat'])$('#'+k).disabled=!$('#on'+k).checked
   try{$('#preview').textContent='每 '+$('#every').value+' 分钟复查所有记录，满足「'+describe(read())+'」时提醒。';$('#warning').textContent='';$('#saveRule').disabled=false}
   catch(e){$('#warning').textContent=e.message;$('#saveRule').disabled=true;$('#preview').textContent='等待确认条件'}
 }
 function fill(x){
   for(const k of Object.keys(labels)){$('#on'+k).checked=!!x.items[k];if(k!=='event')$('#'+k).value=x[k]??''}
   $('#logic').value=x.logic;dirty=false;preview()
 }
 $('#every').value=r.every;$('#cool').value=r.cool;fill(r)
 $('#parse').onclick=()=>{try{fill(Echo.parse($('#nl').value))}catch(e){dirty=true;preview();$('#warning').textContent=e.message}}
 $('#nl').oninput=()=>{dirty=true;preview()}
 for(const [j,text] of [[1,'正式公告晚于加仓且跌幅达到 5%'],[2,'2025-05-01 以来，热度达到 80']])$('#ex'+j).onclick=()=>{$('#nl').value=text;$('#parse').click()}
 all('main input,main select').forEach(e=>e.oninput=preview)
 $('#saveRule').onclick=async()=>{
 const x=read(),i=task?editing:db.tasks.length
 db.tasks[i]={rule:x,version:(task?.version||0)+1,origin:task?.origin||id,history:[...(task?.history||[]),{at:Date.now(),rule:x}],next:Date.now(),sent:[],paused:task?.paused||false}
 save();$('#saveRule').disabled=true;await execute([i]);editing=null;nav(2)}
 if($('#cancel'))$('#cancel').onclick=()=>{editing=null;rules()}
 $('#see').onclick=()=>nav(2);bindList()
}
function bindList(){
 all('[data-edit]').forEach(b=>b.onclick=()=>{editing=+b.dataset.edit;nav(1)})
 all('[data-pause]').forEach(b=>b.onclick=()=>{const t=db.tasks[b.dataset.pause];t.paused=!t.paused;t.next=Date.now();save();$('#list').innerHTML=taskList();bindList()})
 all('[data-run]').forEach(b=>b.onclick=async()=>{if(db.tasks[b.dataset.run].paused)return toast('请先恢复任务');await execute([+b.dataset.run]);nav(2)})
 all('[data-hist]').forEach(b=>b.onclick=()=>{const t=db.tasks[b.dataset.hist];popup('版本历史','<p>来源决策 · '+esc(names().find(x=>x[0]===t.origin)?.[1]||'已删除')+'</p>'+t.history.map((x,i)=>'<div class="log"><b>v'+(i+1)+'　'+new Date(x.at).toLocaleString('zh-CN')+'</b><p>'+esc(describe(x.rule))+'</p><small>周期 '+x.rule.every+' 分钟，冷却 '+x.rule.cool+' 分钟</small></div>').join(''))})
}
async function execute(indices){
 if(busy)return
 busy=true
 try{
 let data=[],h=health
 if(h==='ok')try{data=await Promise.all(names().map(([k])=>get(k,2)))}catch{h='error'}
 for(const i of indices){
 const task=db.tasks[i];if(!task)continue
 const entries=Echo.run(task,data,Date.now(),h)
 db.logs=[...entries.map(x=>({...x,i})),...db.logs].slice(0,200)
 }
 save()
 }finally{busy=false}
}
function logs(){
 main.innerHTML='<div class="wrap top between"><div><h1>运行记录</h1><p>查看每条规则为什么触发，或为什么没有提醒。</p></div><button class="outline" id="back">管理规则 →</button></div><div class="card"><div class="wrap between"><div class="wrap"><strong>数据状态演练</strong><select id="health" style="width:148px">'+[['ok','正常读取'],['stale','模拟缓存过期'],['conflict','模拟来源冲突'],['error','模拟接口失败']].map(([k,v])=>opt(k,v)).join('')+'</select></div><button class="primary" id="runall">立即运行</button></div><p class="sub mt">演练影响本页本次会话的所有任务，切回正常后再次运行可验证恢复。仅保留最近 200 条。</p><div id="feed"></div></div>'
 $('#back').onclick=()=>{editing=null;nav(1)}
 $('#health').value=health;$('#health').onchange=e=>{health=e.target.value}
 $('#runall').onclick=async()=>{if(!db.tasks.some(t=>!t.paused))return toast('请先创建或恢复规则');$('#runall').disabled=true;await execute(db.tasks.map((_,i)=>i));if(tab===2)logs()}
 $('#feed').innerHTML=db.logs.map(x=>'<div class="log"><div class="wrap">'+badge(x.status,x.status==='已提醒'?'blue':x.status==='恢复'?'green':/降级|冷却|待核实/.test(x.status)?'warm':'')+'<strong>'+esc(x.id)+'</strong><small>规则 '+(x.i+1)+' · v'+x.v+'　'+new Date(x.at).toLocaleString('zh-CN')+'</small></div><p>'+esc(x.why)+'</p></div>').join('')||'<div class="empty">还没有执行记录</div>'
}
function entry(u){
 const f=(k,label,type='text',val='',attr='required')=>'<label>'+label+'<input name="'+k+'" type="'+type+'" value="'+esc(val)+'" '+attr+'></label>'
 popup(u?'编辑我的决策':'录入一次历史决策','<form id="entry" class="gap"><div class="note">教学简化模式，限不同日期建仓、加仓各 100 股，随后清仓 200 股。建仓和卖出时刻为演示假设。请使用别名，不填账号。</div>'+f('name','标的别名','text',u?.name,'required maxlength="20"')+'<div class="fields">'+['建仓日','加仓时间','清仓日'].map((label,i)=>f('d'+i,label,i===1?'datetime-local':'date',[u?.buy,u?.time,u?.sell][i])+f('p'+i,'成交价（元）','number',u?.p[i],'required min="0.01" max="999999" step="0.01"')).join('')+f('at','公告发布时间（可空）','datetime-local',u?.at,'')+f('heat','热度 0–100（可空）','number',u?.heat,'min="0" max="100"')+'</div>'+f('report','公告标题或来源（可空）','text',u?.report,'maxlength="100"')+f('plan','原计划（可填不详）','text',u?.plan,'required maxlength="180"')+f('memory','事后回忆（可空）','text',u?.memory,'maxlength="180"')+'<div id="err" class="error"></div><button class="primary">保存并复盘</button></form>')
 $('#entry').onsubmit=e=>{
 e.preventDefault();const x=Object.fromEntries(new FormData(e.target)),day=x.d1.slice(0,10)
 if(!(x.d0<day&&day<x.d2)||!x.name.trim()||!x.plan.trim()||x.d2>new Date(Date.now()+28800000).toISOString().slice(0,10)){return $('#err').textContent='请检查名称、计划和日期，建仓日须早于加仓日，加仓日须早于清仓日，不能晚于今天。'}
 id=u?.id||'U'+Date.now()
 db.custom=db.custom.filter(c=>c.id!==id)
 db.custom.push({id,name:x.name,buy:x.d0,time:x.d1,day,sell:x.d2,p:[+x.p0,+x.p1,+x.p2],heat:x.heat===''?null:+x.heat,at:x.at,report:x.report||'用户自述时间，缺少原文',plan:x.plan,memory:x.memory,rev:(u?.rev||0)+1})
 delete db.answers[id];save();dlg.close();stage=1;nav(0)}
}
$('#add').onclick=()=>entry()
$('#about').onclick=()=>popup('关于回响 Echo','<div class="gap"><p>先切换标的，再选择建仓、加仓或揭晓。A、B 为完整虚构案例。贵州茅台案例仅财报为真实公开材料，成交、原计划和模拟路径均为假设。</p><p>图表按成交价锚定模拟序列，横轴为相对顺序。MA5 是最近五个模拟收盘价均值。日期精度的报告展示标注日，不推断盘中首发时间。</p><p>学习规则由浏览器端朴素贝叶斯意图识别和条件提取生成，复盘解释由时间和金额规则组织。没有调用外部大模型。请手动检查模型误解的方向或数字。</p><p>仅适用于历史复盘，无交易或荐股功能。刷新页面不影响本机记录。运行规则会读取完整历史结果。</p></div>')
$('#data').onclick=()=>{popup('管理本地数据','<p>本机有 '+db.custom.length+' 笔手录决策、'+db.tasks.length+' 条规则。清空会移除本工具的全部本地记录，无法恢复。</p><button class="outline mt" id="clear">确认清空本工具记录</button>');$('#clear').onclick=()=>{localStorage.removeItem(key);location.reload()}}
async function tick(){
 const due=db.tasks.map((t,i)=>!t.paused&&t.next<=Date.now()?i:-1).filter(i=>i>=0)
 if(!due.length||busy)return
 await execute(due);if(tab===2)logs();if(tab===1){$('#list').innerHTML=taskList();bindList()}toast('定时复查完成，请查看运行记录')
}
nav(0);setInterval(tick,5000);tick()
