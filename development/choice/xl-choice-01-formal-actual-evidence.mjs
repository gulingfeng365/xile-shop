// R862 original own-role actual receipt read adapter, not a movement,
// employment, fare, position, attendance, quote or settlement authority.
import {readWorld63SceneAuthority} from '../society/world63-scene-authority.mjs';
import {readWorld63Epoch,world63VisualReturnScope} from '../society/world63-visual-return.mjs';
import {readClock} from '../society/worker.mjs';
export const formalActualChoiceAuthority=Symbol('original authenticated own-role receipt evidence only');
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=180&&x===x.trim()&&!/[\x00-\x1f]/.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const scopeFields=['actorScope','epochId','worldVersion','worldMs','motionMs','clockRevision'];
const same=(a,b)=>!!a&&!!b&&scopeFields.every(k=>a[k]===b[k]);
const activeStages=new Set(['boarded-awaiting-departure','in-transit','awaiting-actual-arrival-confirmation']);
const flags=Object.freeze({complete:false,physicalPosition:null,actualTravelTime:null,actualDeparture:null,fare:null,seatAvailability:null,modelIntent:null,displayAuthority:false,authorizesMovement:false,authorizesSeat:false,authorizesAttendance:false,authorizesPay:false,authorizesWrite:false,recommendationEligible:false});
const empty=code=>({ok:false,code,...flags});
const field=(v,keys)=>Object.fromEntries(keys.map(k=>[k,v[k]]));
const originalSafe=(x,contract,scope)=>x?.contract===contract&&x.complete===false&&x.physicalPosition===null&&x.displayAuthority===false&&x.authorizesMovement===false&&x.authorizesSeat===false&&x.authorizesAttendance===false&&x.authorizesPay===false&&x.worldVersion===scope.worldVersion&&nat(x.worldMs)&&x.worldMs<=scope.worldMs;
const rev=(n,s)=>nat(n)&&n>0&&n<=s.worldVersion;
function active(x,s,metro=false){
 if(x==null)return null;
 const id=metro?'service':'line',receipt=metro?'boardReceiptVersion':'receiptVersion';
 if(!activeStages.has(x.stage)||![id,'from','to'].every(k=>key(x[k]))||x.from===x.to||!rev(x[receipt],s)||!metro&&(x.kind!=='rail'||x.physicalPosition!==null||typeof x.transfer!=='boolean'||x.source!=='original-rail-ticket-and-board-receipt'))return null;
 const out=field(x,['stage',id,'from','to',receipt,...(metro?[]:['transfer'])]);
 const c=x.connection;
 if(!metro&&c?.stage==='observed-station-transfer'&&c.station===x.from&&c.toLine===x.line&&key(c.fromLine)&&c.fromLine!==c.toLine&&rev(c.arrivalReceiptVersion,s)&&c.boardReceiptVersion===x.receiptVersion&&c.arrivalReceiptVersion<c.boardReceiptVersion)out.connection=field(c,['stage','station','fromLine','toLine','arrivalReceiptVersion','boardReceiptVersion']);
 return out;
}
function arrival(x,s,metro=false){
 if(x==null)return null;const id=metro?'service':'line';
 return x.stage==='station-arrival-confirmed'&&key(x[id])&&key(x.station)&&nat(x.arrivalWorldMs)&&x.arrivalWorldMs<=s.worldMs&&rev(x.receiptVersion,s)&&x.historicalReceipt===true&&x.subsequentStationExitUnverified===true&&(metro||x.kind==='rail'&&x.source==='original-rail-history-and-arrive-receipt')?field(x,['stage',id,'station','arrivalWorldMs','receiptVersion','historicalReceipt','subsequentStationExitUnverified']):null;
}
function work(x,s){
 if(x==null)return null;
 return x.kind==='ordinary-work'&&['work-started','work-started-currently-offsite'].includes(x.stage)&&nat(x.firm)&&nat(x.role)&&key(x.worksite)&&nat(x.checkedInWorldMs)&&x.checkedInWorldMs<=s.worldMs&&rev(x.receiptVersion,s)&&x.currentPhysicalPresenceUnverified===true&&x.source==='original-work-start-with-server-paired-presence'?field(x,['stage','firm','role','worksite','checkedInWorldMs','receiptVersion','currentPhysicalPresenceUnverified']):null;
}
async function frame(request,env){
 const f=await readWorld63SceneAuthority(request,env);
 if(!f.ok)return null;
 const e=await readWorld63Epoch(env.XILE_DB);
 if(!e||e.request_id!==f.epoch.id||e.world_ms!==f.epoch.at)return null;
 const visual=await world63VisualReturnScope(env.XILE_DB,f.actor.uid,{generation:f.actor.generation},e);
 if(!sha(visual))return null;
 const epochId=f.epoch.id+':'+f.epoch.at,actorScope='role:'+await digest([f.actor.uid,f.actor.cid,f.actor.generation,epochId]);
 return {query:{uid:f.actor.uid,cid:f.actor.cid,generation:f.actor.generation,epochId:f.epoch.id,epochAt:f.epoch.at},visual,scope:{actorScope,epochId,worldVersion:f.expectedVersion,worldMs:f.clock.worldMs,clockRevision:f.clock.revision,...(nat(f.clock.motionMs)?{motionMs:f.clock.motionMs}:{})}};
}
// Bind to the host's original authenticated Request, never browser supplied
// UID/CID, visual-return hash, coordinates, epoch or persisted receipt input.
// New paid tickets continue to use the original sessionActor gate separately.
export function createOriginalFormalActualReader({request,env,commute,metro}={},authority){
 if(authority!==formalActualChoiceAuthority||request?.method!=='GET'||!env?.XILE_DB)throw Error('original authenticated GET context required');
 const source=(owner,factory,method)=>typeof owner?.[factory]==='function'&&typeof owner.authority==='symbol'?owner[factory]({readClock:()=>readClock(env)},owner.authority)?.[method]:null;
 const c=source(commute,'create','readPlayer'),m=source(metro,'create','read');
 return Object.freeze({
  async readScope(){try{return (await frame(request,env))?.scope??null}catch{return null}},
  async read({scope,signal}={}){
   try{
    if(signal?.aborted)return empty('read-cancelled');
    const first=await frame(request,env);if(!first||!same(first.scope,scope))return empty('original-formal-role-unverified');
    const read=async(fn,token)=>{try{return typeof fn==='function'?await fn(env.XILE_DB,first.query,token):null}catch{return null}};
    const [a,b]=await Promise.all([read(c,commute?.authority),read(m,metro?.authority)]);
    const last=await frame(request,env);
    if(signal?.aborted||!last||!same(first.scope,last.scope)||first.visual!==last.visual||first.query.cid!==last.query.cid||first.query.uid!==last.query.uid||first.query.generation!==last.query.generation)return empty('original-formal-role-changed');
    const as=originalSafe(a,'actual-commute-evidence-v1',scope)&&a.actualEvidenceOnly===true&&a.modelIntent===null,bs=originalSafe(b,'actual-metro2-evidence-v1',scope)&&b.source==='actual-original-metro2-receipts-v1';
    let rail=as?active(a.rail,scope):null,metroRide=bs?active(b.metro,scope,true):null;
    const contradictory=!!rail&&!!metroRide;
    if(contradictory){rail=null;metroRide=null}
    return {ok:true,scope:field(first.scope,scopeFields.filter(k=>Object.hasOwn(first.scope,k))),source:'original-own-role-actual-receipt-review-v1',commuteStatus:as?'checked-no-negative-inference':'unknown',metroStatus:bs?'checked-no-negative-inference':'unknown',activeRideConflict:contradictory,rail,railArrival:as?arrival(a.arrival,scope):null,workplace:as?work(a.workplace,scope):null,metro:metroRide,metroArrival:bs?arrival(b.metroArrival,scope,true):null,commuteSnapshotWorldMs:as?a.worldMs:null,metroSnapshotWorldMs:bs?b.worldMs:null,...flags};
   }catch{return empty('original-actual-receipt-source-unavailable')}
  }
 });
}
