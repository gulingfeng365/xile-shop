// Domain read only: both context and run/receipt rows come from trusted
// server adapters. This code neither issues a receipt nor boards a player.
const key=v=>typeof v==='string'&&/^[a-z0-9:_-]{1,120}$/i.test(v);
const time=v=>Number.isSafeInteger(v)&&v>=0;
const safe=v=>typeof v==='string'&&v.length>0&&v.length<=120;
const scopeOf=x=>[x?.worldId,x?.accountId,x?.characterId].every(key)&&time(x?.generation)&&x.generation>0;
const sameScope=(a,b)=>scopeOf(a)&&scopeOf(b)&&a.worldId===b.worldId&&a.accountId===b.accountId&&
 a.characterId===b.characterId&&a.generation===b.generation;
const service=x=>[x?.runId,x?.routeId,x?.vehicleId].every(key)&&safe(x?.from)&&safe(x?.to)&&x.from!==x.to&&
 time(x?.departMotion)&&time(x?.arrivalMotion)&&x.departMotion<x.arrivalMotion;
const sameService=(a,b)=>service(a)&&service(b)&&
 ['runId','routeId','vehicleId','from','to','departMotion','arrivalMotion'].every(k=>a[k]===b[k]);
const reject=status=>Object.freeze({status,replay:false});
export function makeBusBoardingReplayReader({readRecord}){
 if(typeof readRecord!=='function')throw Error('Missing read-only bus receipt store');
 return async function replay({actor,run,nowMotion}={}){
  if(!scopeOf(actor)||!service(run)||!time(nowMotion))return reject('not-confirmed');
  let row;
  try{row=await readRecord({actor,runId:run.runId})}catch{return reject('unavailable')}
  if(!row||!sameScope(row.actor,actor)||!sameService(row.run,run)||row.status!=='aboard'||
     row.proofKind!=='world63-verified-right-door'||!key(row.doorProofId)||!key(row.id)||
     !time(row.boardedMotion)||row.boardedMotion>=run.departMotion)
   return reject('not-confirmed');
  if(nowMotion<row.boardedMotion||nowMotion>=run.arrivalMotion)return reject('inactive');
  return Object.freeze({status:'aboard',replay:true,receiptId:row.id,runId:run.runId,
   vehicleId:run.vehicleId,from:run.from,to:run.to});
 }
}
