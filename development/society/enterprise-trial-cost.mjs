// Trial-only costing. The world worker explicitly opts an isolated snapshot in.
// These evidence rows never move funds and are not exposed by enterpriseView.
const worlds=new WeakSet();
export function enableIsolatedEnterpriseCost(s,env){
 if(env?.SOCIETY==='sandbox'&&env.SOCIETY_ENTERPRISE_COST==='isolated')worlds.add(s)
}
const enabled=s=>worlds.has(s);
const uint=n=>Number.isSafeInteger(n)&&n>=0;
const signature=d=>d&&JSON.stringify([d.source,d.carrier,d.due,d.km]);
function get(s,q){
 if(!enabled(s))return null;
 return q.inventoryCostTrial??={legacyUnits:q.stock,batches:[],sales:[]};
}
function aligned(b,q){
 return !b.inconsistent&&uint(b.legacyUnits)&&uint(q.stock)&&
  b.batches.every(x=>uint(x.usedUnits)&&x.usedUnits<=x.units)&&
  b.legacyUnits+b.batches.reduce((sum,x)=>sum+x.units-x.usedUnits,0)===q.stock;
}
export function prepareTrialBatch(s,q,request,procurement,freight){
 const b=get(s,q);if(!b)return;
 const sig=signature(q.delivery);
 if(typeof request!=='string'||!request||!sig||!uint(procurement)||!uint(freight)||!uint(procurement+freight)||
   b.batches.some(x=>x.id===request)) {delete b.pending;return}
 b.pending={id:request,signature:sig,procurement,freight};
}
export function receiveTrialBatch(s,q,units){
 const b=get(s,q);if(!b)return;
 const pending=b.pending;
 delete b.pending;
 if(!aligned(b,q)||!uint(units)||units===0){b.inconsistent=true;return}
 if(pending?.signature!==signature(q.delivery)||b.batches.some(x=>x.id===pending?.id)){
  b.legacyUnits+=units;
  return;
 }
 const {id,procurement,freight}=pending;
 b.batches.push({id,units,procurement,freight,usedUnits:0});
}
export function recordTrialSale(s,q,gross,tax,channel,request=null){
 const b=get(s,q);if(!b)return;
 let batch=null,cost=null;
 if(!aligned(b,q)||q.stock<1)b.inconsistent=true;
 else if(b.legacyUnits>0)b.legacyUnits--;
 else{
  const lot=b.batches.find(x=>x.usedUnits<x.units);
  if(lot){
   batch=lot.id;
   const n=BigInt(lot.units),amount=BigInt(lot.procurement)+BigInt(lot.freight);
   const through=BigInt(lot.usedUnits+1);
   cost=Number(amount*through/n-amount*(through-1n)/n);
   lot.usedUnits++;
  }else b.inconsistent=true;
 }
 b.sales.push({number:q.sales+1,request,channel,gross,tax,batch,cost});
}
