// Business submissions still hit the authenticated test HTTP bridge.
// The real WebSocket recovers status, including after simulated reply loss.
import {watchReceipt,readReceipt} from '../../src/receipt-watch.mjs';
import {buyer,metrics,now,phaseList} from './scenarios.mjs';

export function purchases({scenario,roster,port,token,origin,transit}){
 const customers=roster.flatMap((role,i)=>buyer(role,i)?[i]:[]);
 const stats=Object.fromEntries(phaseList(scenario).map(stage=>[stage,
   Object.fromEntries(['local','crossCity'].map(name=>[name,{
    ...metrics(['latency','query']),sent:0,accepted:0,missingReplies:0,recovered:0,settled:0,
    denied:0,lookups:0,lookupDenials:0,httpErrors:0,pending:0
   }]))]));
 const pending=new Map(),seen=new Map();
 let counter=0,next=0,peakPending=0,late=0,missed=0,duplicates=0,misrouted=0;
 function order(i,t,stage){
  const report=stats[stage][roster[i]==='control'?'crossCity':'local'];
  const id='basket-'+i+'-'+(++counter);
  const operation={i,id,t,report,missing:counter%7===0,check:t+(counter%7===0?650:3000)};
  pending.set(i,operation);report.sent++;report.pending++;peakPending=Math.max(peakPending,pending.size);
  const issue=transit(),reply=transit();
  issue(t,async()=>{
   let status=0;
   try{
    const r=await fetch('http://127.0.0.1:'+port+'/test-checkout',{method:'POST',
      headers:{Origin:origin,Cookie:'fixture='+token[i],'X-Fixture-Order':id},signal:AbortSignal.timeout(5000)});
    status=r.status;await r.arrayBuffer();
   }catch{}
   reply(now(),()=>{
    if(pending.get(i)!==operation){late++;return}
    if(status===409){
     report.denied++;report.pending--;pending.delete(i);return;
    }
    if(status!==200)report.httpErrors++;
    else if(operation.missing)report.missingReplies++;
    else report.accepted++;
    // A suppressed HTTP reply only wakes up via an independent timeout.
    if(!operation.missing)operation.check=now();
   });
  });
 }
 function update(t,stage,duration,clients){
  if(t>=next){
   const i=customers[(counter*37)%customers.length];
   if(clients[i].ch.state==='live'&&!pending.has(i)){
    order(i,t,stage);
    next=t+Math.max(450,Math.min(1800,duration/155));
   }else{next=t+40;missed++}
  }
  check(t,clients);
 }
 function check(t,clients){
  for(const [i,q] of pending)if(t>=q.check){
   const {ch}=clients[i];
   if(ch.state!=='live'||!watchReceipt(ch,q.id))continue;
   q.report.lookups++;q.check=t+800;q.checked=t;
  }
 }
 function receive(i,q,t){
  if(q.type!=='receipt')return false;
  if(seen.has(q.request)){
   if(seen.get(q.request)!==i){misrouted++;return false}
   duplicates++;return true;
  }
  const op=pending.get(i);
  if(!op||op.id!==q.request){misrouted++;return false}
  const result=readReceipt(q,op.id),{report}=op;
  if(!result)return false;
  if(result.state==='denied'){report.lookupDenials++;return true}
  if(result.state!=='settled')return true;
  report.settled++;report.pending--;if(op.missing)report.recovered++;
  report.latency.add(t-op.t);report.query.add(t-op.checked);
  seen.set(q.request,i);pending.delete(i);
  return true;
 }
 function summary(){
  return {stats,customers:customers.length,peakPending,late,missed,duplicates,misrouted,
    submitted:counter,pending:pending.size,settled:seen.size};
 }
 return {update,check,receive,summary};
}
