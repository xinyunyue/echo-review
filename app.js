const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],main=$('#main'),dlg=$('dialog')
const esc=v=>String(v??'').replace(/[&<>"']/g,t=>'&#'+t.charCodeAt(0)+';')
let tab=3,ticket=0,timer
function toast(msg){if(dlg.open){let error=dlg.querySelector('.notice');if(!error){error=document.createElement('p');error.className='notice error mt';dlg.append(error)}error.textContent=msg;error.scrollIntoView({block:'nearest'});return}$('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)}
function popup(title,html){dlg.innerHTML='<div class="row between mb"><h2>'+title+'</h2><button class="close" aria-label="关闭">×</button></div>'+html;$('.close').onclick=()=>dlg.close();dlg.showModal()}
const badge=(s,k='')=>'<span class="tag '+k+'">'+esc(s)+'</span>'
const amount=n=>n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})

function nav(n){
 tab=n;ticket++
 all('nav button').forEach(x=>x.classList.toggle('on',+x.dataset.nav===n))
 window.scrollTo(0,0)
 if(n===3)Desk.home()
 else Notebook.wall()
}
all('nav button').forEach(x=>x.onclick=()=>nav(+x.dataset.nav))
$('#logo').innerHTML=fox('happy',48)
$('#replayTour').onclick=tutorial
$('#about').onclick=()=>{
 const offline=location.protocol==='file:'
 popup('和小k一起复盘','<div class="gap"><p>可以从单只证券的交割单开始，也可以导入日线或截图，再补充成交。点选一笔操作，核对价格和数量，就能开始聊天。截图需要手动标记。</p><p>小k会先听你回想当时的决定，再和你核对后来的变化。'+(offline?'单文件版用预设问题和内置的三份财报摘录演示复盘，无需联网。点击原文链接会打开外部网站。':'点击联网查询后，仅用沪深股票代码和日期范围查询腾讯日线、巨潮资讯公告或东方财富公开数据。')+'公告日期不代表盘中已知，标题匹配不能证明传闻。任何问题都可以跳过。笔记由你确认后才会出现在便签墙。</p><p>交易和笔记保存在当前浏览器，未加密。图片和表格留在浏览器，'+(offline?'单文件版不会把对话发送给模型。':typeof WebReview!=='undefined'?'对话和笔记原文留在浏览器。模拟回答使用预先生成的示例。个人回答在浏览器内分析，若设备没有就绪的中文模型，则使用引导问题和基础复盘。点击联网查询会把证券代码和操作日期发给本站，再按日期范围查询公开数据。':'访谈文字和必要摘要仅发送给本机模型。模型可能理解有误，请核对原始材料。')+'</p><button id="watch" class="light">重看小k引导</button></div>')
 $('#watch').onclick=()=>{dlg.close();tutorial()}
}
$('#data').onclick=()=>{
 popup('管理本地数据','<p>当前浏览器中有 '+Desk.count()+' 份复盘、'+Notebook.count()+' 篇复盘笔记。清空会一并移除旧版数据，无法撤销。</p><button id="clear" class="outline mt">确认清空本工具记录</button>')
 $('#clear').onclick=async()=>{try{await Desk.reset();for(const k of ['echo.v2','echo.notes3','echo.tour3','echo.tour31'])localStorage.removeItem(k);location.reload()}catch{toast('存储暂不可用，未能全部清空。')}}
}
Desk.init().then(()=>{
 Notebook.init()
 nav(3)
 try{if(!localStorage.getItem('echo.tour31'))tutorial()}catch{}
})
