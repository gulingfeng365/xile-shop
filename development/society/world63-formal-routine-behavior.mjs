// Internal behavior bridge; no HTTP, no legal ownership, no position writes.
// The committed routine reader, map venue owner and motion owner are distinct.
import {formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
import {formalPopDurableAuthority,readFormalPopMember} from './world63-pop-formal-durable.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {footGait} from '../../site/city2d-journey-guide.js';
export const formalRoutineBehaviorAuthority=Symbol('formal routine behavior internal owner');
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,m=0)=>Number.isSafeInteger(x)&&x>=m,xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger),same=(x,y)=>xy(x)&&xy(y)&&x[0]===y[0]&&x[1]===y[1];
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const no=code=>({ok:false,code,writes:0,authorizesEmployment:false,authorizesProperty:false,authorizesPurchase:false});
const fields=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o[k]]));
const eq=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),v=>v.toString(16).padStart(2,'0')).join('');
const headSQL=`SELECT h.*,r.kind receipt_kind,r.payload_hash,r.source_receipt FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request AND r.expected_seq+1=h.seq AND r.cid=h.cid AND r.generation=h.generation AND r.x=h.x AND r.y=h.y AND r.topology_hash=h.topology_hash AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms AND r.world_version=h.world_version WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='generated-npc' AND h.subject_key=?`;
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const one=(db,s,...v)=>db.prepare(s).bind(...v).first();
const categories={rest:['home','public-rest'],self_care:['home','public-rest'],learning:['education-visit','library-visit'],livelihood_planning:['work','job-information'],provisioning_planning:['retail-visit'],social:['public-social'],leisure:['public-leisure']};
const activityOK=(a,q)=>a?.ok===true&&a.contract==='formal-population-committed-daily-activity-v1'&&a.rightsAuthority===false&&a.formalPresence===false&&eq(a,q,[...pins,'ordinal','receiptId','worldMs'])&&H(a.tickHash)&&H(a.stateId)&&K(a.cid)&&a.generation===1&&N(a.sinceWorldMs)&&a.sinceWorldMs<=q.worldMs&&N(a.untilWorldMs,q.worldMs+1)&&N(a.committedThroughWorldMs,q.worldMs)&&Object.hasOwn(categories,a.activity);
const publicKinds=new Set(['public-rest','education-visit','library-visit','job-information','retail-visit','public-social','public-leisure']);
// All target proofs are bound to the original committed actor and current
// head, not to scope fields copied from an untrusted candidate target.
const targetScope=(q,a,head)=>({...fields(q,[...pins,'ordinal','receiptId','worldMs','worldVersion','topologyHash']),cid:a.cid,generation:a.generation,originDistrict:a.originDistrict,city:a.baselineCity,activity:a.activity,from:head.position.slice()});
const safePoint=(map,p)=>{try{const t=map.at(...p);return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&pedestrianRoadPlace(t,...p)===null&&!blocker('street',...p,map,true)}catch{return false}};
const safeEdge=(map,a,b)=>{if(!same(a,b)&&a[0]!==b[0]&&a[1]!==b[1])return false;const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));return Array.from({length:n+1},(_,i)=>a.map((x,j)=>Math.round(x+(b[j]-x)*i/n))).every(p=>safePoint(map,p))};
function headDTO(h,a,q){return h&&h.cid===a.cid&&h.generation===a.generation&&h.topology_hash===q.topologyHash&&N(h.seq)&&N(h.real_ms)&&N(h.world_ms)&&h.world_ms<=q.worldMs&&h.world_version<=q.worldVersion&&H(h.payload_hash)&&xy([h.x,h.y])&&K(h.last_request)?{seq:h.seq,position:[h.x,h.y],worldMs:h.world_ms,realMs:h.real_ms,worldVersion:h.world_version,receiptId:h.last_request,receiptKind:h.receipt_kind,receiptHash:h.payload_hash}:null}
function targetOK(t,a,q){
 if(!t||t.verified!==true||!K(t.venueId)||!xy(t.position)||!categories[a.activity].includes(t.kind)||!eq(t,q,['worldVersion','worldMs','topologyHash'])||t.epochId!==q.epochId||t.epochAt!==q.epochAt||t.city!==a.baselineCity||!K(t.mapReceipt))return false;
 if(publicKinds.has(t.kind))return t.publicEntrance===true&&t.privateAccess!==true;
 // Actual homes and jobs must be read from respective owners, not from model.
 return t.kind==='home'?t.ownerProof?.kind==='verified-residence-right'&&eq(t.ownerProof,a,['cid','generation'])&&t.ownerProof.venueId===t.venueId&&t.ownerProof.active===true&&K(t.ownerProof.receiptId):t.kind==='work'&&a.adultSchedule===true&&t.ownerProof?.kind==='verified-current-assignment'&&eq(t.ownerProof,a,['cid','generation'])&&t.ownerProof.venueId===t.venueId&&t.ownerProof.active===true&&K(t.ownerProof.receiptId)&&N(t.ownerProof.shiftStart)&&t.ownerProof.shiftStart<=q.worldMs&&N(t.ownerProof.shiftEnd,q.worldMs+1);
}
export function createFormalRoutineBehavior({activityScheduler,readMapTargets,verifyMapTarget,readDynamicClearance,readCurrentClock,readCanonicalMember=readFormalPopMember,now=Date.now}={}){
 const issued=new WeakMap();
 return Object.freeze({
 async read(env,q,authority){
  if(authority!==formalRoutineBehaviorAuthority||!env?.XILE_DB?.prepare||!activityScheduler?.readIndividualActivity||typeof readMapTargets!=='function'||typeof verifyMapTarget!=='function'||!N(q?.ordinal,1)||!H(q?.receiptId)||!N(q?.worldVersion,1)||!N(q?.worldMs,1)||!H(q?.topologyHash)||!q.map?.at)return no('behavior-authority-or-scope');
  try{
   const db=env.XILE_DB,w=await one(db,worldSQL);if(!eq(w,q,['epochId','epochAt','worldVersion','worldMs']))return no('current-processed-world-required');
   const p={...fields(q,pins),ordinal:q.ordinal,receiptId:q.receiptId,worldMs:q.worldMs},a=await activityScheduler.readIndividualActivity(env,p,formalPopulationActivityAuthority);
   if(!activityOK(a,p))return no('no-current-committed-routine');
   const existing=await readCanonicalMember(db,{...p},formalPopDurableAuthority);if(existing)return no('canonical-overlay-owner-required');
   const raw=await one(db,headSQL,q.epochId,q.epochAt,String(q.ordinal)),head=headDTO(raw,a,q);
   if(raw&&!head)return no('motion-identity-or-topology-changed');
   if(!head)return {...no('no-authoritative-motion-anchor'),routine:a.activity,modelOnly:true,actualPosition:null};
   if(!safePoint(q.map,head.position))return no('anchor-not-walkable');
   if(!K(a.originDistrict)||!Number.isInteger(a.baselineCity)||a.baselineCity<0||a.baselineCity>62||(q.originDistrict!==undefined&&q.originDistrict!==a.originDistrict))return no('routine-original-district-required');
   const scope=targetScope(q,a,head),candidates=await readMapTargets(env,scope);
   if(!Array.isArray(candidates)||candidates.length>32)return no('bounded-owner-targets-unavailable');
   const targets=[];for(const t of candidates)if(targetOK(t,a,q)&&safePoint(q.map,t.position)&&await verifyMapTarget(env,t,{...q,...scope})===true)targets.push(t);
   targets.sort((a,b)=>Number(publicKinds.has(a.kind))-Number(publicKinds.has(b.kind))||Math.hypot(a.position[0]-head.position[0],a.position[1]-head.position[1])-Math.hypot(b.position[0]-head.position[0],b.position[1]-head.position[1])||a.venueId.localeCompare(b.venueId));
   let target=null,route=null;for(const t of targets){
    const [x,y]=head.position,[u,v]=t.position,legs=[[[x,y],[u,y],[u,v]],[[x,y],[x,v],[u,v]]];
    for(const points of legs){const ps=points.filter((p,i)=>!i||!same(p,points[i-1]));if(ps.every((p,i)=>i===0||safeEdge(q.map,ps[i-1],p))){const length=ps.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-ps[i][0],p[1]-ps[i][1]),0);if(length<=1800){target=t;route=ps;break}}}if(target)break;
   }
   if(!target)return {...no('no-verified-walkable-target'),routine:a.activity,actualPosition:head.position,modelOnly:false};
   const w2=await one(db,worldSQL),r2=await one(db,headSQL,q.epochId,q.epochAt,String(q.ordinal)),a2=await activityScheduler.readIndividualActivity(env,p,formalPopulationActivityAuthority);
   if(!eq(w2,w,['epochId','epochAt','worldVersion','worldMs'])||!headDTO(r2,a,q)||r2.last_request!==head.receiptId||!activityOK(a2,p)||a2.tickHash!==a.tickHash||a2.activity!==a.activity||!eq(a2,a,['stateId','cid','generation','originDistrict','baselineCity']))return no('behavior-fence-changed');
   const result=Object.freeze({ok:true,source:'formal-committed-routine-motion-plan-v1',...fields(q,[...pins,'ordinal','worldVersion','worldMs','topologyHash']),cid:a.cid,generation:a.generation,receiptId:a.receiptId,stateId:a.stateId,tickHash:a.tickHash,routine:a.activity,untilWorldMs:a.untilWorldMs,head,target:Object.freeze({...target,position:target.position.slice()}),route,actualPosition:head.position,atVerifiedPublicEntrance:publicKinds.has(target.kind)&&same(head.position,target.position),actualTravel:head.receiptKind==='walk'?{lastMotionReceipt:head.receiptId,position:head.position}:null,actualResidence:null,actualEmployment:null,actualPurchase:null,actualAttendance:null,writes:0,authorizesEmployment:false,authorizesProperty:false,authorizesPurchase:false});
   issued.set(result,{a:Object.freeze({...a}),q:Object.freeze({...q}),head:Object.freeze({...head,position:Object.freeze(head.position.slice())}),target:Object.freeze({...target,position:Object.freeze(target.position.slice())}),route:Object.freeze(route.map(p=>Object.freeze(p.slice())))});return result;
  }catch{return no('behavior-source-unavailable')}
 },
 async nextStep(env,plan,authority){
  if(authority!==formalRoutineBehaviorAuthority||!issued.has(plan)||typeof readDynamicClearance!=='function'||typeof readCurrentClock!=='function')return no('unverified-plan');
  const {q,a,head,route}=issued.get(plan);
  if(route.length<2)return {...no('at-target-no-entry-authority'),actualPosition:head.position};
  try{
   const db=env.XILE_DB,p={...fields(q,pins),ordinal:q.ordinal,receiptId:q.receiptId,worldMs:q.worldMs},current=await one(db,worldSQL),clock=await readCurrentClock(env),actual=await one(db,headSQL,q.epochId,q.epochAt,String(q.ordinal)),fresh=await activityScheduler.readIndividualActivity(env,p,formalPopulationActivityAuthority);
   if(!eq(current,q,['epochId','epochAt','worldVersion','worldMs'])||clock?.source!=='formal-committed-processed-clock-v1'||clock.ok!==true||clock.readyForActualActivities!==true||clock.paused!==false||!eq(clock,q,['epochId','epochAt','worldVersion'])||clock.processedWorldMs!==q.worldMs||!N(clock.authoritativeWorldMs,q.worldMs)||clock.authoritativeWorldMs-q.worldMs>300000||!headDTO(actual,a,q)||actual.last_request!==head.receiptId||!activityOK(fresh,p)||fresh.tickHash!==a.tickHash||fresh.activity!==a.activity||!eq(fresh,a,['stateId','cid','generation','originDistrict','baselineCity'])||await verifyMapTarget(env,issued.get(plan).target,{...q,...targetScope(q,fresh,head)})!==true)return no('routine-step-fence-changed');
   const elapsed=now()-head.realMs;if(!Number.isFinite(elapsed)||elapsed<100)return no('motion-too-soon');
   const hold=elapsed>2000,pace=footGait({formal:true,outside:true}).walking,dist=hold?0:Math.min(80,Math.floor(pace*elapsed/1000)),next=route[1],from=head.position.slice(),to=hold?from.slice():from.map((v,i)=>v+Math.sign(next[i]-v)*Math.min(Math.abs(next[i]-v),dist));
   if(!safeEdge(q.map,from,to)||(!hold&&same(from,to)))return no('unverified-step');
   const realMs=now(),input={...fields(plan,[...pins,'ordinal','cid','generation','receiptId','stateId','tickHash','worldVersion','worldMs','topologyHash']),expectedSeq:head.seq,priorMotionReceipt:head.receiptId,realMs,from,to,kind:hold?'hold':'walk',targetVenue:plan.target.venueId,mapReceipt:plan.target.mapReceipt};
   const proof=await readDynamicClearance(env,input,q);if(proof?.verified!==true||proof.clear!==true||proof.complete!==true||!K(proof.receiptId)||JSON.stringify(proof.input)!==JSON.stringify(input))return no('dynamic-clearance-unverified');
   const token=await hash(['formal-routine-step-v1',input,proof.receiptId]);return {ok:true,source:'formal-routine-step-candidate-v1',...input,clearanceReceipt:proof.receiptId,token,actualMovementCommitted:false,writes:0};
  }catch{return no('step-source-unavailable')}
 }
 });
}
