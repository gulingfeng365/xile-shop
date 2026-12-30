// Read-only authenticated adapter. Read both ends through the active owner.
// Never call finish(), which can initialize or migrate a journey even on a
// pose read. Neither a viewport, actor nor an ordinal is accepted as input.
import {populationIndexInfo} from '../../../society/world63-pop-generated-index.mjs';
import {ANON_STREET_CAPS as caps,anonymousCurrentStreetAuthority as authority,
 createCurrentAnonymousStreetReader,readAnonymousStreetOrdinalCandidates,
 filterMaterializedAnonymousStreet} from '../../../society/world63-current-anonymous-street-reader.mjs';
import {streetGeometry} from './geometry.mjs';
import {isRetailStore,serviceFloor} from '../../../../site/city2d-rebuild-services.js';
import {floorClear} from '../../../../site/city2d-rebuild-physics.js';

const cities=new Map(populationIndexInfo().districts.map(r=>[r.district,r.city]));
const modeOK=m=>m==='historical-v1'||m==='live-v1';
const canRead=env=>env.WORLD63_ANONYMOUS_STREET_PROJECTION==='owner-approved-read-v1'&&
 env.WORLD63_CURRENT_ACTIVITY_SCENE_READ==='owner-approved-read-v1'&&
 env.WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT==='wide-v1'&&!!env.XILE_CURRENT_LIFE_R2?.get&&
 !!env.WORLD63_NATIONAL_LIFE_INPUTS?.get;
const sameLife=(a,b)=>a.scope===b.scope&&['cid','generation','epochId','epochAt'].every(k=>a.subject[k]===b.subject[k]);
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=420;
const denied=reason=>({ok:false,reason,modelOnly:true,formalPresence:false,formalWrites:0,plans:[]});
async function observe(actor,context,view,mode){
 const p=actor?.record?.ground?.pose,r=actor?.record;
 if(actor?.verified!==true||actor.scope!==context.ownerScope||!p||!['street','indoor'].includes(p.scene)||
    actor.version<1||actor.mobility?.legacy?.active||actor.mobility?.rights?.vehicle||
    r.transit?.saved||r.air?.trip||r.link?.trip||r.scope!==actor.scope||
    !r.subject||!['cid','generation','epochId','epochAt'].every(k=>r.subject[k]===actor.subject[k])||
    r.pin?.manifestDigest!==view.pin.manifestDigest||p.pin?.manifestDigest!==view.pin.manifestDigest||
    !cities.has(p.district)||!Array.isArray(p.point)||p.point.length!==2||!p.point.every(Number.isFinite))return null;
 const city=cities.get(p.district);
 if(p.scene==='street')return p.district===view.districtAt(...p.point)?{room:'street',district:p.district,city,position:p.point.slice(),surface:'street'}:null;
 // An authenticated current ground-floor retail visit is the ONLY indoor
 // observation scope. Never accept an arbitrary door or expose room coords.
 if(mode!=='live-v1'||p.level!==1||typeof p.door!=='string')return null;
 const lot=await view.locate(p.door,view.pin);
 if(lot?.id!==p.door||lot.district!==p.district||!isRetailStore(lot.spec)||p.district!==view.districtAt(...lot.point)||
    !floorClear(lot.spec,serviceFloor(lot.spec,1),p.point))return null;
 // Use the measured public entrance for the anonymous street geometry
 // reader. This is a search anchor, NOT the authenticated actor's position.
 return {room:'street',district:p.district,city,position:lot.point.slice(),surface:'retail-floor',venue:lot.id};
 
}
export async function readStreetProjection({env,context,body,owner,view,original,recheck}){
 if(!modeOK(body?.mode)||Object.keys(body).length!==1||!canRead(env))return denied('not-enabled');
 const enabled=()=>canRead(env),observer=await observe(owner,context,view,body.mode);
 if(!observer)return denied('street-required');
 const {mode}=body,{district,position}=observer,pin=view.pin;
 const topologyRevision=parseInt(pin.manifestDigest.slice(0,13),16);
 const {epochId,epochAt}=owner.subject,scope={epochId,epochAt,district,topologyRevision,
   worldVersion:owner.worldVersion,worldMs:owner.clock.worldMs};
 const deadline=Date.now()+5500;
 const current=await view.district(district,pin);
 const geometry=streetGeometry(current,position,original,{nearOriginRecovery:mode==='live-v1'&&observer.surface==='street'});
 const reader=createCurrentAnonymousStreetReader({archive:env.XILE_CURRENT_LIFE_R2,input:env.WORLD63_NATIONAL_LIFE_INPUTS,enabled,includeRetailWindows:observer.surface==='retail-floor',enableVerifiedRouteSegments:true,includeVerifiedShopReturn:observer.surface==='street'&&mode==='live-v1',prefetchVerifiedShopReturn:observer.surface==='street'&&mode==='live-v1',prefetchVerifiedShopArrival:observer.surface==='retail-floor'&&mode==='live-v1'});
 let timer,scene;
 try{
  scene=await Promise.race([reader.read({scope,mode,observer,geometry,deadline},authority),
   new Promise(r=>{timer=setTimeout(()=>r(null),Math.max(0,deadline-Date.now()))})]);
 }finally{clearTimeout(timer)}
 if(!scene)return denied('projection-timeout');
 const ordinals=readAnonymousStreetOrdinalCandidates(scene,authority);
 if(!ordinals||ordinals.length>caps.plans)return denied('unverified');
 let omit=[];
 if(ordinals.length){
  const sql='SELECT ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal IN ('+
   ordinals.map(()=>'?').join(',')+')';
  const rows=await env.XILE_DB.prepare(sql).bind(epochId,epochAt,...ordinals).all();
  if(!Array.isArray(rows?.results)||rows.success===false)return denied('unverified');
  omit=rows.results.map(r=>r.ordinal);
 }
 const publicScene=filterMaterializedAnonymousStreet(scene,omit,authority);
 const latest=await recheck(),last=await observe(latest,context,view,mode);
 if(!publicScene||!last||!sameLife(owner,latest)||last.district!==district||last.surface!==observer.surface||last.venue!==observer.venue||!near(last.position,position)||
    latest.worldVersion<scope.worldVersion||latest.version<owner.version||latest.clock.worldMs<scope.worldMs||
    latest.releaseDigest!==owner.releaseDigest||view.pin.manifestDigest!==pin.manifestDigest||!enabled())
  return denied('viewer-changed');
 const {worldMs,rate,paused}=latest.clock;
 const reply={...publicScene,ok:true,viewerScope:latest.scope,pin,worldMs,rate,paused,viewport:position,
  surface:observer.surface,...(observer.venue?{venue:observer.venue}:{})};
 if(observer.surface==='retail-floor'){
  reply.retailStays=(publicScene.retailStays??[]).filter(p=>p.venue===observer.venue);
  reply.plans=publicScene.plans.filter(p=>p.intent==='shopping'&&p.destination?.venue===observer.venue&&p.retailWindow);
 }else delete reply.retailStays;
 if(publicScene.available){
  reply.lagWorldMs=worldMs-publicScene.sealAsOfWorldMs;
  if(mode==='live-v1'&&reply.lagWorldMs>caps.liveLagMs)
   return {...reply,available:false,reason:'sealed-model-stale',plans:[],retailStays:[]};
  if(observer.surface==='retail-floor'){
   const inside=p=>worldMs>=p.retailWindow.enteredWorldMs&&worldMs<p.retailWindow.leftWorldMs;
   reply.retailStays=reply.retailStays.filter(inside);
   const hasCurrent=reply.retailStays.length>0||reply.plans.some(inside);
   // An original pre-arrival packet is a cache only. Do not present a
   // pre-arrival model if all its currently verified floor companions
   // failed materialization or elapsed checks at the owner recheck.
   reply.plans=reply.plans.filter(p=>inside(p)||hasCurrent&&p.retailPrefetchProof==='sealed-shop-phase1-arrival-v1'&&
    p.direction==='outbound'&&p.intent==='shopping'&&worldMs<p.retailWindow.enteredWorldMs&&
    p.endWorldMs===p.retailWindow.enteredWorldMs&&p.endWorldMs-publicScene.sealAsOfWorldMs<=caps.liveLagMs);
   reply.reason=hasCurrent?'verified-model-retail-window':'no-verified-model-retail-window';
  }else{
   // Only the already validated adjacent shop return may be sent
   // ahead of its real start. The client samples no street position until
   // then; existing 5-minute freshness and owner/materialization checks
   // remain authoritative. This does not create an on-street actor.
   reply.plans=reply.plans.filter(p=>mode==='historical-v1'||worldMs<p.endWorldMs&&
    (worldMs>=p.startWorldMs||p.transitionProof==='sealed-shop-phase10-return-v1'&&
     p.startWorldMs-publicScene.sealAsOfWorldMs<=caps.liveLagMs));
   if(!reply.plans.length)reply.reason='no-verified-local-travel-path';
  }
 }
 return reply;
}
