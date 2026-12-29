'use strict'
const Sheet=(()=>{
async function excel(buf){
 const data=new DataView(buf),u=i=>data.getUint16(i,true),v=i=>data.getUint32(i,true)
 let end=data.byteLength-22
 while(end>=0&&v(end)!==0x06054b50)end--
 if(end<0)throw Error('无法读取工作簿，请另存为未加密 XLSX 或 CSV。')
 const files=new Map(),decoder=new TextDecoder()
 let p=v(end+16)
 for(let i=0;i<u(end+10);i++){
  if(v(p)!==0x02014b50)throw Error('工作簿目录损坏')
  const key=decoder.decode(new Uint8Array(buf,p+46,u(p+28)))
  files.set(key,{pos:v(p+42),size:v(p+20),method:u(p+10)})
  p+=46+u(p+28)+u(p+30)+u(p+32)
 }
 async function xml(key){
  const entry=files.get(key)
  if(!entry)return null
  const {pos,size,method}=entry,start=pos+30+u(pos+26)+u(pos+28)
  const blob=new Blob([new Uint8Array(buf,start,size)])
  const stream=method===0?blob.stream():blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const reader=stream.getReader(),parts=[]
  let total=0
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   if((total+=value.length)>12000000){await reader.cancel();throw Error('工作表过大，请导出单只股票的 CSV。')}
   parts.push(value)
  }
  const raw=await new Blob(parts).text()
  if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('不支持带外部定义的工作表')
  const doc=new DOMParser().parseFromString(raw,'application/xml')
  if(doc.querySelector('parsererror'))throw Error('工作表格式错误')
  return doc
 }
 const book=await xml('xl/workbook.xml'),rel=await xml('xl/_rels/workbook.xml.rels')
 const id=book?.querySelector('sheet')?.getAttribute('r:id')
 const target=[...(rel?.querySelectorAll('Relationship')||[])].find(x=>x.getAttribute('Id')===id)?.getAttribute('Target')
 const name=target?(target.startsWith('/')?target.slice(1):'xl/'+target):'xl/worksheets/sheet1.xml'
 const doc=await xml(name)
 if(!doc)throw Error('未找到首个工作表')
 if(/^(true|1)$/i.test(book?.querySelector('workbookPr')?.getAttribute('date1904')))throw Error('1904 日期系统请另存为 CSV')
 const strings=await xml('xl/sharedStrings.xml')
 const pool=[...(strings?.querySelectorAll('si')||[])].map(x=>x.textContent)
 const result=[]
 for(const row of doc.querySelectorAll('sheetData row')){
  const a=[]
  for(const c of row.querySelectorAll('c')){
   const t=c.getAttribute('t'),letters=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0]
   const j=letters?[...letters].reduce((s,x)=>s*26+x.charCodeAt(0)-64,0)-1:a.length
   if(j>=128)continue
   const val=c.querySelector('v')?.textContent||''
   a[j]=t==='s'?pool[+val]:t==='inlineStr'?c.querySelector('is')?.textContent:val
  }
  if(a.length)result.push(a)
  if(result.length>6050)throw Error('行数过多，请截取所需区间。')
 }
 return result
}
async function read(file,kind){
 if(!file.size||file.size>10*1024**2)throw Error('请使用 10 MB 以内的非空文件。')
 if(/^image\/(jpeg|png|webp)$/.test(file.type)){
  if(kind!=='image'&&kind!=='new')throw Error('这里需要表格文件。')
  const image=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file)})
  const el=new Image();el.src=image
  try{await el.decode()}catch{throw Error('图片已损坏，请重新截取。')}
  return {image,rows:[]}
 }
 if(kind==='image')throw Error('请选择 PNG、JPG 或 WebP 图片。')
 if(/\.xls$/i.test(file.name))throw Error('旧版 XLS 请另存为 XLSX 或 CSV。')
 const buf=await file.arrayBuffer()
 let rows
 if(/\.xlsx$/i.test(file.name))rows=await excel(buf)
 else{
  let s
  try{s=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{s=new TextDecoder('gb18030').decode(buf)}
  rows=Journal.lines(s)
 }
 return Journal.parse(rows,kind==='ops'?'ops':'bars')
}
return {read}
})()
