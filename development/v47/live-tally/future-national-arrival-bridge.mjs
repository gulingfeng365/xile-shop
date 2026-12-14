
import {createPrivateStationFrontier,joinPrivateStationFrontiers,turnoutAt,stationOptionTotals} from './station-turnout-policy.mjs';
const id=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const need=(x,m)=>{if(!x)throw Error('private-station-frontier:'+m);};
// Deployment must supply private storage (immutable by contest/manifest/part),
// the trusted policy reader and the pinned citizen/issue behavior adapter.
// This is deliberately not a public request handler.
export function createCertifiedFrontierBridge({readAuthorizedTurnout,modelFrozenElector,storage,stationIds}={}){
 need([readAuthorizedTurnout,modelFrozenElector,storage?.put,storage?.has,storage?.readStation].every(x=>typeof x==='function')&&Array.isArray(stationIds)&&stationIds.length===1024&&new Set(stationIds).size===1024,'missing-serving-infrastructure');
 const ord=new Map(stationIds.map((s,i)=>[s,i]));
 async function policyFor(e){
  const p=await readAuthorizedTurnout(e.id);
  need(p?.verified===true&&p.id===e.id&&p.planDigest===e.planDigest&&p.npcManifest===e.npcManifest&&
    p.clock==='wall'&&p.opensAt===e.opensAtUtcMs&&int(p.closesAt,p.opensAt+1)&&id(p.privateSeed)&&
    Array.isArray(p.optionIds)&&p.optionIds.length>=2&&typeof p.stationKit==='function','approved-wall-clock-policy-required');
  return p;
 }
 function config(p,station){return {station,opensAt:p.opensAt,closesAt:p.closesAt,seed:p.privateSeed,optionIds:p.optionIds,stationKit:p.stationKit(station)};}
 async function openPart(e,part){
  need(int(part,0,e.partCount-1),'part-outside-roster');
  const p=await policyFor(e), acc=new Map();let total=0;
  return {
   async accept(row,station){
    need(row?.eligible===true&&ord.has(station),'unproven-eligible-station');
    let v=acc.get(station);if(!v){v=createPrivateStationFrontier(config(p,station));acc.set(station,v);}
    const input=await modelFrozenElector(row,{id:e.id,station,opensAt:p.opensAt,closesAt:p.closesAt,
      mode:'wall',optionIds:p.optionIds});
    v.visit(input);total++;
   },
   finish(){return {id:e.id,part,clock:'wall',total,rows:[...acc].sort(([a],[b])=>ord.get(a)-ord.get(b)).map(([,v])=>v.snapshot())};}
  };
 }
 async function commit(key,entry,registered){
  need(entry?.id&&int(entry.part,0)&&Array.isArray(registered)&&Array.isArray(entry.rows),'private-checkpoint-shape');
  const counts=new Map(registered.map(x=>[stationIds[x.ordinal],x.registered]));
  need(counts.size===registered.length&&entry.rows.length===counts.size&&new Set(entry.rows.map(x=>x.station)).size===counts.size&&
   entry.rows.every(x=>counts.get(x.station)===x.registered)&&registered.reduce((n,x)=>n+x.registered,0)===entry.total,'wrong-roster-frontier-coverage');
  await storage.put(key,entry);
 }
 async function countStation(e,station,keys,now){
  const p=await policyFor(e);need(ord.has(station)&&Array.isArray(keys)&&keys.length===e.partCount&&new Set(keys).size===keys.length,'station-source-pieces');
  const pieces=[];
  for(let i=0;i<keys.length;i++){
   const x=await storage.readStation(keys[i],station);need(x?.id===e.id&&x.part===i&&x.clock==='wall','ordered-complete-prepared-sources');
   if(x.row)pieces.push(x.row);
  }
  const result=joinPrivateStationFrontiers(config(p,station),pieces);
  return {participation:turnoutAt(result,now),stationResult:stationOptionTotals(result,{at:now,verified:true})};
 }
 return {openPart,hasPart:key=>storage.has(key),commit,countStation};
}
