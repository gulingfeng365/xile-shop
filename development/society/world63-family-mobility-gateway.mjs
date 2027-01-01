// Private candidate for the shared owner entry. Importing this module
// neither mounts a route nor enables a session, a purchase or a migration.
import {stepFormalPlayerMotion,formalMotionEncounterAuthority} from './world63-formal-motion-encounter.mjs';
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority} from './authority-read.mjs';
import {readFormalProcessedClockContract} from './world63-formal-world-catchup.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {travelOptions} from './world63-family-mobility.mjs';
import {createFamilyCheckout,familyCheckoutAuthority} from './world63-family-mobility-checkout.mjs';

export const familyVehiclePath='/api/world/world63/society/family-vehicles';
export const familyGatewayAuthority=Symbol('owner-mounted national family vehicle gateway');
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, X-Xile-Map-Mode',
 'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'};
const reply=(body,status=200)=>Response.json(body,{status,headers});
const blocked=(status=404)=>reply({error:status===409?'check-again':'unavailable'},status);
const same=(a,b)=>!!a&&Object.keys(b).every(k=>a[k]===b[k]);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const memberSQL=`SELECT ordinal,revision,state_hash stateHash,json_extract(current_json,'$.household') householdId
 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND source_kind='player' AND source_key=?
 AND cid=? AND generation=? AND json_extract(current_json,'$.lifeState')='active'
 AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?)`;

async function confirmation(request,key){
 if(!request.body||request.headers.get('content-type')!=='application/json')return null;
 const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>512))return null;
 const reader=request.body.getReader(),buf=new Uint8Array(512);
 let n=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   if(n+value.length>buf.length){await reader.cancel();return null}
   buf.set(value,n);n+=value.length;
  }
  // One opaque reference. Reject duplicate keys, prices, coordinates
  // and any attempt to choose the actor, city, buyer or household.
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n));
  const match=/^\s*\{\s*"(quoteRef|actionRef)"\s*:\s*"([a-f0-9]{64})"\s*\}\s*$/.exec(raw);
  return match?.[1]===key?{[key]:match[2]}:null;
 }catch{return null}finally{reader.releaseLock()}
}

async function identify(env,uid){
 const authority=await readAuthority(env,uid);
 if(!authority.ok||authority.clock.paused)return null;
 const clock=await readFormalProcessedClockContract(env,{readClock:async()=>authority.clock});
 if(clock?.ok!==true||clock.readyForActualActivities!==true)return null;
 const motion=await readFormalMotionContext(env,uid,authority,formalMotionContextAuthority);
 if(!motion?.clockRunning||!same(clock,{epochId:motion.epochId,epochAt:motion.epochAt,worldVersion:motion.worldVersion,
   processedWorldMs:motion.processedMs,authoritativeWorldMs:motion.worldMs}))return null;
 const {epochId,epochAt,worldVersion,processedWorldMs:worldMs}=clock;
 const {actorCid:cid,actorGeneration:generation,topologyHash}=motion;
 const member=await env.XILE_DB.prepare(memberSQL).bind(epochId,epochAt,uid,cid,generation,worldVersion,worldMs).first();
 if(!member||typeof member.householdId!=='string'||!member.householdId||member.householdId.length>128)return null;
 const pin=Object.freeze({epochId,epochAt,worldVersion,worldMs,householdId:member.householdId});
 const subject=Object.freeze({...pin,uid,cid,generation,ordinal:member.ordinal,revision:member.revision,
  stateHash:member.stateHash,topologyHash});
 return {pin,subject,clock,motion};
}

function project(record,pin,access){
 if(!same(record,pin)||record.verified!==true)return null;
 const garage=record.completeTitleRead===true?record.garage:null;
 const {registered=null,parked=null,mapVehicles=null}=garage??{};
 const total=garage?.cars?.length;
 if(garage&&(!Array.isArray(garage.cars)||!count(registered)||!count(parked)||registered>total||parked>total||
   mapVehicles!==null&&(!count(mapVehicles)||mapVehicles>total)))return null;
 const info={registered,rentals:garage?total-registered:null,parked,mapVehicles,
  modes:travelOptions(access.availableModes,!!total&&access.canDrive===true)};
 if(Object.hasOwn(access,'licenceRemainingMs')){
  const ms=access.licenceRemainingMs;
  info.licenceRemainingMs=count(ms)&&ms>0?ms:null;
  if(!info.licenceRemainingMs)info.modes=travelOptions(access.availableModes,false);
 }
 return info;
}

// Both services are restricted to the same host, session and committed
// world clock. Only server code supplies the verified internal callback.
export function createFamilySessionHandler(operation,serve,capability,{authorizeIdentity}={}){
 if(capability!==familyGatewayAuthority||!['purchase','use','finance','application','enrollment','driver-licence','member-consent'].includes(operation)||typeof serve!=='function'||authorizeIdentity!==undefined&&typeof authorizeIdentity!=='function')return null;
 const purchase=operation==='purchase',path=familyVehiclePath+(purchase?'':'/'+operation);
 return async function handle(request,env){
  const url=new URL(request.url),post=request.method==='POST';
  if(url.pathname!==path||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1')return blocked();
  if(!post&&request.method!=='GET')return blocked(405);
  if(url.search||request.headers.get('X-Xile-Map-Mode')!=='national-63')return blocked(400);
  if(url.protocol!=='https:'||['cross-site','same-site'].includes(request.headers.get('sec-fetch-site'))||
    (post||request.headers.has('origin'))&&request.headers.get('origin')!==url.origin)return blocked(403);
  try{
   const uid=await authorizeWorld63(request,env);
   if(typeof uid!=='string')return blocked(uid?.status===401?401:503);
   const input=post?await confirmation(request,purchase?'quoteRef':'actionRef'):null;
   if(post&&!input)return blocked(400);
   const identity=await identify(env,uid);
   if(!identity)return blocked(409);
   if(authorizeIdentity&&await authorizeIdentity(env,identity)!==true)return blocked(403);
   // A confirmed purchase or pickup is a stationary action. If prior
   // checks took time, the original motion service must approve one real
   // hold at the unchanged head. Never create an anchor, accept a client
   // position, revive a stale arrival or change the 2 s commit fence.
   if(post&&(operation==='finance'||operation==='use'))identity.readAtConfirmation=async()=>{
    const current=await identify(env,uid);
    return current&&same(current.subject,identity.subject)&&(!authorizeIdentity||await authorizeIdentity(env,current)===true)?current.motion:null;
   };
   if(identity.readAtConfirmation)identity.confirmInPlace=async foot=>{
    if(foot?.uid!==uid||foot.source!=='server-owned-motion-receipt')return null;
    const current=await identity.readAtConfirmation();
    if(!current)return null;
    const requestId=crypto.randomUUID();
    const result=await stepFormalPlayerMotion(env,uid,{requestId,expectedSeq:foot.receiptRevision,direction:'hold'},
     current,formalMotionEncounterAuthority);
    return result.ok&&result.head?.lastRequest===requestId?current:null;
   };
   const response=await serve(env,identity,input,request);
   if(post||!response.ok&&operation!=='finance')return response;
   const {pin,subject}=identity;
   // Confirm the same viewer still belongs to the household. Never send
   // an account, a home bay, a title, a balance or mobility proof in JSON.
   const current=await env.XILE_DB.prepare(memberSQL).bind(pin.epochId,pin.epochAt,uid,subject.cid,subject.generation,
    pin.worldVersion,pin.worldMs).first();
   if(!current||!same(subject,current))return blocked(409);
   if(authorizeIdentity&&await authorizeIdentity(env,identity)!==true)return blocked(403);
   return response;
  }catch{return blocked(post?409:503)}
 };
}

// readAccess is issued by the rollout/rights owner, readRegistry by #1011.
// Missing access closes the route. Missing financial approval leaves GET
// available but cannot enable a transaction.
export function createFamilyVehicleGateway({readAccess,readRegistry,readBasis}={},capability){
 if(capability!==familyGatewayAuthority||typeof readAccess!=='function'||typeof readRegistry!=='function')return null;
 const checkout=createFamilyCheckout({readBasis},familyCheckoutAuthority);
 return createFamilySessionHandler('purchase',async (env,{pin,subject,clock,motion},input)=>{
   const {uid}=subject;
   const access=await readAccess(env,subject,{pin,subject,clock,motion});
   if(!same(access,subject)||access.verified!==true||access.canRead!==true||!Array.isArray(access.availableModes)||
    typeof access.manifestId!=='string'||!access.manifestId)return blocked();
   const {manifestId,city,peers}=access;
   const record=await readRegistry(env,{...pin,manifestId},motion.map);
   const summary=project(record,pin,access);
   if(!summary)return blocked(409);
   const eligible=!!checkout&&access.canPurchase===true&&summary.registered!==null&&
    count(city)&&city<63&&Array.isArray(peers);
   const q={...pin,manifestId,uid,owner:{cid:subject.cid,generation:subject.generation},
    city,peers,world:motion.map,motion,processedClock:clock,clockRunning:true,processedMs:motion.processedMs,kind:'private'};
   if(input){
    if(!eligible)return blocked(403);
    const request='family-purchase-'+input.quoteRef;
    const result=await checkout.confirm(env.XILE_DB,{...q,request,consent:true},input);
    return reply({ok:true,replayed:result.replayed});
   }
   const decision=eligible?await checkout.quote(env.XILE_DB,q):null;
   return reply({summary,decision});
 },capability);
}
