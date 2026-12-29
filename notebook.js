'use strict'
const Notebook=(()=>{
 const key='echo.notes3'
 let notes=[]
 const tagFor=text=>/公告|出处|原文|日期|来源|转发|截图|时间/.test(text)?'信息核实':/担心|害怕|心情|焦虑|情绪|冲动/.test(text)?'情绪管理':/计划|执行|条件/.test(text)?'交易纪律':'投资逻辑'
 function commit(next){
  try{localStorage.setItem(key,JSON.stringify(next));notes=next;return true}
  catch{toast('浏览器存储不可用，请复制笔记后重试。');return false}
 }
 function init(){
  try{
   const stored=localStorage.getItem(key)
   if(stored!==null){notes=JSON.parse(stored);return}
   const old=JSON.parse(localStorage.getItem('echo.v2'))?.lessons||[]
   const migrated=Desk.oldNotes()
   for(const text of old)if(!migrated.some(x=>x.text===text))migrated.push({text,title:'往期笔记'})
   commit(migrated.map(x=>({...x,id:crypto.randomUUID(),tag:tagFor(x.text),updated:Date.now()})))
  }catch{toast('笔记读取失败，旧数据仍保存在原位置。')}
 }
 function forOp(uid){return notes.find(n=>n.op===uid)}
 function write(item,o,text,tag){
  const old=forOp(o.uid)
  const note={id:old?.id||crypto.randomUUID(),doc:item.uid,op:o.uid,title:item.title,side:o.side,date:o.date,tag:tag||tagFor(text),text,updated:Date.now()}
  return commit([note,...notes.filter(n=>n.id!==note.id)])
 }
 function editor(note){
  const n=note
  popup('编辑复盘笔记','<div class="gap"><label>标题<input id="noteName" maxlength="60" value="'+esc(n.title)+'" placeholder="给自己留一句话"></label><label>复盘笔记<textarea id="noteText" rows="6" maxlength="1200">'+esc(n.text)+'</textarea></label><button id="noteSave" class="primary">保存复盘笔记</button></div>')
  $('#noteSave').onclick=()=>{
   const text=$('#noteText').value.trim()
   if(!text)return toast('先写点内容吧。')
   if(commit([{...n,id:n.id||crypto.randomUUID(),text,title:$('#noteName').value.trim()||'随手记',updated:Date.now()},...notes.filter(y=>y.id!==n.id)])){dlg.close();wall()}
  }
 }
 function wall(){
  let tag=''
  main.innerHTML='<div class="top wrap between"><div><h1>复盘笔记</h1><p>把每次决定里，值得记住的那一点留下来。</p></div></div><div class="wrap between mb"><div id="tags" class="wrap"></div><input type="search" id="search" aria-label="搜索笔记" placeholder="搜索股票、日期或内容"></div><div id="wall"></div>'
  function draw(){
   const q=$('#search').value.trim().toLowerCase()
   const values=new Map(notes.map(n=>[n,Desk.outcome(n)]))
   const hasPending=[...values.values()].some(p=>p.group==='未核算')
   $('#tags').innerHTML=['','盈','亏','持平',...(hasPending?['未核算']:[])].map(t=>'<button data-tag="'+esc(t)+'" class="'+(tag===t?'light':'outline')+' tiny">'+esc(t==='未核算'?'盈亏待确认':t||'全部')+'</button>').join('')
   all('[data-tag]').forEach(b=>b.onclick=()=>{tag=b.dataset.tag;draw()})
   const found=notes.filter(n=>(!tag||values.get(n).group===tag)&&[n.title,n.text,n.side,n.date,n.tag,new Date(n.updated).toLocaleDateString('sv-SE')].join(' ').toLowerCase().includes(q))
   $('#wall').innerHTML=found.length?found.map(n=>{
    const p=values.get(n),id=esc(n.id)
    return '<article class="paper" data-detail="'+id+'"><h2>'+esc(n.title)+(n.side?' · '+esc(n.side):'')+'</h2><small>'+esc(n.date||new Date(n.updated).toLocaleDateString('sv-SE'))+'</small><div class="returnLine"><strong class="'+(p.group==='盈'?'up':p.group==='亏'?'down':'')+'">'+esc(p.value)+'</strong><small>'+esc(p.label)+'</small></div><p>'+esc(n.text)+'</p><div class="wrap between"><button class="link" data-view="'+id+'">'+(Desk.exists(n.doc,n.op)?'回看交易与对话 →':'展开笔记 →')+'</button><div class="wrap"><button data-edit="'+id+'">编辑</button><button data-remove-note="'+id+'">删除</button></div></div></article>'
   }).join(''):'<section class="empty card">'+fox('listen',100)+'<p>'+(notes.length?'没找到这篇笔记，换个关键词试试。':'这里还没有笔记。我们可以从一笔印象最深的交易聊起。')+'</p><button id="returnHome" class="light">回到我的复盘</button></section>'
   if($('#returnHome'))$('#returnHome').onclick=()=>nav(3)
   const lookup=id=>notes.find(n=>n.id===id)
   all('[data-edit]').forEach(b=>b.onclick=()=>editor(lookup(b.dataset.edit)))
   all('[data-detail]').forEach(card=>card.onclick=e=>{if(!e.target.closest('[data-edit],[data-remove-note]'))Desk.detail(lookup(card.dataset.detail))})
   all('[data-remove-note]').forEach(b=>b.onclick=()=>{
    popup('删除这篇复盘笔记？','<p>交易和对话都会保留。</p><button class="outline mt" id="removeNote">确认删除</button>')
    $('#removeNote').onclick=()=>{if(commit(notes.filter(n=>n.id!==b.dataset.removeNote))){dlg.close();wall()}}
   })
  }
  $('#search').oninput=draw;draw()
 }
 return {init,wall,forOp,write,earlier:(records,item,o)=>Decision.priorNote(notes,records,item,o),count:()=>notes.length,tagFor}
})()
