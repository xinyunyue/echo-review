'use strict'
// Original articulated vector character. All animations use the local SVG parts.
let spriteSeq=0
function fox(mood='listen',size=68){
 const id='fox'+(++spriteSeq)
 const fill=n=>'url(#'+id+n+')'
 const ear='<path d="M39 88C30 65 28 27 39 23Q49 19 80 52L62 76Z" fill="'+fill('a')+'"/><path d="M46 66Q37 35 43 34Q49 32 68 57" fill="#ffbaa2" stroke="none"/><path d="M44 49l8 5-1-9 11 11" fill="#fff3d4" stroke="none"/>'
 const eye='<ellipse cx="68" cy="96" rx="7.5" ry="10.8" fill="#402543" stroke="none"/><circle cx="66" cy="92" r="3.1" fill="#fff" stroke="none"/><circle cx="70" cy="101" r="1.5" fill="#ffd7ba" stroke="none"/>'
 const sparkle='<path d="M0 -11Q2 -2 10 0Q2 2 0 11Q-2 2 -10 0Q-2 -2 0 -11Z" fill="#ffcb4b" stroke="#f1a144" stroke-width="1.3"/>'
 return '<svg role="img" aria-label="小k" class="ling '+mood+'" width="'+size+'" height="'+size+'" viewBox="0 0 200 200" fill="none" stroke="#693a39" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.2">'+
 '<defs><linearGradient id="'+id+'a" x2="0.3" y2="1"><stop stop-color="#ffce62"/><stop offset=".53" stop-color="#ff9a42"/><stop offset="1" stop-color="#f87838"/></linearGradient><linearGradient id="'+id+'b" x2=".2" y2="1"><stop stop-color="#fffef1"/><stop offset=".8" stop-color="#fff3dc"/><stop offset="1" stop-color="#ffdcb5"/></linearGradient></defs>'+
 '<ellipse cx="101" cy="188" rx="57" ry="7" fill="#c5855533" stroke="none"/><g class="body">'+
 '<g class="tail"><path d="M120 173C170 198 200 151 181 116Q177 112 173 121C160 142 143 127 125 148Z" fill="'+fill('a')+'"/><path d="M158 134Q168 131 175 120Q180 113 181 123Q189 145 180 158L174 145L168 150L166 142L157 143Z" fill="#fff6da" stroke="none"/></g>'+
 '<path d="M70 129C49 157 55 181 76 181C87 193 98 183 100 182Q116 194 127 180C151 179 149 149 130 128" fill="'+fill('b')+'"/><path d="M66 164Q58 183 78 185Q93 185 90 174M134 164Q142 183 122 185Q109 185 110 174" fill="'+fill('b')+'"/>'+
 '<path d="M77 132Q44 131 51 159Q60 169 76 152" fill="'+fill('b')+'"/><g class="paw"><path d="M127 135C138 129 145 139 149 130Q158 109 168 125C178 145 153 167 133 155" fill="'+fill('b')+'"/><ellipse cx="159" cy="135" rx="5" ry="6" fill="#ffb0a3" stroke="none"/></g>'+
 '<path d="M118 136Q139 148 155 152L147 159L150 170Q129 168 110 147Z" fill="#39b7ae"/><path d="M65 121Q51 134 71 143Q103 155 133 141Q147 136 134 120" fill="#69d8c8"/>'+
 '<g class="head"><g class="ear">'+ear+'</g><g transform="translate(200) scale(-1 1)">'+ear+'</g>'+
 '<path d="M32 82Q43 50 77 45Q70 39 75 35Q85 30 94 38Q94 29 109 25Q115 25 110 39Q124 36 128 46Q158 51 168 82L177 85L172 92Q182 95 178 103C169 132 129 137 100 137C60 137 27 129 21 104Q18 95 28 92L23 85Z" fill="'+fill('a')+'"/>'+
 '<path d="M24 102Q23 96 35 94C37 59 77 59 93 79Q100 87 107 79C128 56 164 65 165 94Q178 96 175 104C161 147 40 145 24 102Z" fill="'+fill('b')+'" stroke="none"/>'+
 '<path d="M63 79q5-5 11-2m52 0q6-3 11 2" stroke="#975239" stroke-width="3"/><g stroke="none" fill="#ffb29d"><ellipse cx="49" cy="108" rx="10" ry="5"/><ellipse cx="151" cy="108" rx="10" ry="5"/></g>'+
 (mood==='happy'?'<path d="M59 98Q68 82 77 98M123 98Q132 82 141 98" stroke="#422939" stroke-width="5"/>':'<g class="eyes">'+eye+'<g transform="translate(200) scale(-1 1)">'+eye+'</g></g>')+
 '<path d="M95 99Q100 96 105 99Q104 104 100 104Q96 104 95 99" fill="#653844" stroke="none"/>'+
 (mood==='think'?'<path d="M96 112q4-3 8 0"/>':'<path d="M91 109Q100 114 109 109Q107 121 100 121Q93 121 91 109Z" fill="#ff8f83" stroke-width="2.8"/>')+
 '<path d="M52 57l6-3m6-3 2-.6" stroke="#ffe1a0" stroke-width="4"/></g>'+
 '<path d="M100 138l4 7 8 1-6 6 1 8-7-4-7 4 1-8-6-6 8-1Z" fill="#ffda56" stroke-width="2.5"/></g>'+
 '<g class="twinkles"><g transform="translate(17 54)">'+sparkle+'</g><g transform="translate(180 30) scale(.8)">'+sparkle+'</g><g transform="translate(188 51) scale(.45)">'+sparkle+'</g></g></svg>'
}
function tutorial(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let step=0,timeout,paused=reduced
 const scenes=[
 ['wave','你好，我是小k。','导入 K 线，点选某个时刻的交易。我们一起回到做决定的那一刻。'],
 ['listen','还记得当时为什么操作吗？','先核对成交，再和我聊聊。当时你看到了什么？'],
 ['think','小k帮你检索资料，分析交易','我会帮你核对信息来源，从专业的角度分析交易。'],
 ['happy','把发现留给下次的自己。','自己写一句，或选一条推荐笔记。点保存，就能在「复盘笔记」里找到它。']
 ]
 const graphic=[
 realCases.length?'<b>贵州茅台 · 模拟加仓</b>'+Desk.preview(realCases[0],true).replace('<svg ','<svg class="tinychart" '):'<b>模拟交易 · 贵州茅台</b><p>10 月 23 日，我又买了 100 股。</p>',
 '<b>我当时怎么想的</b><p class="reply">我记得加仓前就看到三季报了。</p>',
 '<div class="lookup"><b><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="6"/><path d="M13 13l5 5"/></svg> 核对时间</b><p>模拟加仓 <strong>10 月 23 日</strong></p><p>三季报标注日 <strong>10 月 26 日</strong></p><small>这份报告的日期晚了 3 天。</small></div>',
 '<b>复盘笔记</b><p>我把后来看到的财报记成了当时的依据。下次要记下第一次看到原文的时间。</p>'
 ]
 const box=$('#tour')
 function draw(){
  clearTimeout(timeout)
  const [m,t,copy]=scenes[step]
  box.innerHTML='<div class="wrap between"><b>小k带你复盘　'+(step+1)+' / 4</b><button id="skipTour">跳过引导 ×</button></div><div class="stage">'+fox(m,186)+'<div class="prop p'+step+'">'+graphic[step]+'</div></div><div class="introText" aria-live="polite"><h1>'+t+'</h1><p>'+copy+'</p></div><div class="wrap between"><div class="row"><button id="pauseTour">'+(paused?'播放':'暂停')+'</button>'+scenes.map((_,i)=>'<button class="dot '+(step===i?'lit':'')+'" data-go="'+i+'" aria-label="第 '+(i+1)+' 幕"></button>').join('')+'</div><button class="primary" id="nextTour">'+(step===3?'开始复盘':'下一步 →')+'</button></div>'
  $('#skipTour').onclick=()=>box.close()
  $('#pauseTour').onclick=()=>{paused=!paused;draw()}
  all('[data-go]').forEach(b=>b.onclick=()=>{step=+b.dataset.go;draw()})
  $('#nextTour').onclick=()=>{if(step===3)box.close();else{step++;draw()}}
  box.classList.toggle('paused',paused)
  if(!paused)timeout=setTimeout(()=>{if(step===3)box.close();else{step++;draw()}},step===0?3500:3700)
 }
 box.onclose=()=>{clearTimeout(timeout);box.innerHTML='';try{localStorage.setItem('echo.tour31','seen')}catch{}}
 draw();box.showModal()
}
