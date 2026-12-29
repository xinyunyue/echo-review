'use strict'
const J=require('./journal')
const CN='https://www.cninfo.com.cn'
const validCode=c=>/^(?:60[0135]|688|00[0123]|30[01])\d{3}$/.test(c)
const fmt=d=>d.toISOString().slice(0,10)
const shift=(day,n)=>fmt(new Date(Date.parse(day)+n*86400000))
const min=(a,b)=>a<b?a:b
function check({code,day}){
 if(typeof code!=='string'||!validCode(code)||typeof day!=='string'||!day||J.day(day)!==day||day>J.isoToday()||day<'1990-01-01')throw Error('INPUT')
}
async function json(url,opts={}){
 const res=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(9500)})
 if(!res.ok)throw Error('HTTP')
 let n=0,parts=[]
 for await(const x of res.body){if((n+=x.length)>3000000)throw Error('SIZE');parts.push(x)}
 return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
let listing
async function security(code){
 if(!listing||Date.now()-listing.at>21600000){
  const data=await json(CN+'/new/data/szse_stock.json')
  if(!Array.isArray(data.stockList))throw Error('FORMAT')
  listing={at:Date.now(),rows:data.stockList}
 }
 const company=listing.rows.find(x=>x.code===code&&x.category==='A股')
 if(!company||!/^[a-z0-9]+$/i.test(company.orgId))throw Error('CODE')
 return company
}
function parseCN(data,code,from,to){
 if(!Array.isArray(data.announcements)&&data.totalRecordNum!==0)throw Error('FORMAT')
 const list=[]
 for(const x of data.announcements||[]){
  const path=String(x.adjunctUrl),m=path.match(/^finalpage\/(\d{4}-\d{2}-\d{2})\/\d+\.pdf$/i)
  if(x.secCode!==code||!m||m[1]<from||m[1]>to)continue
  const title=String(x.announcementTitle||'').replace(/<[^>]*>/g,'').slice(0,150)
  if(title)list.push({date:m[1],title,url:'https://static.cninfo.com.cn/'+path,source:'巨潮资讯',name:x.secName})
 }
 return {list,partial:data.totalRecordNum>list.length}
}
async function originals(code,from,to){
 const company=await security(code)
 const body=new URLSearchParams({pageNum:1,pageSize:40,column:code.startsWith('6')?'sse':'szse',tabName:'fulltext',stock:code+','+company.orgId,seDate:from+'~'+to,isHLtitle:'true'})
 const data=await json(CN+'/new/hisAnnouncement/query',{method:'POST',body,headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8',Referer:CN+'/new/commonUrl?url=disclosure%2Flist%2Fsearch'}})
 return {...parseCN(data,code,from,to),name:company.zwjc}
}
async function announcements(code,from,to){
 const url='https://np-anotice-stock.eastmoney.com/api/security/ann?'+new URLSearchParams({sr:-1,page_size:50,page_index:1,ann_type:'A',stock_list:code,begin_time:from,end_time:to})
 const rows=(await json(url)).data
 if(!Array.isArray(rows?.list))throw Error('FORMAT')
 const list=[]
 for(const d of rows.list){
  const firm=d.codes?.find(x=>x.stock_code===code),date=d.notice_date?.slice(0,10)
  if(!firm||!date||date<from||date>to||!/^AN\d+$/.test(d.art_code))continue
  list.push({date,title:String(d.title).slice(0,150),name:firm.short_name,source:'东方财富',url:'https://data.eastmoney.com/notices/detail/'+code+'/'+d.art_code+'.html'})
 }
 return {list,partial:rows.total_hits>list.length}
}
async function ratios(code,from,to){
 const url='https://datacenter-web.eastmoney.com/api/data/v1/get?'+new URLSearchParams({reportName:'RPT_LICO_FN_CPD',columns:'ALL',filter:'(SECURITY_CODE="'+code+'")(NOTICE_DATE>=\''+from+'\')(NOTICE_DATE<=\''+to+'\')',pageSize:12,pageNumber:1,source:'WEB',client:'WEB'})
 const data=await json(url)
 if(data.code===9201)return []
 if(!data.success||!Array.isArray(data.result?.data))throw Error('FORMAT')
 return data.result.data.filter(x=>x.SECURITY_CODE===code&&x.NOTICE_DATE?.slice(0,10)>=from&&x.NOTICE_DATE.slice(0,10)<=to).map(x=>({
  date:x.NOTICE_DATE.slice(0,10),period:x.REPORTDATE.slice(0,10),name:x.SECURITY_NAME_ABBR,
  revenue:Number.isFinite(x.YSTZ)?x.YSTZ:null,profit:Number.isFinite(x.SJLTZ)?x.SJLTZ:null,update:x.UPDATE_DATE?.slice(0,10),url
 }))
}
function anchor(day){return day.slice(0,7)+'-01'}
async function lookup({code,day}){
 check({code,day})
 // Whole months prevent disclosing the order's exact day or time.
 const from=anchor(shift(day,-60)),to=min(shift(anchor(shift(day,63)),-1),J.isoToday())
 const [cn,em,fin]=await Promise.allSettled([originals(code,from,to),announcements(code,from,to),ratios(code,from,to)])
 const primary=cn.value?.list||[],second=em.value?.list||[],metrics=fin.value||[]
 if(!cn.value&&!em.value&&!fin.value)throw Error('UNAVAILABLE')
 const docs=primary.slice()
 const key=t=>t.replace(/^.*?[:：]/,'').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g,'')
 for(const doc of primary){
  const other=second.find(x=>key(x.title).length>=6&&(key(doc.title)===key(x.title)||key(doc.title)===key(doc.name)+key(x.title)||key(x.title)===key(x.name)+key(doc.title)))
  if(other){doc.alternative=other.url;if(other.date!==doc.date)doc.conflict=other.date}
 }
 for(const x of second)if(!primary.some(p=>p.alternative===x.url))docs.push(x)
 const sourceStatus=[cn,em,fin].map((s,i)=>({source:['巨潮资讯','东方财富公告','东方财富业绩报表'][i],ok:s.status==='fulfilled',partial:!!s.value?.partial}))
 const name=cn.value?.name||docs[0]?.name||metrics[0]?.name
 if(!name)throw Error('NO_MATCH')
 return {code,day,name,from,to,docs,metrics,sourceStatus,fetched:new Date().toISOString()}
}
async function candles({code,day}){
 check({code,day})
 const stock=(code[0]==='6'?'sh':'sz')+code
 const from=anchor(shift(day,-100)),to=min(shift(anchor(shift(day,92)),-1),J.isoToday())
 const url='https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+[stock,'day',from,to,260,''].join(',')
 const r=(await json(url)).data?.[stock]
 if(!Array.isArray(r?.day)||!r.day.length)throw Error('NO_MATCH')
 const data=J.parse([['日期','开','收','高','低','成交量'],...r.day.map(b=>b.slice(0,6))])
 if(!data.rows.some(b=>b.date===day))throw Error('NO_MATCH')
 return {bars:data.rows,url,name:r.qt?.[stock]?.[1],from,to,code,fetched:new Date().toISOString()}
}
module.exports={check,parseCN,lookup,candles}
