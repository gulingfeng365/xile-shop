// Read-only authenticated adapter. Read both ends through the active owner.
// Never call finish(), which can initialize or migrate a journey even on a
// pose read. Neither a viewport, actor nor an ordinal is accepted as input.
import {populationIndexInfo} from '../../../society/world63-pop-generated-index.mjs';
import {ANON_STREET_CAPS as caps,anonymousCurrentStreetAuthority as authority,
 createCurrentAnonymousStreetReader,readAnonymousStreetOrdinalCandidates,
 filterMaterializedAnonymousStreet} from '../../../society/world63-current-anonymous-street-reader.mjs';
import {streetGeometry} from './geometry.mjs';

const cities=new Map(populationIndexInfo().districts.map(r=>[r.district,r.city]));
const modeOK=m=>m==='historical-v1'||m==='live-v1';
const canRead=env=>env.WORLD63_ANONYMOUS_STREET_PROJECTION==='owner-approved-read-v1'&&
 env.WORLD63_CURRENT_ACTIVITY_SCENE_READ==='owner-approved-read-v1'&&
 env.WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT==='wide-v1'&&!!env.XILE_CURRENT_LIFE_R2?.get&&
 !!env.WORLD63_NATIONAL_LIFE_INPUTS?.get;
const sameLife=(a,b)=>a.scope===b.scope&&['cid','generation','epochId','epochAt'].every(k=>a.subject[k]===b.subject[k]);
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=420;
const denied=reason=>({ok:false,reason,modelOnly:true,formalPresence:false,formalWrites:0,plans:[]});
function observe(actor,context,view){
 const p=actor?.record?.ground?.pose,r=actor?.record;
 if(actor?.verified!==true||actor.scope!==context.ownerScope||!p||p.scene!=='street'||
    actor.version<1||actor.mobility?.legacy?.active||actor.mobility?.rights?.vehicle||
    r.transit?.saved||r.air?.trip||r.link?.trip||r.scope!==actor.scope||
    !r.subject||!['cid','generation','epochId','epochAt'].every(k=>r.subject[k]===actor.subject[k])||
    r.pin?.manifestDigest!==view.pin.manifestDigest||p.pin?.manifestDigest!==view.pin.manifestDigest||
    !cities.has(p.district)||p.district!==view.districtAt(...p.point))return null;
 return {room:'street',district:p.district,city:cities.get(p.district),position:p.point.slice()};
}
export async function readStreetProjection({env,context,body,owner,view,original,recheck}){
 if(!modeOK(body?.mode)||Object.keys(body).length!==1||!canRead(env))return denied('not-enabled');
 const enabled=()=>canRead(env),observer=observe(owner,context,view);
 if(!observer)return denied('street-required');
 const {mode}=body,{district,position}=observer,pin=view.pin;
 const topologyRevision=parseInt(pin.manifestDigest.slice(0,13),16);
 const {epochId,epochAt}=owner.subject,scope={epochId,epochAt,district,topologyRevision,
   worldVersion:owner.worldVersion,worldMs:owner.clock.worldMs};
 const deadline=Date.now()+5500;
 const current=await view.district(district,pin);
 const geometry=streetGeometry(current,position,original);
 const reader=createCurrentAnonymousStreetReader({archive:env.XILE_CURRENT_LIFE_R2,input:env.WORLD63_NATIONAL_LIFE_INPUTS,enabled});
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
 const latest=await recheck(),last=observe(latest,context,view);
 if(!publicScene||!last||!sameLife(owner,latest)||last.district!==district||!near(last.position,position)||
    latest.worldVersion<scope.worldVersion||latest.version<owner.version||latest.clock.worldMs<scope.worldMs||
    latest.releaseDigest!==owner.releaseDigest||view.pin.manifestDigest!==pin.manifestDigest||!enabled())
  return denied('viewer-changed');
 const {worldMs,rate,paused}=latest.clock;
 const reply={...publicScene,ok:true,viewerScope:latest.scope,pin,worldMs,rate,paused,viewport:position};
 if(publicScene.available){
  reply.lagWorldMs=worldMs-publicScene.sealAsOfWorldMs;
  if(mode==='live-v1'&&reply.lagWorldMs>caps.liveLagMs)
   return {...reply,available:false,reason:'sealed-model-stale',plans:[]};
  reply.plans=publicScene.plans.filter(p=>mode==='historical-v1'||worldMs>=p.startWorldMs&&worldMs<p.endWorldMs);
  if(!reply.plans.length)reply.reason='no-verified-local-travel-path';
 }
 return reply;
}
