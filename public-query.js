'use strict'
const feed=require('./evidence')
module.exports=kind=>async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 if(req.method!=='POST')return res.status(405).json({error:'METHOD'})
 if(req.headers.origin!=='https://'+req.headers.host||req.headers['content-type']!=='application/json')return res.status(403).json({error:'ORIGIN'})
 const input=req.body
 if(!input||typeof input!=='object'||Object.keys(input).length!==2||!Object.hasOwn(input,'code')||!Object.hasOwn(input,'day'))return res.status(422).json({error:'INPUT'})
 try{
  const result=await feed[kind]({code:input.code,day:input.day})
  return res.status(200).json(result)
 }catch(err){
  const code=err.message==='INPUT'?422:err.message==='NO_MATCH'?404:503
  return res.status(code).json({error:code===503?'UNAVAILABLE':err.message})
 }
}
