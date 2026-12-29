'use strict'
const Story=(()=>{
 function mount(item,o,lens,failed){
  const sample=realCases.find(x=>x.code===item.code)
  const view=Decision.snapshot(item,o,sample,failed)
  const timeline=view.events.map(x=>'<li><small>'+esc(x.date)+' · '+esc(x.label)+'</small><p>'+esc(x.text)+'</p>'+
   (x.source?'<small>'+(Research.link(x.url,x.source)||esc(x.source))+'</small>':'')+'</li>').join('')
  const root=$('#story')
  root.innerHTML='<div class="say">'+fox('listen',74)+'<div><b>记录显示</b><p>'+esc(view.fact)+'</p></div></div>'+
   '<ol class="timeRail">'+timeline+'</ol>'+
   '<div class="interpret"><h3>可能的偏差</h3><p>'+esc(!o.why&&!o.info&&!o.hyp?'没有留下判断依据，暂时无法分析行为偏差。':lens.body)+'</p>'+
   '<h3>仍待确认</h3><p>'+esc(view.unknown)+'</p></div>'
 }
 return {mount}
})()
