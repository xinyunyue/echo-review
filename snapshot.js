// Public evidence and fictional trades are deliberately separated.
const {marketCase,catalog}=require('./market')
const base=[
 {id:'A',name:'海岚零部件',day:'2025-05-13',buy:'2025-05-12',sell:'2025-05-15',p:[10,9,10.5],heat:84,at:'2025-05-13T18:40',plan:'等公司正式公告确认订单后再加仓。',news:'行业简讯提到双方正在洽谈订单，尚未披露签约结果。',report:'公司发布正式公告，确认已签署订单。',memory:'我记得是看了订单公告才加仓的。'},
 {id:'B',name:'云谷制造',day:'2025-06-10',buy:'2025-06-09',sell:'2025-06-12',p:[10,11,9.95],heat:52,at:'2025-06-10T09:00',plan:'确认正式订单公告后再加仓。',news:'早间简讯跟进客户订单进展。',report:'公司公告确认新订单已签署。',memory:'我记得公告已经发布。'},

]
function snapshot(id,stage){
 if(Object.hasOwn(catalog,id))return marketCase(id,stage)
 const src=base.find(c=>c.id===id)
 if(!src)return null
 const c={...src,p:src.p.slice(0,stage+1),time:src.day+'T10:30'}
 if(stage<2){
   for(const k of ['memory','sell'])delete c[k]
   if(!stage||src.at>=c.time)for(const k of ['at','report','url'])delete c[k]
   if(!stage)for(const k of ['news','day','time','heat'])delete c[k]
 }
 return c
}
module.exports=(req,res)=>{
 const {id,stage}=req.query
 if(!/^[012]$/.test(stage))return res.status(400).json({error:'阶段无效'})
 const data=snapshot(id,Number(stage))
 res.setHeader('Cache-Control','private, no-store')
 return data?res.status(200).json(data):res.status(404).json({error:'案例不存在'})
}
module.exports.snapshot=snapshot
