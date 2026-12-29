'use strict'
// No timers, notifications, storage or service. Tests pass in an explicit clock.
const {parse,run}=require('./core')
function due(tasks,records,time,health='ok'){
 return tasks.flatMap(t=>t.paused||t.next>time?[]:run(t,records,time,health))
}
function create(text,old){
 return {rule:{...parse(text),every:30,cool:60},version:(old?.version||0)+1,next:0,sent:[],paused:false}
}
module.exports={due,create}
if(require.main===module){
 const rule=create('正式公告晚于加仓且跌幅达到 5%')
 const records=[{id:'fixture',name:'模拟检查',day:'2025-07-24',time:'2025-07-24',at:'2025-07-29',p:[20,18.5]}]
 const t=Date.UTC(2025,7,1)
 for(const [i,status] of ['ok','stale','ok'].entries())console.log(due([rule],records,t+i*1800000,status))
}
