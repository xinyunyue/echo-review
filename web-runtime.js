'use strict'
// Only included in the hosted build. Raw answers stay in the browser.
const WebReview=(()=>{
 const format=[{type:'text',languages:['zh']}]
 const options={expectedInputs:format,expectedOutputs:format}
 const ready=(async()=>{
  try{return typeof LanguageModel!=='undefined'&&await LanguageModel.availability(options)==='available'}
  catch{return false}
 })()
 async function ask(payload){
  const cards=WebPrompts.input(payload)
  if(await ready){
   let model
   try{
    const req=WebPrompts.request(cards)
    const signal=AbortSignal.timeout(16000)
    model=await LanguageModel.create({...options,initialPrompts:[req.messages[0]],signal})
    const response=await model.prompt(req.messages[1].content,{responseConstraint:req.response_format.json_schema.schema,signal})
    return {model:'浏览器端模型',questions:WebPrompts.verify(JSON.parse(response),cards)}
   }catch{}finally{model?.destroy()}
  }
  if(cards.phase==='audit')return {questions:{focus:'结果偏差'}}
  if(cards.phase==='talk'){
   const topic={info:'source',hyp:'plan',later:'result'}[cards.turn]
   return {guided:true,questions:WebPrompts.verify({topic},cards)}
  }
  throw Error('GUIDED')
 }
 function example(item,o,basis){
  const preset=exampleInsights[item.code],original=realCases.find(c=>c.code===item.code)
  if(!item.realTrial||!original||!preset||preset.basis!==basis||item.ops.length!==original.ops.length)return null
  if(o!==item.ops[1]||item.ops.some((v,i)=>['date','time','side','price','qty','fee','gain'].some(k=>v[k]!==original.ops[i][k])))return null
  return {...preset,prepared:true}
 }
 return {ask,example}
})()
