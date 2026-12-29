// Public evidence and fictional trades are deliberately separated.
const base=[
 {id:'A',name:'海岚零部件',day:'2025-05-13',buy:'2025-05-12',sell:'2025-05-15',p:[10,9,10.5],heat:84,at:'2025-05-13T18:40',plan:'等公司正式公告确认订单后再加仓。',news:'行业简讯提到双方正在洽谈订单，尚未披露签约结果。',report:'公司发布正式公告，确认已签署订单。',memory:'我记得是看了订单公告才加仓的。'},
 {id:'B',name:'云谷制造',day:'2025-06-10',buy:'2025-06-09',sell:'2025-06-12',p:[10,11,9.95],heat:52,at:'2025-06-10T09:00',plan:'确认正式订单公告后再加仓。',news:'早间简讯跟进客户订单进展。',report:'公司公告确认新订单已签署。',memory:'我记得公告已经发布。'},
 {id:'C',name:'贵州茅台',day:'2024-10-23',buy:'2024-10-22',sell:'2024-10-30',p:[1550,1530,1510],heat:null,at:'2024-10-26',plan:'等三季报披露，核对单季营收同比增速是否超过 10%，再加仓。',news:'复盘笔记提到看好三季度增长，但没有附上财报原文。',report:'2024 年三季报第 1 页披露，第三季度营业收入同比增长 15.29%，超过笔记中的 10% 阈值。',url:'https://static.cninfo.com.cn/finalpage/2024-10-26/1221523519.PDF#page=1',memory:'我记得当时看到了三季报中的增速。'}
]
function snapshot(id,stage){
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
