// Client side of the v1 game binding. Geometry is immutable. Sequence and
// authorization are supplied by the position and transit owners. No writes to
// legacy localStorage/sessionStorage and no client-selected location or pin.
import {requirePin,expectRevision} from './city2d-map-contract.js?v=w63owner3-nation296';
import {across,deep,streetTop} from './city2d-grid.js?v=w63owner3-nation296';
import {createNationalMap,createReviewedNationalMap} from './city2d-map-reader.js?v=w63owner3-nation296';
import {createRebuildWorld,districtWindow} from './city2d-rebuild-world.js?v=w63owner3-nation296-street-window-owner-v1-mixed-walkway-v3-single-arm-bridge-eye-r1057';
import {createFloorVisit} from './city2d-rebuild-floor.js?v=w63owner3-nation296';
import {planFootway} from './city2d-rebuild-itinerary.js?v=w63owner3-nation296';
import {shoppingFrom} from './city2d-rebuild-guide.js?v=w63owner3-nation296';
import {createMetroSession} from './city2d-rebuild-metro-session.js?v=w63owner3-nation296-metro-entry-owner-v1-metro-passive-ground-v1-metro-idle-owner-v1-metro-active-ground-v1-metro-alight-intent-v1';
import {guideDestination,stationDoor} from './city2d-rebuild-native.js?v=w63owner3-nation296';
import {airAirport,airOperatorSite} from './city2d-rebuild-air-airport.js';

const same=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
// The original street owner permits at most three seconds of movement at
// 240 units/s in one request. Keep speculative walking below two seconds,
// with room for the next existing short physics stride. Do not change the
// owner's speed, collision or clock policy.
const reviewedStreetQueueLimit=456,reviewedIndoorQueueLimit=228,reviewedQueuePoints=480;
// Original owner batch limits do not bound actual local movement.
const localTailPoints=131072;
const ordinaryLimit=scene=>scene==='street'?reviewedStreetQueueLimit:reviewedIndoorQueueLimit;
const ordinarySpeed=scene=>scene==='street'?240:120;
function distanceAlong(origin,points){
 let total=0,at=origin;
 for(const p of points){total+=Math.hypot(p[0]-at[0],p[1]-at[1]);at=p;}
 return total;
}

// Never discard an already reached genuine vertex. A rare overlong
// tail can span several original bounded requests. A partial straight
// segment is subdivided on that same line; its real endpoint stays queued.
function ordinaryBatch(saved,steps){
 let distance=0,consume=0,at=saved.point,points=[];
 const limit=ordinaryLimit(saved.scene);
 for(const p of steps){
  if(points.length>=512)break;
  const d=Math.hypot(p[0]-at[0],p[1]-at[1]);
  if(distance+d>limit){
   if(!points.length&&d>limit){
    const f=limit/d;
    points.push([at[0]+(p[0]-at[0])*f,at[1]+(p[1]-at[1])*f]);distance=limit;
   }
   break;
  }
  points.push(p);distance+=d;consume++;at=p;
 }
 return {points,consume,distance,split:consume<steps.length};
}

function append(steps,a,b){
  if(!point(b)||same(a,b))return;
  const previous=steps.at(-2);
  if(previous&&same(steps.at(-1),a)){
    const x=a[0]-previous[0],y=a[1]-previous[1],u=b[0]-a[0],v=b[1]-a[1];
    if(x*v===y*u&&x*u+y*v>=0&&Math.hypot(x+u,y+v)<240)steps.pop();
  }
  steps.push([...b]);
}

// This is display metadata supplied only by the original authenticated
// owner. Nothing here can create a local movement, doorway or new route.
export function savedLocationNotice(reply,pose){
 const old=reply?.locationPending;
 if(old===undefined)return null;
 const pin=requirePin(old?.pin);
 if(pose?.scene!=='street'||!point(old.point)||!same(old.point,pose.point)||
    old.district!==pose.district||typeof old.district!=='string'||
    !(old.currentDistrict===null||typeof old.currentDistrict==='string')||
    old.currentDistrict===pose.district)throw Error('invalid historical location');
 const text='已保留旧图 '+pin.revision+' 的位置 ['+old.point.join(', ')+']；'+
   (old.currentDistrict===null?'当前地图待定位，暂不提交新移动。':'行政区已调整，原坐标不变。');
 return Object.freeze({text,unresolved:old.currentDistrict===null});
}

// Called only after checking the owner's scope, pin and pose. Never let a
// competing tab change rooms or overlay a journey during recovery.
export function movementRecovery(saved,request,current){
  const p=current?.pose;
  if(!saved||request?.action!=='move'||!current?.ok||!current.journey?.ok||current.journey.pose||
    current.parkArrivalPending===true||
    current.air?.held||current.air?.pose||current.link?.held||current.link?.pose||
    request.seq!==saved.seq||!Number.isSafeInteger(p?.seq)||p.seq<saved.seq||
    saved.scene!==p.scene||p.scene==='indoor'&&(p.door!==saved.door||p.level!==saved.level)||
    !point(p.point)||!request.points?.length)return 'reconnect';
  if(p.seq===request.seq+1&&same(p.point,request.points.at(-1)))return 'committed';
  if(p.seq===saved.seq&&same(saved.point,p.point))return 'restore';
  if(saved.scene==='street'&&request.acceptPrefix===true&&p.seq===saved.seq+1&&
     request.points.slice(0,-1).some(q=>same(q,p.point)))return 'restore';
  // A later real owner point may belong to another page. It is not a
  // receipt for this tab's single movement, even at the old origin.
  return 'reconnect';
}

// Only the original ordinary move owner can explicitly report a CAS that
// did not commit. A gateway 409, non-JSON, missing or mismatched proof has
// no such meaning. Keep the original uncertain-write path in that case.
export function moveNotCommittedReply(body,request,scope){
  try{
    if(body?.ok!==false||body.reason!=='move-not-committed'||request?.action!=='move'||
      !/^[a-f0-9]{64}$/.test(scope)||body.scope!==scope||!Number.isSafeInteger(request.seq)||
      body.seq!==request.seq)return false;
    expectRevision(body.pin,request.pin);
    return true
  }catch{return false}
}

// A tab may close or lose connectivity before the original owner replies.
// Keep a bounded same-life, same-pin outbox; it is never an authority.
// Storage is optional, contains no credential, and cannot prove a refusal.
// Only the original authenticated owner supplies the optional exact
// UID/CID/generation/epoch tag. It can link this tab's pending local views
// across map pins, but cannot authenticate a movement or grant a new scene.
export function ordinaryOutbox(scope,pin,life=null){
 const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 const stable=hex(life)?life:null;
 const bounded=p=>point(p)&&p[0]>=0&&p[1]>=0&&p[0]<across*840&&p[1]<streetTop(deep);
 const keyFor=digest=>'xl-ordinary-movement-v2:'+scope+':'+stable+':'+digest;
 const key=keyFor(pin.manifestDigest),indexKey=stable?'xl-ordinary-movement-life-v1:'+stable:null;
 const storage=()=>!stable||typeof window==='undefined'?null:globalThis.sessionStorage;
 let indexed=false;
 const match=(value,before,request,tail,expectedPin=pin)=>{
  try{
   // Never upgrade an old local record without the exact life tag.
   // Old unbound bytes remain untouched and cannot follow a new CID.
   if(!stable||!hex(scope)||value.scope!==scope||value.life!==stable||
      !before||!bounded(before.point)||!Number.isFinite(before.motionMs)||before.motionMs<0||!Number.isSafeInteger(before.seq)||before.seq<0||
      !['street','indoor'].includes(before.scene)||
      before.scene==='indoor'&&(typeof before.door!=='string'||!Number.isSafeInteger(before.level))||
      request?.action!=='move'||request.seq!==before.seq||
      !Array.isArray(request.points)||!request.points.length||request.points.length>512||
      !request.points.every(bounded)||!Array.isArray(tail)||tail.length>localTailPoints||!tail.every(bounded)||
      value.draft!==undefined&&value.draft!==true||
      Object.keys(request).some(k=>!['pin','action','seq','points','acceptPrefix'].includes(k))||
      Object.hasOwn(request,'acceptPrefix')&&(request.acceptPrefix!==true||before.scene!=='street'))return false;
   expectRevision(value.pin,expectedPin);expectRevision(before.pin,expectedPin);expectRevision(request.pin,expectedPin);return true;
  }catch{return false}
 };
 function index(){
  try{
   const q=JSON.parse(storage()?.getItem(indexKey)??'null');
   if(!indexKey||q?.life!==stable||q.scope!==scope||!Array.isArray(q.pins)||q.pins.length>8)return [];
   return q.pins.flatMap(p=>{try{return [requirePin(p)]}catch{return []}});
  }catch{return []}
 }
 function writeIndex(pins){
  if(!indexKey)return;
  if(!pins.length)storage()?.removeItem(indexKey);
  else storage()?.setItem(indexKey,JSON.stringify({life:stable,scope,pins:pins.slice(0,8)}));
 }
 return {
  write(before,request,tail,draft=false){
   try{
    const value={scope,pin,saved:before,request,tail,...stable?{life:stable}:{},...draft?{draft:true}:{}};
    const s=storage();
    if(!s||!match(value,before,request,tail))return false;
    // Single-key replacement commits the attempted marker before fetch.
    // An optional historical index failure cannot undo that replacement.
    s.setItem(key,JSON.stringify(value));
    try{if(indexKey&&!indexed){writeIndex([pin,...index().filter(p=>p.manifestDigest!==pin.manifestDigest)]);indexed=true}}catch{}
    return true;
   }catch{return false}
  },
  discardDraft(){
   try{
    const s=storage();if(!s)return false;
    const q=JSON.parse(s.getItem(key)??'null');
    if(q?.draft!==true)return true;
    if(q.life!==stable||q.scope!==scope)return false;
    s.removeItem(key);
    return s.getItem(key)===null;
   }catch{return false}
  },
  read(){
   try{
    const q=JSON.parse(storage()?.getItem(key)??'null');
    return q&&match(q,q.saved,q.request,q.tail)?q:null;
   }catch{return null}
  },
  // This lookup is informational only. It does not populate "steps",
  // change the local or official point, recreate a floor, or make a POST.
  historical(){
   if(!indexKey)return null;
   try{
    for(const old of index()){
     if(old.manifestDigest===pin.manifestDigest)continue;
     const q=JSON.parse(storage()?.getItem(keyFor(old.manifestDigest))??'null');
     if(q&&match(q,q.saved,q.request,q.tail,old))
      return Object.freeze({pin:requirePin(old),scene:q.saved.scene,point:[...(q.tail.at(-1)??q.request.points.at(-1))]});
    }
   }catch{}
   return null
  },
  clear(){
   try{
    const current=JSON.parse(storage()?.getItem(key)??'null');
    // Do not delete an older record of a different life, even at the same
    // public scope and map digest.
    if(!current||!stable||current.life===stable)storage()?.removeItem(key);
    if(indexKey){writeIndex(index().filter(p=>p.manifestDigest!==pin.manifestDigest));indexed=false;}
   }catch{}
  }
 };
}

// An ambiguous move can still finish after the first owner read. Only re-read
// an unchanged checkpoint or a transient *read* failure. Do not repeat the
// POST, take a transport action, or adopt coordinates from an unverified reply.
export async function readMovementReceipt(saved,request,read,verify,pause=()=>new Promise(r=>setTimeout(r,300))){
  for(let attempt=0;attempt<2;attempt++){
    let current;
    try{current=await read()}catch(e){
      if(attempt===0&&(e instanceof TypeError||e?.status===503||e?.status===502||e?.status===504)){
        await pause();continue;
      }
      throw e;
    }
    const p=verify(current),result=movementRecovery(saved,request,current);
    if(attempt===0&&result==='restore'&&p.seq===saved.seq&&same(p.point,saved.point)){
      await pause();continue;
    }
    return {current,p,result};
  }
}

// The metro exit is committed by the original combined transit/ground
// owner. Only an exact dual-CAS snapshot can release the old departure.
// A temporary read failure or one unchanged pre-commit snapshot permits
// a second GET; in no case do we repeat the acknowledgement POST.
export async function readMetroLandingReceipt(saved,seq,end,read,verify,pause=()=>new Promise(r=>setTimeout(r,300))){
  if(saved?.scene!=='street'||!Number.isSafeInteger(saved.seq)||!Number.isSafeInteger(seq)||
    end?.stage!=='outside'||!point(end.point))throw Error('unverified exit');
  for(let attempt=0;attempt<2;attempt++){
    let current;
    try{current=await read()}catch(e){
      if(attempt===0&&(e instanceof TypeError||[502,503,504].includes(e?.status))){await pause();continue}
      throw e;
    }
    const p=verify(current),j=current.journey;
    if(!current.ok||!j?.ok||p.scene!=='street'||!Number.isSafeInteger(j.seq)||
       current.parkArrivalPending===true||current.air?.held||current.air?.pose||current.link?.held||current.link?.pose)
      throw Error('unconfirmed landing');
    expectRevision(j.pin,saved.pin);
    if(j.settled===true&&j.pose===null&&j.saved===null&&j.seq===seq+1&&
       p.seq===saved.seq+1&&same(p.point,end.point))return current;
    const outside=j.pose;
    if(j.settled===false&&j.saved===null&&j.seq===seq&&p.seq===saved.seq&&same(p.point,saved.point)&&
       outside?.stage==='outside'&&same(outside.point,end.point)&&
       ['lineId','stationId','exitId','fromId','startMs','durationMs'].every(k=>outside[k]===end[k])){
      if(attempt===0){await pause();continue}
      throw new OrdinaryLandingPending('original metro exit still pending');
    }
    throw Error('unconfirmed landing');
  }
  throw Error('unconfirmed landing');
}

// An already captured native railway or Metro2 visit is authenticated
// by the original bridge. Its public model intentionally omits private
// native ticket IDs. Do not invent a receipt or infer uncaptured history.
function capturedLegacyLink(r){
  const p=r?.pose,l=r?.model?.leg,v=r?.model?.visit?.legacy;
  return !!(p?.legacy===true&&['train','metro'].includes(v?.kind)&&['ride','due','arrived'].includes(v.phase)&&
    (v.kind==='metro'?l?.mode==='metro':['rail','hsr'].includes(l?.mode))&&
    ['mode','service','from','to'].every(k=>typeof p[k]==='string'&&p[k]===l[k]))
}
function sameCapturedLegacyVisit(a,b){
  if(!capturedLegacyLink(a)||!capturedLegacyLink(b))return false;
  const x=a.model,y=b.model,phases=['ride','due','arrived'];
  return ['mode','service','from','to','siteId'].every(k=>x.leg[k]===y.leg[k])&&
    ['origin','destination'].every(k=>point(x.leg[k]?.street)&&same(x.leg[k].street,y.leg[k]?.street)&&
      x.leg[k].siteId===y.leg[k].siteId)&&
    ['kind','departMs','arriveMs'].every(k=>x.visit.legacy[k]===y.visit.legacy[k])&&
    phases.indexOf(y.visit.legacy.phase)>=phases.indexOf(x.visit.legacy.phase)&&
    (x.visit.exitMs==null||x.visit.exitMs===y.visit.exitMs)
}
function capturedLegacyExit(r){
  const p=r?.pose,l=r?.model?.leg,v=r?.model?.visit;
  return capturedLegacyLink(r)&&p.stage==='outside'&&p.done===true&&v.legacy.phase==='arrived'&&
    Number.isSafeInteger(v.exitMs)&&v.exitMs>=0&&Number.isSafeInteger(p.stageEndsMs)&&
    p.stageEndsMs>=v.exitMs&&point(p.point)&&same(p.point,l.destination?.street)
}
function sameCapturedLegacyExit(a,b){
  if(!capturedLegacyExit(a)||!capturedLegacyExit(b))return false;
  const x=a.model,y=b.model;
  return ['mode','service','from','to','siteId'].every(k=>x.leg[k]===y.leg[k])&&
    ['kind','phase','departMs','arriveMs'].every(k=>x.visit.legacy[k]===y.visit.legacy[k])&&
    x.visit.exitMs===y.visit.exitMs&&a.pose.stageEndsMs===b.pose.stageEndsMs&&same(a.pose.point,b.pose.point)
}
// A still-current outside owner read is not success. Keep a private
// retryable read-only condition only for the exact ordinary paid/free trip.
class OrdinaryLandingPending extends Error{}
function exactOldLandingFoot(saved,p){
  return p.scene==='street'&&p.seq===saved.seq&&p.district===saved.district&&
    Number.isSafeInteger(saved.motionMs)&&p.motionMs===saved.motionMs&&same(p.point,saved.point);
}
function ordinaryPendingLink(saved,p,last,current){
  const visit=last.model?.visit,receipt=last.receipt,mode=last.model?.leg?.mode;
  return exactOldLandingFoot(saved,p)&&!last.pose.cancelled&&['bus','tram','ferry'].includes(mode)&&
    sameOrdinaryVisit(last,current)&&!!receipt?.id&&sameOrdinaryReceipt(receipt,current.receipt)&&
    receipt.mode===mode&&receipt.runId===visit.runId&&Number.isSafeInteger(receipt.amount)&&receipt.amount>=0&&
    Number.isSafeInteger(visit.boardedMs)&&Number.isSafeInteger(visit.exitMs);
}
function landingNotCommittedReply(body,request,scope,pin){
  try{
    if(body?.ok!==false||body.reason!=='landing-not-committed'||request?.id!=='ack'||
      !/^[a-f0-9]{64}$/.test(scope)||body.scope!==scope||!Number.isSafeInteger(request.seq)||
      body.seq!==request.seq)return false;
    expectRevision(body.pin,pin);return true;
  }catch{return false}
}

// A link acknowledgement settles the original ground and link CAS together.
// A GET after a lost response omits the transient settled flag. Reconstruct
// only that confirmed fact, never a receipt, a new journey or a guessed foot.
export async function readLinkLandingReceipt(saved,last,read,verify,pause=()=>new Promise(r=>setTimeout(r,300))){
  const end=last?.pose,visit=last?.model?.visit,leg=last?.model?.leg,legacy=capturedLegacyExit(last);
  if(saved?.scene!=='street'||!Number.isSafeInteger(saved.seq)||!Number.isSafeInteger(last?.seq)||
     end?.stage!=='outside'||!point(end.point)||!visit||!leg||
     (!legacy&&(visit.legacy||!same(saved.point,visit.start)||
       (end.cancelled?!same(end.point,visit.start):!last.receipt?.id||!same(end.point,leg.destination?.street)))))
    throw Error('unverified link exit');
  expectRevision(last.pin,saved.pin);
  for(let attempt=0;attempt<2;attempt++){
    let snapshot;
    try{snapshot=await read()}catch(e){
      if(attempt===0&&(e instanceof TypeError||[502,503,504].includes(e?.status))){await pause();continue}
      throw e;
    }
    const p=verify(snapshot),link=snapshot.link;
    if(!snapshot.ok||p.scene!=='street'||!snapshot.journey?.ok||snapshot.journey.pose||
       snapshot.parkArrivalPending===true||snapshot.air?.held||snapshot.air?.pose||
       !link?.ok||!Number.isSafeInteger(link.seq))throw Error('unconfirmed link arrival');
    expectRevision(link.pin,saved.pin);
    if(link.pose===null&&!link.held&&link.seq===last.seq+1&&p.seq===saved.seq+1&&same(p.point,end.point))
      return snapshot;
    const outside=link.pose,prior=link.model?.visit;
    if(link.seq===last.seq&&p.seq===saved.seq&&same(p.point,saved.point)&&
       (legacy?sameCapturedLegacyExit(last,link):
       outside?.stage==='outside'&&same(outside.point,end.point)&&outside.cancelled===end.cancelled&&
       link.receipt?.id===last.receipt?.id&&same(prior?.start,visit.start)&&
       ['mode','siteId','service','from','to'].every(k=>outside[k]===end[k])&&
       ['enteredMs','runId','boardedMs','alightedMs','exitMs','cancelMs'].every(k=>prior?.[k]===visit[k]))){
      if(attempt===0){await pause();continue}
      if(!legacy&&ordinaryPendingLink(saved,p,last,link))throw new OrdinaryLandingPending('original link landing still pending');
    }
    throw Error('unconfirmed link arrival');
  }
  throw Error('unconfirmed link arrival');
}

// The stable current visit and its original receipt are separate from
// time-projected doors, pose, or transient actions. No local ticket is made.
const ordinaryLinkVisit=r=>!!(r?.pose&&['bus','tram','ferry','rail','hsr'].includes(r.model?.leg?.mode)&&r.model?.visit&&!r.model.visit.legacy);
function sameOrdinaryVisit(a,b){
  if(!ordinaryLinkVisit(a)||!ordinaryLinkVisit(b))return false;
  const x=a.model,y=b.model;
  return point(x.visit.start)&&point(y.visit.start)&&Number.isSafeInteger(x.visit.enteredMs)&&
    x.visit.enteredMs>=0&&same(x.visit.start,y.visit.start)&&x.visit.enteredMs===y.visit.enteredMs&&
    ['mode','siteId','service','from','to'].every(k=>x.leg[k]===y.leg[k])
}
function sameOrdinaryReceipt(a,b){
  if(!a||!b)return !a&&!b;
  return typeof a.id==='string'&&!!a.id&&
    ['id','amount','mode','service','from','to','runId'].every(k=>a[k]===b[k])
}
// Civilian terminal visitors and boarded passengers only. A job, training
// or helicopter action is never inferred from this ordinary street landing.
function civilianAirExit(last){
  const p=last?.pose,q=last?.itinerary;
  return p?.kind==='air'&&p.stage==='outside'&&q?.kind==='air'&&!q.role&&
    (q.stage==='exit'&&q.from===p.siteId||
      q.stage==='aboard'&&Number.isSafeInteger(q.seat)&&q.seat>0&&q.runId===last.run?.runId&&
      q.from===last.run?.from&&p.siteId===last.run?.to&&p.runId===q.runId);
}
export async function readAirPassengerLanding(saved,last,read,verify,pause=()=>new Promise(r=>setTimeout(r,300))){
  if(!civilianAirExit(last)||saved?.scene!=='street'||!Number.isSafeInteger(saved.seq)||
     !Number.isSafeInteger(last.seq)||!point(last.pose.point))throw Error('unverified air exit');
  const from=airAirport(last.itinerary.from),to=airAirport(last.pose.siteId),end=last.pose;
  if(!from||!to||airOperatorSite(null,saved)!==from||
     !same(end.point,to.point))throw Error('unverified airport door');
  expectRevision(last.pin,saved.pin);
  for(let attempt=0;attempt<2;attempt++){
    let snapshot;
    try{snapshot=await read()}catch(e){
      if(attempt===0&&(e instanceof TypeError||[502,503,504].includes(e?.status))){await pause();continue}
      throw e;
    }
    const p=verify(snapshot),air=snapshot.air;
    if(!snapshot.ok||p.scene!=='street'||!snapshot.journey?.ok||snapshot.journey.pose||
       snapshot.parkArrivalPending===true||snapshot.link?.pose||snapshot.link?.held||
       !air?.ok||!Number.isSafeInteger(air.seq))throw Error('unconfirmed airport arrival');
    expectRevision(air.pin,saved.pin);
    if(air.pose===null&&!air.held&&air.seq===last.seq+1&&p.seq===saved.seq+1&&same(p.point,end.point))
      return snapshot;
    if(air.seq===last.seq&&p.seq===saved.seq&&same(p.point,saved.point)&&
       civilianAirExit(air)&&same(air.pose.point,end.point)&&
       ['siteId','from','to','runId'].every(k=>air.pose[k]===end[k])&&
       ['stage','from','role','runId','at','seat','transferAt','revision'].every(k=>air.itinerary[k]===last.itinerary[k])){
      if(attempt===0){await pause();continue}
      if(exactOldLandingFoot(saved,p)&&last.itinerary.stage==='aboard'&&last.itinerary.role===null&&
        air.itinerary.role===null&&['runId','from','to','revision'].every(k=>air.run?.[k]===last.run?.[k]))
        throw new OrdinaryLandingPending('original air landing still pending');
    }
    throw Error('unconfirmed airport arrival');
  }
  throw Error('unconfirmed airport arrival');
}

// Building scene recovery is deliberately separate from a movement or
// travel receipt. The original owner alone enters, exits or changes floor.
// After an ambiguous response, compare its exact physical landing and
// single ground sequence, never replay an entry request to get a room.
export async function readBuildingSceneReceipt(saved,request,building,visible,read,verify,pause=()=>new Promise(r=>setTimeout(r,300))){
  if(!building||request.seq!==saved?.seq||!Number.isSafeInteger(saved.seq)||
     !['enter','exit','level'].includes(request.action)||request.points?.length!==0)
    throw Error('unverified building change');
  const unchanged=p=>p.seq===saved.seq&&same(p.point,saved.point)&&p.scene===saved.scene&&
    (p.scene==='street'||p.door===saved.door&&p.level===saved.level);
  let departure=null;
  if(request.action!=='enter'){
    if(saved.scene!=='indoor'||saved.door!==building.id)throw Error('unverified building departure');
    departure=createFloorVisit({lot:building,level:saved.level,point:saved.point,visibleUnits:visible});
    if(!departure)throw Error('unverified building departure');
    if(request.action==='exit'&&departure.near()?.kind!=='exit'||
       request.action==='level'&&!departure.change(request.level))
      throw Error('unverified building destination');
  }else if(saved.scene!=='street'||request.door!==building.id||!point(saved.point)||!point(building.point)||
     Math.hypot(saved.point[0]-building.point[0],saved.point[1]-building.point[1])>1.5*saved.pin.unitsPerMetre)
    throw Error('unverified building entrance');
  function exact(p,snapshot){
    if(p.seq!==saved.seq+1||p.district!==building.district)return false;
    if(request.action==='exit')return p.scene==='street'&&same(p.point,building.point);
    const expected=request.action==='enter'?createFloorVisit({lot:building,visibleUnits:snapshot.units??[]}):departure;
    const q=expected?.pose();
    return !!q&&p.scene==='indoor'&&p.door===building.id&&p.level===q.level&&same(p.point,[q.x,q.y]);
  }
  for(let attempt=0;attempt<2;attempt++){
    let snapshot;
    try{snapshot=await read()}catch(e){
      if(attempt===0&&(e instanceof TypeError||[502,503,504].includes(e?.status))){await pause();continue}
      throw e;
    }
    const p=verify(snapshot);
    if(!snapshot.ok||!snapshot.journey?.ok||snapshot.journey.pose||
       snapshot.parkArrivalPending===true||snapshot.air?.held||snapshot.air?.pose||
       snapshot.link?.held||snapshot.link?.pose)throw Error('unconfirmed building change');
    if(exact(p,snapshot))return snapshot;
    if(unchanged(p)){
      if(attempt===0){await pause();continue}
      // A delayed original scene write may still follow both genuine
      // old checkpoints. Never infer failure, enter another room or
      // repeat the operation; keep an explicit read-only candidate.
      throw Object.assign(Error('building owner receipt pending'),{code:'building-owner-pending'})
    }
    throw Error('unconfirmed building change');
  }
  throw Error('unconfirmed building change');
}

// The original entry writes only the metro sequence while retaining the
// same verified street foot. A lost response may have committed, but a
// read cannot claim a different station, line, doorway or another trip.
export async function readMetroEntryReceipt(before,seq,request,read,verify,pause=()=>new Promise(r=>setTimeout(r,300))){
  if(before?.scene!=='street'||!Number.isSafeInteger(before.seq)||!Number.isSafeInteger(seq))
    throw Error('unverified metro entry');
  for(let attempt=0;attempt<2;attempt++){
    let snapshot;
    try{snapshot=await read()}catch(e){
      if(attempt===0&&(e instanceof TypeError||[502,503,504].includes(e?.status))){await pause();continue}
      throw e
    }
    const p=verify(snapshot),j=snapshot.journey;
    if(!snapshot.ok||!j?.ok||p.scene!=='street'||p.seq!==before.seq||!same(p.point,before.point)||
       snapshot.parkArrivalPending===true||snapshot.air?.held||snapshot.air?.pose||
       snapshot.link?.held||snapshot.link?.pose)throw Error('unconfirmed metro entrance');
    expectRevision(j.pin,before.pin);
    if(j.seq===seq&&!j.pose&&j.saved===null&&attempt===0){await pause();continue}
    const saved=j.saved,pose=j.pose,proof=saved?.proof;
    if(j.seq!==seq+1||j.settled||!pose||!proof||pose.lineId!==request.lineId||
       saved.lineId!==request.lineId||pose.stationId!==request.stationId||
       saved.stationId!==request.stationId||proof.lineId!==request.lineId)
      throw Error('unconfirmed metro entrance');
    const gate=request.exitId??request.stationId;
    const exact=proof.kind==='enter'&&proof.stationId===request.stationId&&proof.exitId===gate&&
      ['enter','platform'].includes(pose.stage)&&pose.stage===saved.stage||
      proof.kind==='passage'&&proof.from===request.stationId&&gate===request.stationId&&
      pose.stage==='passage'&&saved.stage==='passage';
    if(!exact)throw Error('unconfirmed metro entrance');
    return snapshot
  }
  throw Error('unconfirmed metro entrance');
}

// Initial map/owner reads share one wall-time budget, including body decode,
// not a new attempt per request. A GET may have reached its original owner;
// expiration never retries it or assumes the server did not commit.
export const rebuildStartupReadLimitMs=45000;
function createRebuildStartupReadBudget(){
  const controller=new AbortController();
  let active=true,reason=null,rejectGate;
  const gate=new Promise((_,reject)=>{rejectGate=reject});
  gate.catch(()=>{}); // a failure before another reader joins is still handled
  function close(error){
    if(!active)return;
    active=false;reason=error??Error('map startup complete');clearTimeout(timer);
    controller.abort();rejectGate(reason);
  }
  const expiresAt=performance.now()+rebuildStartupReadLimitMs;
  const expire=()=>close(Object.assign(Error('map startup read timed out'),{code:'map-startup-timeout'}));
  const timer=setTimeout(expire,rebuildStartupReadLimitMs);
  return {run(work){
    if(!active)return Promise.reject(reason);
    return Promise.race([Promise.resolve().then(()=>{
      // A background tab can receive an online event before its overdue timer.
      if(active&&performance.now()>=expiresAt)expire();
      if(!active)throw reason;
      return work(controller.signal);
    }).then(value=>{
      // A late response may settle before an overdue background timer.
      if(active&&performance.now()>=expiresAt)expire();
      if(!active)throw reason;
      return value;
    }),gate]);
  },close};
}

// Keep the original backoff. While reported offline, reserve the last GET
// for reconnection. A single probe covers an unreliable browser offline hint.
// The initial scene's shared deadline also cancels this wait.
function waitForStartupNetwork(signal,pause,probe){
  return new Promise((resolve,reject)=>{
    let timer;
    const cleanup=()=>{
      clearTimeout(timer);
      globalThis.removeEventListener?.('online',online);
      signal.removeEventListener('abort',abort);
    };
    const abort=()=>{cleanup();reject(signal.reason)};
    const resume=()=>{cleanup();resolve()};
    const online=()=>{if(globalThis.navigator?.onLine!==false)resume()};
    if(signal.aborted)return abort();
    signal.addEventListener('abort',abort,{once:true});
    timer=setTimeout(()=>{
      if(globalThis.navigator?.onLine!==false)return resume();
      globalThis.addEventListener?.('online',online);
      if(probe)timer=setTimeout(resume,8000);
    },pause);
  });
}

// Only immutable signed-map runtime downloads receive this independent
// limit. The initial scene still shares one 45s startup budget. Position
// and journey requests retain their original, independent owner handling.
const runtimeMapReadLimitMs=30000;
async function runtimeMapRead(work){
  const controller=new AbortController();
  let timer;
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>{
      reject(Object.assign(Error('runtime map transport timed out'),{mapTransport:true}));
      controller.abort()
    },runtimeMapReadLimitMs);
  });
  try{return await Promise.race([Promise.resolve().then(()=>work(controller.signal)),deadline])}
  finally{clearTimeout(timer)}
}

const metroAlightProofKeys=['lineId','vehicleId','runId','from','to','departMs','arriveMs','direction',
  'boardedMs','revision','manifestDigest','ticketId','seatId'];
const sameMetroAlightProof=(a,b)=>!!a&&!!b&&metroAlightProofKeys.every(k=>a[k]!==undefined&&a[k]===b[k]);
const metroAlightTransient=e=>e instanceof TypeError||[408,429,502,503,504].includes(e?.status);
function metroAlightReceiptState(before,seq,ride,snapshot,verify){
  if(before?.scene!=='street'||!Number.isSafeInteger(seq)||ride?.stage!=='ride'||
     ride.proof?.status!=='riding'||!sameMetroAlightProof(ride.proof,ride.trip))
    throw Error('unverified original alight');
  const j=snapshot?.journey;
  if(!snapshot?.ok||!j?.ok)throw Error('unconfirmed metro alight owner');
  const p=verify(snapshot);
  expectRevision(j.pin,before.pin);
  if(!snapshot.ok||!j?.ok||j.settled||p.scene!=='street'||p.seq!==before.seq||
     !same(p.point,before.point)||snapshot.parkArrivalPending===true||
     snapshot.air?.held||snapshot.air?.pose||snapshot.link?.held||snapshot.link?.pose)
    throw Error('unconfirmed metro alight ground');
  const q=j.pose,proof=q?.proof;
  if(j.seq===seq+1&&q?.stage==='platform'&&q.lineId===ride.lineId&&q.stationId===ride.trip.to&&
     j.saved?.stage==='platform'&&proof?.status==='alighted'&&sameMetroAlightProof(proof,ride.proof)&&
     Number.isSafeInteger(proof.arrivedMs)&&proof.arrivedMs>=ride.trip.arriveMs)
    return 'arrived';
  if(j.seq===seq&&q?.stage==='ride'&&q.lineId===ride.lineId&&proof?.status==='riding'&&
     sameMetroAlightProof(proof,ride.proof)&&sameMetroAlightProof(q.trip,ride.trip))
    return 'waiting';
  throw Error('metro alight owner changed');
}
async function readMetroAlightReceipt(before,seq,ride,read,verify,pause=()=>new Promise(r=>setTimeout(r,300))){
  for(let attempt=0;attempt<2;attempt++){
    let snapshot;
    try{snapshot=await read()}catch(e){
      if(attempt===0&&metroAlightTransient(e)){await pause();continue}
      throw e
    }
    const state=metroAlightReceiptState(before,seq,ride,snapshot,verify);
    if(state==='waiting'&&attempt===0){await pause();continue}
    return {state,snapshot}
  }
  throw Error('unconfirmed metro alight receipt')
}

export async function openRebuildSession(binding) {
  const {mode}=binding,pin=Object.freeze({...requirePin(binding.pin)});
  // The owner binds a reviewed digest to this response after verifying the
  // exact sealed candidate. Never rewrite the manifest to indicate approval.
  const managed=mode==='managed-memory'&&location.hostname==='127.0.0.1';
  const reviewed=mode==='approved'&&binding.reviewedManifestDigest===pin.manifestDigest;
  if(!managed&&!reviewed)
    throw Error('untrusted national map binding');
  const base='/world63-map/'+encodeURIComponent(pin.revision)+'/';
  const boot=createRebuildStartupReadBudget();
  let starting=true,startupFailure=null;
  const endStartup=(error=null)=>{if(!starting)return;starting=false;startupFailure=error;boot.close(error)};
  const startupRead=work=>startupFailure?Promise.reject(startupFailure):starting?boot.run(work):work();
  // Only initial GETs. Each delay and download shares the original deadline.
  // A malformed response, digest failure or changed role is never retried.
  // navigator.onLine can remain true while a particular download is
  // unreachable. Give immutable map reads more of the same startup budget.
  // The position owner retains its original two retries and is not replayed
  // when a map download fails.
  const initialMapDelays=[350,1050,2000,3500,6000,8000,10000];
  const loadingMessage='正在核对角色位置和行程。';
  const retryMessage='地图下载中断，正在自动重试。';
  let waitingForMap=0;
  const temporaryMapFailure=e=>e?.mapTransport===true||[408,502,503,504].includes(e?.status);
  async function retryStartupGet(get,delays=[350,1050]){
    const mapRead=delays===initialMapDelays;
    for(const [i,pause] of delays.entries()){
      try{return await get()}
      catch(error){
        // A body stream may break after HTTP 200. fetch, arrayBuffer and
        // json reject with TypeError, malformed JSON with SyntaxError.
        const transient=mapRead?temporaryMapFailure(error):
          error instanceof TypeError||error?.mapTransport===true||[502,503,504].includes(error?.status);
        if(!reviewed||!starting||!transient)throw error;
        const note=mapRead&&globalThis.document?.getElementById?.('world63LoadingText');
        if(mapRead){
          waitingForMap++;
          if(note?.textContent===loadingMessage)note.textContent=retryMessage;
        }
        try{await startupRead(signal=>waitForStartupNetwork(signal,pause,i===0))}
        finally{
          if(mapRead&&--waitingForMap===0&&note?.textContent===retryMessage)note.textContent=loadingMessage;
        }
      }
    }
    return get();
  }
  async function read(path){
    const download=async signal=>{
      const options={mode:'same-origin',credentials:'same-origin',redirect:'error'};
      if(signal)options.signal=signal;
      let res;
      try{res=await fetch(base+path,options)}
      catch(e){if(e instanceof TypeError)throw Object.assign(Error('map transport unavailable'),{mapTransport:true});throw e}
      if(!res.ok)throw Object.assign(Error('missing map file'),{status:res.status});
      // A connection can break after successful headers. Only transport
      // errors here are transient. The map reader still verifies every byte.
      try{return await res.arrayBuffer()}
      catch(e){if(e instanceof TypeError)throw Object.assign(Error('map body interrupted'),{mapTransport:true});throw e}
    };
    if(!starting)return startupFailure?Promise.reject(startupFailure):runtimeMapRead(download);
    return retryStartupGet(()=>startupRead(download),initialMapDelays);
  }
  async function exchange(path,request=null,keepalive=false,signal){
    const headers={'If-Match':'"'+pin.manifestDigest+'"'};
    if(path==='air'||path==='link'||path==='crowd')headers['X-Map-Actor']=scope;
    const options={headers,mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',keepalive};
    if(request){
      options.method='POST';headers['Content-Type']='application/json';options.body=JSON.stringify(request);
      // pagehide cannot upgrade an in-flight fetch. Let the original small
      // walking checkpoint finish across reload, without starting another
      // write or changing foreground receipt handling. Leave room for other
      // requests in the browser's shared 64 KiB keepalive body budget.
      if(reviewed&&path==='pose'&&request.action==='move'&&!signal&&!keepalive&&
         new TextEncoder().encode(options.body).byteLength<=32*1024)options.keepalive=true;
      if(path==='pose'&&['move','handoff'].includes(request.action)&&/^[a-f0-9]{64}$/.test(initial?.ordinaryLocalLife??''))
        headers['X-Map-Local-Life']=initial.ordinaryLocalLife;
    }
    const readResponse=async bootSignal=>{
      if(signal||bootSignal)options.signal=signal??bootSignal;
      const res=await fetch(base+'scene/'+path,options);
      if(!res.ok){
        const error=Object.assign(Error('scene unavailable'),{status:res.status});
        if(path==='pose'&&request?.action==='move'&&res.status===409&&
          res.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()==='application/json'){
          try{error.moveNotCommitted=moveNotCommittedReply(await res.json(),request,scope)}catch{}
        }
        if(['link','air'].includes(path)&&request?.id==='ack'&&res.status===409&&
          res.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()==='application/json'){
          try{error.landingNotCommitted=landingNotCommittedReply(await res.json(),request,scope,pin)}catch{}
        }
        throw error
      }
      return res.json();
    };
    // Stop awaiting a stalled scene acknowledgement without cancelling or
    // replaying it. Only the original receipt readers can resolve the result.
    // A walking checkpoint can also stall after headers. Keep the original
    // fetch alive across pagehide. Timing out the wait never proves refusal.
    const walking=path==='pose'&&request?.action==='move';
    if(reviewed&&!signal&&request&&(walking||!keepalive&&(
      path==='pose'&&['enter','exit','level'].includes(request.action)||
      ['metro','link','air'].includes(path)&&request.id==='ack'))){
      const response=readResponse();
      let timer;
      try{return await Promise.race([response,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Object.assign(Error('scene acknowledgement pending'),
          {status:504,walkReceipt:walking?response:null})),12000);
      })])}finally{clearTimeout(timer)}
    }
    // Only the initial owner's GETs share the startup deadline. A runtime
    // request, explicit abort signal, or any POST keeps its original owner.
    return request||signal?readResponse():startupRead(readResponse);
  }
  // A single civilian alight may have committed even when its transport
  // response stalls. Bound just that request and its read-only verification.
  // A timeout is unknown, not permission to send another action.
  async function metroAlightExchange(path,request=null){
    const controller=new AbortController();
    let timer;
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>{
        reject(Object.assign(Error('metro alight transport timed out'),{status:504}));
        controller.abort()
      },8000);
    });
    try{return await Promise.race([exchange(path,request,false,controller.signal),deadline])}
    finally{clearTimeout(timer)}
  }
  function readInitialPose(){
    return retryStartupGet(()=>exchange('pose'));
  }
  // Restore the ground foot and any journey from the same committed
  // snapshot. Two independent first reads could race to initialize a save.
  let map,initial,trip,scope,world;
  try{
    [map,initial]=await Promise.all([
      (reviewed?createReviewedNationalMap({limit:12}):null)??createNationalMap({pin,read,acceptCandidate:managed||reviewed,limit:12}),readInitialPose()
    ]);
    trip=initial.journey;
    if(!initial.ok||!trip?.ok||trip.pose&&initial.pose?.scene!=='street'||
      !/^[a-f0-9]{64}$/.test(initial.scope))throw Error('actor unavailable');
    scope=initial.scope;world=createRebuildWorld(map);
  }catch(error){endStartup(error);throw error}
  const transfers={air:initial.air,link:initial.link};
  const inTransit=r=>!!(r?.pose||r?.held);
  const riding=()=>inTransit(transfers.air)?'air':inTransit(transfers.link)?'link':null;
  let saved,street,position,lot=null,floor=null,metro=null,lines=null,locationNotice=null;
  let guide=initial.guide??null;
  let sending=null,locked=false,landing=false,fault=null,movementFault=null,linkLandingFault=null,metroLandingFault=null,metroAlightFault=null,metroRideNotice=null,airLandingFault=null,buildingFault=null,steps=[],lastSave=0,onChange=()=>{};
  let queuedMotionDistance=0,inFlightMotionDistance=0,inFlightMotionPoints=0,linkWriteUnknown=false,confirmedLocalPark=null;
  // A local native arrival is never an ordinary walking path or a receipt.
  // Keep a same-life/pin private observation separately across refresh.
  const nativeArrivalKey=/^[a-f0-9]{64}$/.test(initial.ordinaryLocalLife??'')?
    'xile-world63-native-arrival-v1:'+scope+':'+initial.ordinaryLocalLife+':'+pin.manifestDigest:null;
  let nativePending=null,nativeStored=false,nativeJournal=null,nativeSealed=0;
  let refusedHandoff=null,retriedHandoff=null;
  const nativeChunkSize=256;
  const nativeChunkKey=(journal,index)=>nativeArrivalKey+':'+journal+':'+index;
  function clearNativeChunks(){
    if(!nativeJournal)return;
    for(let i=0;i<nativeSealed/nativeChunkSize;i++)try{localStorage.removeItem(nativeChunkKey(nativeJournal,i))}catch{}
    nativeJournal=null;nativeSealed=0;
  }
  function storeNativePending(value){
    nativePending=value;
    if(!nativeArrivalKey)return;
    try{
      if(!value){localStorage.removeItem(nativeArrivalKey);clearNativeChunks();nativeStored=false;return;}
      if(!nativeJournal)nativeJournal=crypto.randomUUID();
      const tail=value.tail??[];
      // Leave the last (possibly collinearly coalesced) vertex unsealed.
      // Only the small mutable suffix is rewritten on each physical step.
      while(tail.length-nativeSealed>nativeChunkSize){
        const index=nativeSealed/nativeChunkSize;
        localStorage.setItem(nativeChunkKey(nativeJournal,index),JSON.stringify(tail.slice(nativeSealed,nativeSealed+nativeChunkSize)));
        nativeSealed+=nativeChunkSize;
      }
      localStorage.setItem(nativeArrivalKey,JSON.stringify({...value,journal:nativeJournal,sealed:nativeSealed,tail:tail.slice(nativeSealed)}));nativeStored=true;
    }catch{nativeStored=false}
  }
  function restoreNativePending(){
    if(!nativeArrivalKey)return;
    try{
      const r=JSON.parse(localStorage.getItem(nativeArrivalKey)??'null');
      if(!r||saved.scene!=='street'||!Number.isSafeInteger(r.seq)||r.seq>saved.seq||!point(r.base)||
         r.point!==null&&!point(r.point)||typeof r.sent!=='boolean'||typeof r.ownerMarker!=='boolean'||
         r.tail!==undefined&&(!Array.isArray(r.tail)||r.tail.length>localTailPoints||!r.tail.every(point))||
         r.latest!==undefined&&!(r.point===null&&r.latest===null)&&!point(r.latest)||
         r.overflow!==undefined&&r.overflow!==true)return;
      let tail=r.tail??[];
      if(r.journal!==undefined){
        if(typeof r.journal!=='string'||!/^[a-f0-9-]{36}$/.test(r.journal)||!Number.isSafeInteger(r.sealed)||r.sealed<0||
           r.sealed%nativeChunkSize||r.sealed+tail.length>localTailPoints||tail.length>nativeChunkSize)return;
        const prefix=[];
        for(let n=0;n<r.sealed/nativeChunkSize;n++){
          const q=JSON.parse(localStorage.getItem(nativeChunkKey(r.journal,n))??'null');
          if(!Array.isArray(q)||q.length!==nativeChunkSize||!q.every(point))return;
          prefix.push(...q);
        }
        tail=[...prefix,...tail];
      }
      const path=[r.point,...tail],latest=r.latest??path.at(-1);
      const oldBase=r.seq===saved.seq&&same(r.base,saved.point);
      // An owner marker with no observed foot serializes latest:null. Keep
      // the sent bit across reload only for that same verified marker. Never
      // convert its pre-trip camera or a local suffix into a new arrival.
      if(r.point===null&&(!oldBase||initial.parkArrivalPending!==true||
         !r.ownerMarker||tail.length||latest!==null||r.overflow))return;
      const accepted=r.seq<saved.seq&&(path.some(p=>sameNativePoint(p,saved.point))||sameNativePoint(latest,saved.point));
      if(oldBase||accepted){
        nativeJournal=r.journal??null;nativeSealed=r.sealed??0;
        nativePending={...r,tail,latest};nativeStored=true;
      }
    }catch{}
  }
  function rememberNativePending(expected,marker=false,sent=false){
    const sameBase=!!nativePending&&(nativePending.seq===saved.seq&&same(nativePending.base,saved.point)||
      nativePending.seq<saved.seq&&point(nativePending.point));
    if(nativePending&&!sameBase)return; // preserve uncertain older evidence, never replace its chunk namespace
    const observed=sameBase&&point(nativePending.point)?nativePending.point:point(expected)?[...expected]:null;
    const tail=sameBase?nativePending.tail??[]:[];
    storeNativePending({seq:sameBase?nativePending.seq:saved.seq,base:sameBase?nativePending.base:[...saved.point],point:observed,tail,
      latest:sameBase?(nativePending.latest??tail.at(-1)??observed):observed,
      ...sameBase&&nativePending.overflow?{overflow:true}:{},
      ownerMarker:marker||!!(sameBase&&nativePending.ownerMarker),sent:sent||!!(sameBase&&nativePending.sent)});
  }
  function beginNativeArrival(expected){
    if(fault||riding()||floor||metro.pose()||metro.pending()||saved.scene!=='street'||sending||steps.length||
       !point(expected))return false;
    rememberNativePending(expected);return true;
  }
  function nativeArrivalVisual(){const q=nativePending;return q&&point(q.latest)?[...q.latest]:q&&point(q.point)?[...q.point]:null}
  const sameNativePoint=(a,b)=>point(a)&&point(b)&&Math.hypot(a[0]-b[0],a[1]-b[1])<=1;
  function nativeArrivalCanWalk(){
    // The original local physics can continue while the same-life owner
    // read is pending. The actual tail is not a formal position receipt.
    return !!nativePending&&point(nativePending.point);
  }
  function recordNativeStep(p){
    if(!nativePending||fault||riding()||floor||metro.pose()||!point(p)||!point(nativePending.point))return;
    const old=nativeArrivalVisual();
    if(!old||same(old,p))return;
    // Every short native physical stride is retained locally; only a
    // later actual owner confirmation may turn the genuine tail into an
    // ordinary bounded movement path. Never submit the driving jump.
    const tail=nativePending.tail??[];
    const overflow=nativePending.overflow||Math.hypot(p[0]-old[0],p[1]-old[1])>64;
    if(!overflow)append(tail,old,p);
    // A legitimate observed tail can span many originally bounded owner writes.
    // No network budget freezes new physical steps or discards reached vertices.
    storeNativePending({...nativePending,latest:[...p],tail,...overflow?{overflow:true}:{}});
  }
  function adoptNativeTail(anchor){
    const q=nativePending;
    if(!q||!point(q.point))return true;
    const latest=nativeArrivalVisual();
    if(sameNativePoint(latest,anchor))return true;
    if(q.overflow)return false;
    const path=[q.point,...(q.tail??[])],i=path.findIndex(p=>sameNativePoint(p,anchor));
    if(i<0)return path.length===1&&!q.overflow;
    const tail=path.slice(i+1).map(p=>[...p]);
    if(tail.length&&!same(tail.at(-1),latest))return false;
    if(tail.length){
      steps=tail;position=[...latest];street=[...latest];
      queuedMotionDistance=distanceAlong(anchor,tail);persistDraft();
    }
    return true;
  }
  // This callback changes only the local visual checkpoint; the accepted
  // authoritative ground is the existing owner result and tail writes use
  // the original ordinary movement owner.
  function completeNativeArrival(){
    if(!adoptNativeTail(saved.point))return false;
    refusedHandoff=retriedHandoff=null;
    storeNativePending(null);onChange('native-arrival-synced');return true;
  }
  let pacedDrain=false,paceReading=false,paceNotBefore=0,paceLastMotion=null,paceStalls=0,paceReadFails=0;
  const outbox=ordinaryOutbox(scope,pin,initial.ordinaryLocalLife);
  // A prior pin's same-life local coordinate is deliberately not a new
  // placement or route. The current signed, confirmed foot stays primary.
  const historicPending=outbox.historical();
  const historicNotice=historicPending?'旧图 '+historicPending.pin.revision+' 本机未确认位置 ['+
    historicPending.point.join(', ')+']；原请求不重发，当前正式位置以当前地图核实结果为准。':null;
  let ordinaryFlight=null,retainedFlight=null,preserveFlight=false,draftStored=false;
  function persistMovement(candidate=ordinaryFlight??movementFault??retainedFlight){
    if(candidate?.localDraft){
      const points=steps.length?steps:candidate.request.points;
      const head={...candidate.request,points:points.slice(0,512)};
      return (draftStored=outbox.write(candidate.saved,head,points.slice(512),true)||draftStored);
    }
    if(candidate)return outbox.write(candidate.saved,candidate.request,steps);
    return false;
  }
  function newDraft(){
    const request={pin,action:'move',seq:saved.seq,points:steps};
    if(saved.scene==='street'&&initial.walkPrefix===1)request.acceptPrefix=true;
    return {saved,request,localDraft:true};
  }
  function persistDraft(){
    if(steps.length)persistMovement(newDraft());
  }
  const movementBackpressure=()=>!!saved&&(steps.length+inFlightMotionPoints>=reviewedQueuePoints||
    queuedMotionDistance+inFlightMotionDistance>=ordinaryLimit(saved.scene)||paceReading);
  // Only a normal same-scene position recovery may continue its local
  // physical view. Business/transport transitions keep their original locks.
  const localMovementAllowed=()=>!!saved&&!riding()&&!metro?.pose()&&!metro?.pending()&&
    (!!nativePending&&!fault||!locked&&!fault||!!movementFault&&!!fault);
  function verified(reply){
    const {pose:p}=reply;
    expectRevision(p.pin,map.pin());
    if(reply.scope!==scope||!Number.isSafeInteger(p.seq)||!point(p.point)||
      !['street','indoor'].includes(p.scene))throw Error('invalid actor pose');
    return p;
  }
  function verifiedMovementRead(reply){
    const p=verified(reply);
    if(!/^[a-f0-9]{64}$/.test(initial.ordinaryLocalLife??'')||
       reply.ordinaryLocalLife!==initial.ordinaryLocalLife)
      throw Object.assign(Error('character life changed'),{code:'owner-life-changed'});
    return p;
  }
  async function restore(reply,stillCurrent=()=>true,commitMetro=null) {
    const p=verified(reply);
    let home=null,visit=null;
    if(p.scene==='indoor'){
      home=await map.locate(p.door,pin);
      if(home)visit=createFloorVisit({lot:home,level:p.level,point:p.point,visibleUnits:reply.units??[]});
      if(!visit)throw Error('unavailable floor');
    }
    const foot=home?home.point:p.point,notice=savedLocationNotice(reply,p);
    let loaded;
    try{loaded=await world.ensure(...foot)}catch(e){if(notice)throw Error(notice.text);throw e}
    if(!stillCurrent())return false;
    if(!loaded||!world.ready(...foot))throw Error(notice?.text??'actor map window superseded');
    lot=home;floor=visit;street=[...foot];saved=p;position=[...p.point];steps=[];queuedMotionDistance=0;
    pacedDrain=false;paceNotBefore=0;paceLastMotion=null;paceStalls=paceReadFails=0;
    locationNotice=notice;
    if(notice?.unresolved)fault=notice.text;
    if(commitMetro)return commitMetro();
  }
  async function prepareMetro(remote){
    const served=new Map(world.area().metro.lines.map(l=>[l.id,l]));
    const passages=new Map((world.area().passages??[]).map(p=>[p.id,p]));
    const lineId=remote.pose?.lineId;
    if(lineId&&!served.has(lineId)&&!passages.has(lineId)){
      const district=map.view().lineDistrict(lineId);
      const file=await map.district(district,pin);
      for(const line of file.metro.lines)served.set(line.id,line);
    }
    const nextLines=new Map([...served,...passages]);
    let first=remote;
    const session=createMetroSession({pin,currentPin:map.pin,lines:served.values(),passages:[...passages.values()],
      read:signal=>{const value=first;first=null;return value??exchange('metro',null,false,signal)},
      act:request=>request.id==='alight'?metroAlightExchange('metro',request):exchange('metro',request),
      verifyActiveGround:async remote=>{
        const before=saved;
        let snapshot;
        try{snapshot=await exchange('pose')}catch(e){
          if(e?.status===401||e?.status===403)return false;
          throw e
        }
        try{
          const p=verified(snapshot),j=snapshot.journey;
          expectRevision(j.pin,pin);
          return metro===session&&saved===before&&before.scene==='street'&&snapshot.ok&&j?.ok&&!!j.pose&&
            j.seq===remote.seq&&j.clock?.protocol===remote.clock?.protocol&&j.clock?.revision===remote.clock?.revision&&
            Number.isSafeInteger(j.clock?.motionMs)&&j.clock.motionMs>=remote.clock?.motionMs&&
            !snapshot.parkArrivalPending&&!inTransit(snapshot.air)&&!inTransit(snapshot.link)&&
            p.scene==='street'&&p.seq===before.seq&&same(p.point,before.point)
        }catch{return false}
      },
      onGroundOwnerChange:()=>{if(metro===session)
        fault='原地铁行程已在其他页面改变，请重新连接核对当前位置。'}
    });
    if(!await session.sync())throw Error('invalid metro receipt');
    return {metro:session,lines:nextLines};
  }
  const installMetro=prepared=>{
    metro=prepared.metro;lines=prepared.lines;
    // A stale cached helper can still display an authenticated visit, but
    // must not advance or clear it without the combined ground guard.
    if(metro.pose()&&metro.groundOwnerGuardVersion?.()!==3)
      fault='地铁位置核对功能需更新，请刷新并重新连接。';
    else if(!metro.pose()&&metro.groundOwnerGuardVersion?.()!==3){
      // Old cached timetable helpers can still silently install an active
      // visit. Keep ordinary walking available without their unsafe read,
      // planning or entry operation until the compatible asset is loaded.
      metro=Object.freeze({...metro,sync:()=>Promise.resolve(false),plan:()=>null,enter:()=>Promise.resolve(false),enterOwned:null})
    }
  };
  async function attachMetro(remote){installMetro(await prepareMetro(remote))}
  try{
    await restore(initial);
    await attachMetro(trip);
    restoreNativePending();
    // A journal reloaded from this tab is only a read-only pending fact.
    // A fresh authenticated owner GET may confirm its exact old endpoint,
    // but local storage cannot certify that an old write never committed.
    const pending=outbox.read();
    if(pending&&!fault){
      const outcome=movementRecovery(pending.saved,pending.request,initial);
      const sameBase=outcome==='restore'&&saved.seq===pending.saved.seq&&
        same(saved.point,pending.saved.point)&&saved.motionMs===pending.saved.motionMs;
      if(sameBase&&saved.scene===pending.saved.scene){
        const draft=pending.draft===true;
        const tail=(draft?[...pending.request.points,...pending.tail]:pending.tail).map(p=>[...p]),last=tail.at(-1)??pending.request.points.at(-1);
        const visit=floor?createFloorVisit({lot,level:saved.level,point:last,visibleUnits:initial.units??[]}):null;
        // Never use a stored foreign/invalid room or grant it an official
        // receipt. Same verified scene only; the original POST remains unknown.
        if(!floor||visit){
          steps=tail;position=[...last];if(!floor)street=[...last];else floor=visit;
          queuedMotionDistance=distanceAlong(draft?saved.point:pending.request.points.at(-1),steps);
          if(draft){
            draftStored=true;
            movementFault={saved,request:pending.request,localDraft:true};
            fault='上次尚未提交的本机位置已保留，请重新核对后续步行。';
          }else{
            movementFault={saved,request:pending.request,awaitingCommit:true};
            fault='上次本机到达的位置待同步，已保留。请重新核对原位置回执。';
          }
        }
      }else if(outcome==='restore'&&!nativePending&&!pending.draft&&
               pending.request.acceptPrefix===true&&saved.scene==='street'&&
               saved.seq===pending.saved.seq+1&&saved.motionMs>=pending.saved.motionMs){
        // Reload can race a partial acceptance. Only a unique prefix point
        // on this exact request identifies the remaining path. Never append
        // an already accepted step or count a loop twice.
        const points=pending.request.points;
        const i=points.findIndex(q=>same(q,saved.point));
        if(i>=0&&i<points.length-1&&!points.slice(i+1).some(q=>same(q,saved.point))){
          steps=[...points.slice(i+1),...pending.tail].map(q=>[...q]);
          position=[...steps.at(-1)];street=[...position];
          queuedMotionDistance=distanceAlong(saved.point,steps);
          persistDraft();
        }
      }else if(outcome==='committed'){
        // A real current GET confirms the original endpoint. Any retained
        // local tail was not part of that exact POST; it is a new ordinary
        // path, submitted with the newly confirmed sequence and the same
        // original owner checks. Never reissue the old ambiguous request.
        const tail=pending.tail.map(p=>[...p]),last=tail.at(-1);
        const visit=last&&floor?createFloorVisit({lot,level:saved.level,point:last,visibleUnits:initial.units??[]}):null;
        if(last&&(!floor||visit)){
          steps=tail;position=[...last];if(!floor)street=[...last];else floor=visit;
          queuedMotionDistance=distanceAlong(saved.point,steps);
          retainedFlight={saved:pending.saved,request:pending.request};
        }else if(!tail.length)outbox.clear();
      }else if(outcome==='reconnect')outbox.clear();
    }
    if(nativePending&&nativePending.seq<saved.seq&&!fault&&!steps.length&&adoptNativeTail(saved.point)){
      storeNativePending(null);
    }
  }catch(error){endStartup(error);throw error}
  endStartup();
  // A native registered park may already have committed before this tab
  // receives a response. Never submit a second native transaction or a
  // guessed map location. Read the current owner and claim only its marker.
  async function confirmRegisteredPark(expected=null,first=null){
    if(locked||fault||riding()||metro.pose()||metro.pending()||saved.scene!=='street')return false;
    locked=true;
    try{
      if(!await flush())return false;
      const bind=r=>{
        if(!r?.ok||!r.journey?.ok||r.journey.pose||inTransit(r.air)||inTransit(r.link))
          throw Error('parking owner unavailable');
        const p=verifiedMovementRead(r);
        if(p.scene!=='street'||p.seq<saved.seq)throw Error('parking owner changed');
        return p;
      };
      const before=first??await exchange('pose'),p=bind(before),seq=p.seq;
      if(before.parkArrivalPending!==true){
        // The original parking handoff advances the old ground once.
        // Finding its endpoint again after other walking is not that same
        // receipt. Only a handoff already confirmed by this local session
        // may be read again at the exact unchanged same sequence.
        const exact=expected&&same(p.point,expected),repeat=confirmedLocalPark&&
          p.seq===saved.seq&&p.seq===confirmedLocalPark.seq&&same(p.point,confirmedLocalPark.point)&&same(p.point,saved.point);
        if(p.seq>saved.seq&&(p.seq!==saved.seq+1||!exact)){
          fault='原停车后的角色位置已改变，请重新连接核对当前位置。';return false
        }
        if(!exact||p.seq!==saved.seq+1&&!repeat)return false;
        await restore(before);confirmedLocalPark={seq:p.seq,point:[...p.point]};return true;
      }
      if(seq!==saved.seq||!same(p.point,saved.point))return false;
      // Keep only this original, tiny acknowledgement alive on navigation.
      // A slow response must not monopolize the read-only recovery loop.
      let reply=null,timer;
      try{
        const post=exchange('pose',{action:'handoff',pin,seq,points:[]},!!first);
        reply=first?await Promise.race([
          post,
          new Promise(resolve=>{timer=setTimeout(()=>resolve(null),8000)})
        ]):await post;
      }
      catch(e){
        if(e?.status===401||e?.status===403)throw e;
        // A lost write response is indeterminate; never resend the POST.
      }finally{clearTimeout(timer)}
      if(reply?.scope!=null&&reply.scope!==scope)throw Error('parking owner changed');
      let confirmed=null;
      if(reply?.ok===true||reply?.pose){
        // The actual POST replies with ground, not the full journey view.
        // Bind its exact observed foot before a separate read-only GET.
        const observed=verified(reply);
        if(observed.scene!=='street'||observed.seq<seq||observed.seq>seq+1||
           observed.seq===seq&&!same(observed.point,p.point)||
           reply.ok===true&&observed.seq!==seq+1)return false;
        // The owner can pause after the first GET. Only its explicit
        // unchanged negative reply can permit one new check on this page.
        // Never infer a refusal from storage, a timeout or an old GET.
        if(first&&reply.ok===false&&reply.reason==='arrival-unconfirmed'&&
           observed.seq===seq&&Number.isSafeInteger(observed.motionMs)&&
           observed.motionMs===p.motionMs&&p.motionMs===saved.motionMs&&
           retriedHandoff!==saved)refusedHandoff=saved;
        if(observed.seq===seq+1){
          if(expected&&!same(observed.point,expected))return false;
          confirmed=observed;
        }
      }
      // A stale HTTP 200 rejection can mean another page already consumed
      // the same original parking arrival. Read once and adopt only the
      // currently confirmed ground, never an assumed new parking receipt.
      const snapshot=first?await automaticPositionRead():await exchange('pose'),next=bind(snapshot);
      if(snapshot.parkArrivalPending===true||next.seq!==seq+1||
          expected&&!same(next.point,expected)||confirmed&&!same(next.point,confirmed.point))return false;
      await restore(snapshot);confirmedLocalPark={seq:next.seq,point:[...next.point]};return true;
    }finally{locked=false}
  }
  // A generic native trip may already have committed the actual ordinary
  // foot directly, without producing a parking marker. Read the existing
  // owner; adopting its current same-life street checkpoint is not a park
  // confirmation, a new trip, or permission to submit a local jump.
  function visibleWalkRead(){
    if(globalThis.document?.hidden)throw Object.assign(Error('walk check deferred'),{status:408});
    return automaticPositionRead();
  }
  async function automaticPositionRead(){
    const controller=new AbortController();let timer;
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{
      reject(Object.assign(Error('position read timed out'),{status:504}));controller.abort();
    },8000)});
    try{return await Promise.race([exchange('pose',null,false,controller.signal),timeout])}
    finally{clearTimeout(timer)}
  }
  async function recoverNativeArrival(expected=null,first=null,stillCurrent=()=>true){
    if(locked||fault||riding()||metro.pose()||metro.pending()||saved.scene!=='street'||
       sending||steps.length||!stillCurrent()||expected!==null&&!point(expected))return false;
    const before=saved;
    rememberNativePending(expected,first?.parkArrivalPending===true);
    locked=true;
    function bind(reply){
      if(!reply?.ok||!reply.journey?.ok||reply.journey.pose||inTransit(reply.air)||inTransit(reply.link))
        throw Error('native arrival owner unavailable');
      const p=verifiedMovementRead(reply);
      if(p.scene!=='street'||p.seq<before.seq||p.seq===before.seq&&!same(p.point,before.point))
        throw Error('native arrival checkpoint changed');
      return p;
    }
    try{
      let snapshot=first??await automaticPositionRead(),p=bind(snapshot);
      if(!stillCurrent()||saved!==before)return false;
      if(snapshot.parkArrivalPending===true){
        // The original handoff POST still belongs to its exact source
        // marker. A current later unrelated marker may never inherit an
        // earlier native gesture. An unknown POST is not re-sent here.
        rememberNativePending(expected,true);
        const retry=!first&&refusedHandoff===before&&retriedHandoff!==before&&
          p.motionMs===before.motionMs&&snapshot.journey.clock?.paused===false;
        if(p.seq!==before.seq||nativePending.seq!==before.seq||!same(nativePending.base,before.point)||
           nativePending.sent&&!retry||snapshot.journey.clock?.paused===true||
           globalThis.navigator?.onLine===false)return false;
        if(retry)retriedHandoff=before;
        refusedHandoff=null;
        rememberNativePending(expected,true,true);
        locked=false;
        const confirmed=await confirmRegisteredPark(null,snapshot);
        locked=true;
        if(confirmed){return stillCurrent()&&completeNativeArrival()}
        if(fault||!stillCurrent())return false;
        snapshot=await automaticPositionRead();p=bind(snapshot);
      }
      if(snapshot.parkArrivalPending===true||!stillCurrent()||saved!==before)return false;
      const observed=nativePending?.point??expected;
      const localTail=nativePending?.tail??[];
      const exact=sameNativePoint(p.point,observed)||localTail.some(q=>sameNativePoint(p.point,q))||
        sameNativePoint(p.point,nativeArrivalVisual());
      const priorPark=confirmedLocalPark&&p.seq===confirmedLocalPark.seq&&same(p.point,confirmedLocalPark.point);
      // The later authoritative owner point wins on a read even when it
      // is not exactly the old local animation endpoint; no fake receipt.
      if(!(p.seq>before.seq||exact||priorPark)||
         (point(observed)||nativePending?.overflow||localTail.length>0)&&!exact){
        // This owner has no pending marker. Keep the observation, but do
        // not block a voluntary return to the actually confirmed point.
        // A paused clock can also hide a marker without changing ground.
        // Without an observed foot, keep the original pending view until
        // a later same-life checkpoint establishes the actual arrival.
        if(nativePending&&point(nativePending.point))storeNativePending({...nativePending,ownerMarker:false});
        return false;
      }
      // A true current owner anchor on our already-observed path does
      // not need to load its former district over the visible later foot.
      // Maintain the real active local map window during acknowledgement.
      if(!stillCurrent()||saved!==before)return false;
      saved=p;position=[...p.point];street=[...p.point];steps=[];queuedMotionDistance=0;
      locationNotice=savedLocationNotice(snapshot,p);
      if(locationNotice?.unresolved){fault=locationNotice.text;return false;}
      if(!priorPark)confirmedLocalPark=null;
      return completeNativeArrival();
    }catch(error){
      // A verified replacement life or actual permission denial cannot
      // inherit an old local walking view. Temporary network errors can.
      if(error?.code==='owner-life-changed'||[401,403].includes(error?.status))
        fault='角色或登录状态已变化，旧角色位置单独保留。';
      return false;
    }finally{locked=false}
  }
  if(initial.parkArrivalPending===true&&saved.scene==='street'&&!riding()&&!trip.pose){
    // A failed old-marker handoff remains recoverable inside the map; keep
    // the authoritative checkpoint and never invent its arrival endpoint.
    // The same-life confirmed current view is usable immediately. The
    // original marker acknowledgement never holds the boot canvas.
    void recoverNativeArrival(null,initial);
  }

  async function search(term) {
    if(typeof term!=='string'||!term.trim()||term.length>80)return [];
    // Preserve the original shop name as an alias of its measured public door.
    const query=term.trim()==='喜乐超市'?'shop':term;
    const result=await exchange('search',{term:query});
    expectRevision(result.pin,map.pin());
    if(!result.ok||!Array.isArray(result.rows)||result.rows.length>12||
       result.rows.some(r=>!r||!point(r.point)||typeof r.name!=='string'||!r.district||
        map.view().districtFor(r.id)!==r.district))throw Error('invalid map search');
    return result.rows;
  }
  async function bookmark(door) {
    const result=await exchange('guide',{door});
    if(!result.ok||result.door!==door)throw Error('invalid guide');
    expectRevision(result.pin,map.pin());
    guide=door;
  }
  async function confirm() {
    if(!floor||locked||fault||!await flush())return null;
    const reply=await exchange('pose'),p=verified(reply);
    if(!reply.ok||p.seq!==saved.seq||p.scene!=='indoor'||p.door!==lot?.id||
       !same(p.point,position)||locked||fault)return null;
    return {scope,pose:p,units:reply.units??[],place:reply.place};
  }
  const destination=id=>guideDestination(map.view(),id,pin);
  async function directions(id,{transit=true}={}) {
    if(locked||fault||floor||metro.pose()||!map.view().districtFor(stationDoor(id)??id))return null;
    const start=[...street],to=await destination(id);
    if(!to)return null;
    let route=null;
    // A destination search can load a remote shard but must never replace
    // the resident terrain or authorize a move at the far end of the trip.
    if(world.districtIds().includes(to.district)){
      const ground=world.ground(),from={id:'pedestrian',name:'当前位置',point:start};
      const hint=shoppingFrom(world.area(),start);
      // A retired service may have left a new bridge or an accessible
      // pedestrian underpass. Honour that walk even if trains run nearby.
      if(hint?.destination===to.id&&hint.lineId===null)
        route=planFootway({pin,from,to,ground});
      if(transit&&!route&&metro.groundOwnerGuardVersion?.()===3){
        if([...world.area().metro.lines,...world.area().passages].some(l=>!lines.has(l.id))){
          const original=await exchange('metro');
          if(!original?.ok||original.pose||original.seq!==metro.sequence()){
            fault='原地铁行程已在其他页面改变，请重新连接核对当前位置。';return null
          }
          await attachMetro(original)
        }else if(!await metro.sync())return null;
        const pair=world.area().metro.terminals.find(q=>
          (to.station===q.id&&same(world.door('hall/'+q.id)?.point,start))||
          (to.id===q.id&&same(q.point,start)));
        const leg={from,to,ground,walkLimitM:800-(pair?.indoorM??0)};
        if(hint?.lineId&&hint.destination===to.id){
          const {lineId,entryId,exitId}=hint;
          route=metro.plan({...leg,lineId,entryId,exitId,requireMetro:true});
        }
        // Allow a different service or an actual connection when the
        // shop line cannot be reached directly from an extension.
        route??=metro.plan(leg);
      }
      if(!route&&ground.passages?.length)route=planFootway({pin,from,to,ground});
      if(!route){
        const walk=ground.walk(start,to.point,{limit:to.station?24000:6000});
        if(walk)route={mode:'walk',distanceM:walk.distanceM,walkM:walk.distanceM,
          legs:[{kind:'walk',...walk}]};
      }
    }
    if(locked||fault||floor||metro.pose()||!same(street,start))return null;
    expectRevision(pin,map.pin());
    return {start,to,route};
  }

  function mark(p) {
    if(nativePending){recordNativeStep(p);return;}
    if(!localMovementAllowed()||!point(p)||same(position,p))return;
    queuedMotionDistance+=Math.hypot(p[0]-position[0],p[1]-position[1]);
    append(steps,position,p);
    position=[...p];
    if(!floor)street=[...p];
    // Every actual position has local evidence, including the first
    // half-second before any ordinary POST is attempted. No idle-frame
    // storage writes and no extra network requests.
    if(ordinaryFlight||movementFault||retainedFlight)persistMovement();
    else persistDraft();
  }
  // Normal 500ms movement needs no extra network. Only an exceptional
  // already-reached, multi-batch tail consumes another original read to
  // prove actual elapsed owner motion time before each bounded POST.
  async function pacedBatch(keepalive){
    if(keepalive||paceReading||performance.now()<paceNotBefore)return null;
    paceReading=true;
    const before=saved;
    try{
      const current=await visibleWalkRead(),p=verifiedMovementRead(current);
      expectRevision(current.journey?.pin,pin);
      const batch=ordinaryBatch(before,steps);
      const prior={action:'move',seq:before.seq,points:batch.points};
      if(saved!==before||movementRecovery(before,prior,current)!=='restore'||
        p.seq!==before.seq||!same(p.point,before.point)||p.motionMs!==before.motionMs){
        fault='角色位置已变化。本机实际尾迹保留，请重新连接核对。';return null;
      }
      const clock=current.journey?.clock;
      if(clock?.protocol!=='world63-dual-phase-v1'||!Number.isFinite(clock.motionMs)||clock.motionMs<before.motionMs)
        throw Error('unavailable movement clock');
      paceReadFails=0;
      paceStalls=clock.motionMs===paceLastMotion?Math.min(4,paceStalls+1):0;
      paceLastMotion=clock.motionMs;
      const remaining=Math.ceil(batch.distance*1000/ordinarySpeed(before.scene))-(clock.motionMs-before.motionMs);
      if(remaining>0||clock.paused===true){
        // No burst of owner reads while the real motion clock is paused
        // or unchanged. The genuine local tail is already durable.
        const delay=Math.max(500*(2**paceStalls),Math.min(2000,remaining),clock.paused===true?5000:0);
        paceNotBefore=performance.now()+delay;
        return null;
      }
      paceNotBefore=0;paceStalls=0;return batch;
    }catch(error){
      if(error?.code==='owner-life-changed'||[401,403].includes(error?.status))
        fault='角色或登录状态已变化，旧角色本机位置单独保留。请重新连接。';
      else{
        paceReadFails=Math.min(4,paceReadFails+1);
        paceNotBefore=performance.now()+Math.min(8000,1000*(2**(paceReadFails-1)));
      }
      return null;
    }finally{paceReading=false}
  }
  async function write(action,fields={},keepalive=false) {
    if(sending)await sending;
    if(fault)return false;
    if(action==='move'&&!steps.length)return true;
    // mark() already persisted this unattempted draft. Do not turn it into
    // an indeterminate POST while the browser knows the network is offline.
    // advance() will drain the same real footsteps when connectivity returns.
    if(reviewed&&globalThis.navigator?.onLine===false&&['move','enter','exit','level'].includes(action))return false;
    let batch=null;
    if(action==='move'){
      batch=ordinaryBatch(saved,steps);
      if(batch.split)pacedDrain=true;
      if(pacedDrain){batch=await pacedBatch(keepalive);if(!batch||fault)return false}
    }
    const points=batch?batch.points:steps.splice(0,512);
    if(batch)steps.splice(0,batch.consume);
    inFlightMotionDistance=batch?batch.distance:distanceAlong(saved.point,points);
    inFlightMotionPoints=points.length;
    queuedMotionDistance=Math.max(0,queuedMotionDistance-inFlightMotionDistance);
    const request={pin,action,seq:saved.seq,points,...fields};
    // Negotiate with the actual owner: older hosts reject unknown fields.
    if(action==='move'&&saved.scene==='street'&&initial.walkPrefix===1)request.acceptPrefix=true;
    if(action==='move'){
      retainedFlight=null;preserveFlight=false;
      ordinaryFlight={saved,request};
      const recorded=persistMovement(ordinaryFlight);
      // Never leave an older durable draft tagged as unattempted while
      // sending its request. If storage cannot replace or remove it, keep
      // the actual local path and do not create an ambiguous old attempt.
      if(draftStored&&!recorded&&!outbox.discardDraft()){
        // Unsent partial subdivision is not a new vertex if the original
        // endpoint is still in steps. Preserve the genuine full path.
        steps=batch?[...points.slice(0,batch.consume),...steps]:[...points,...steps];
        queuedMotionDistance=distanceAlong(saved.point,steps);inFlightMotionDistance=0;inFlightMotionPoints=0;
        ordinaryFlight=null;movementFault=newDraft();
        fault='本机位置仍已保留，暂不能安全记录提交状态。请重新核对后续步行。';return false;
      }
      draftStored=false;
    }
    const buildingIntent=captureBuildingIntent(request);
    if(['enter','exit','level'].includes(action)&&!buildingIntent)return false;
    let invalidBuildingRejection=false;
    const flight=(async()=>{
      try{
        if(buildingIntent&&!initialBuildingCurrent(buildingIntent))return false;
        const reply=await exchange('pose',request,keepalive);
        if(buildingIntent&&!initialBuildingCurrent(buildingIntent))return false;
        const p=verified(reply);
        if(!reply.ok||p.seq!==request.seq+1){
          // The original owner can refuse an outdoor action because the
          // same character already entered transport in another page, even
          // though its ground sequence/foot has not changed. Treating this
          // as a normal curb rejection would repeatedly snap to the old
          // entrance and let the outdated tab submit another walk.
          if(!reply.ok&&['journey-active','transit-active'].includes(reply.reason)){
            // Keep only the previously confirmed foot in the session API.
            // No scene-change event is emitted: the held screen is not a
            // newly accepted street position and must not jump to a guess.
            steps=[];queuedMotionDistance=0;position=[...saved.point];
            if(saved.scene==='street')street=[...saved.point];
            fault='角色当前已有交通行程。已保留核实位置，请重新连接。';return false
          }
          // A rejected action is not permission to keep a speculative
          // interior or to sign a transport receipt with an old position.
          if(action==='move'){
            if(reply.ok||p.seq<request.seq)throw Error('stale movement response');
            if(p.seq!==request.seq||p.scene!==saved.scene||!same(p.point,saved.point)||
               p.scene==='indoor'&&(p.door!==saved.door||p.level!==saved.level)||
               reply.parkArrivalPending===true){
              fault='角色位置已变化，请重新连接核对当前位置。';return false
            }
            if(['blocked-street','unknown-district','ground-unavailable','paused','too-fast'].includes(reply.reason)){
              // A slow original POST can reach its owner only after more
              // legal local strides were made. Its next normal (not oversized)
              // path then has too little time after the owner's new checkpoint.
              // A real unchanged negative receipt never erases that local foot.
              const timedReason=['paused','too-fast'].includes(reply.reason);
              const timingRefusal=timedReason&&p.motionMs===saved.motionMs&&
                /^[a-f0-9]{64}$/.test(initial.ordinaryLocalLife??'');
              movementFault={saved,request,definiteRefusal:!timedReason||timingRefusal,
                awaitingCommit:timedReason&&!timingRefusal,timingRefusal};
              if(timingRefusal&&reply.reason==='too-fast'){
                const wait=Math.ceil(distanceAlong(saved.point,request.points)*1000/ordinarySpeed(saved.scene));
                movementFault.autoTimeAt=performance.now()+Math.max(500,wait);
              }
              fault=timingRefusal&&reply.reason==='paused'?'世界已暂停，本机实际位置已保留，恢复后请重新核对。':
                timingRefusal?'服务器运动时间尚未赶上，本机实际位置已保留。':
                '位置未同步，已保留本机到达位置，请重新核对。';return false
            }
          }else if(['enter','exit','level'].includes(action)){
            // A stale rejection can contain another page's real indoor
            // or street position. It is not this tab's accepted doorway
            // or floor change. Keep the original checkpoint until reconnect.
            if(reply.ok)throw Error('unconfirmed building change');
            if(p.seq!==request.seq||p.scene!==saved.scene||!same(p.point,saved.point)||
               p.scene==='indoor'&&(p.door!==saved.door||p.level!==saved.level)||
               reply.parkArrivalPending===true){
              fault='角色位置已变化，请重新连接核对当前位置。';return false
            }
            const rejected=buildingIntent;
            invalidBuildingRejection=!sameNegativeBuildingHead(rejected.before,p);
            if(!invalidBuildingRejection){
              rejected.negative=typeof reply.reason==='string'?reply.reason:'building-rejected';
              // A verified unchanged negative does not need a new scene or
              // surround-map download while the original physical view and
              // exact authorized units are already present.
              const units=reply.units??[];
              if(initialBuildingForeground(rejected)&&reply.locationPending===undefined&&!locationNotice&&
                 Array.isArray(units)&&units.every(q=>typeof q==='string')&&
                 units.length===rejected.visible.length&&
                 units.every(q=>rejected.visible.includes(q))&&new Set(units).size===units.length){
                saved=p;finishBuildingCommit(rejected,false,'rejected',reply.reason);return false;
              }
            }
            await restoreInitialBuilding(reply,rejected,'rejected',reply.reason);return false;
          }
          await restore(reply);
          onChange('rejected',reply.reason);
          return false;
        }
        if(action==='move'&&Object.hasOwn(reply,'acceptedPoints')){
          const n=reply.acceptedPoints;
          if(request.acceptPrefix!==true||p.scene!=='street'||!Number.isSafeInteger(n)||n<1||n>=points.length||
             !same(p.point,points[n-1]))throw Error('invalid walk prefix');
          saved=p;steps=[...points.slice(n),...steps];queuedMotionDistance=distanceAlong(p.point,steps);
          onChange('movement-time-synced');return true;
        }
        if(action==='move'){
          if(p.scene!==saved.scene||p.scene==='indoor'&&(p.door!==saved.door||p.level!==saved.level)||
             !same(p.point,points.at(-1)))throw Error('unconfirmed walk endpoint');
          saved=p;
        }
        else if(buildingIntent)return await restoreInitialBuilding(reply,buildingIntent,'scene');
        else {await restore(reply);onChange('scene')}
        return true;
      }catch(error){
        // Never repeat a write on an ambiguous response. Only verified
        // read-only checkpoints may settle a lost ordinary move receipt.
        const status=error?.status,definiteRefusal=action==='move'&&status===409&&error.moveNotCommitted===true;
        // A closing/hidden tab's keepalive must never initiate follow-up
        // reads. A foreground timeout/rate limit also must not immediately
        // add more requests. Preserve this exact ordinary move for the
        // existing automatic, read-only verification on return instead.
        const background=keepalive||globalThis.document?.hidden===true;
        const uncertain=!status||status===409||status>=500;
        if(action==='move'&&(error?.walkReceipt||[408,429].includes(status)||background&&uncertain)){
          movementFault={saved,request,definiteRefusal,awaitingCommit:!definiteRefusal};
          if(error?.walkReceipt)watchLateWalk(movementFault,error.walkReceipt);
        }else if(action==='move'&&!background&&uncertain){
          try{
            // A verified negative CAS receipt needs one independent owner
            // read, not another write or a speculative coordinate replay.
            const known=definiteRefusal?await visibleWalkRead():null;
            if(known)expectRevision(known.journey?.pin,pin);
            const {current,p,result}=known?
              {current:known,p:verifiedMovementRead(known),result:movementRecovery(saved,request,known)}:
              await readMovementReceipt(saved,request,visibleWalkRead,verifiedMovementRead);
            // A proven negative receipt cannot become this tab's success
            // merely because another page subsequently chose the same
            // point (or a prefix) at the next sequence.
            if(definiteRefusal&&p.seq!==request.seq){
              fault='角色位置已变化，请重新连接核对当前位置。';return false
            }
            if(result==='committed'){saved=p;return true}
            if(result==='restore'){
              // Two genuine unchanged reads can both precede a delayed
              // original write. They are not a definitive refusal. Keep
              // its exact request and the visible movement frozen until
              // the original owner actually resolves that uncertainty.
              if(p.seq===request.seq&&same(p.point,saved.point))
                movementFault={saved,request,definiteRefusal,awaitingCommit:!definiteRefusal};
              else{
                const n=request.acceptPrefix===true?uniqueWalkPrefix(request.points,p.point):-1;
                if(n>=0&&p.seq===request.seq+1){saved=p;steps=[...request.points.slice(n+1),...steps];queuedMotionDistance=distanceAlong(p.point,steps);onChange('movement-time-synced');return true;}
                preserveFlight=true;
                fault='无法确定已保存到哪一步，已保留本机行走记录。请重新连接。';
                return false
              }
            }
            if(p.seq>request.seq||current.parkArrivalPending===true){
              fault='角色位置已变化，请重新连接核对当前位置。';return false
            }
          }catch(recoveryError){
            if(recoveryError?.code==='owner-life-changed'){
              preserveFlight=true;fault='角色已变化，旧角色本机位置单独保留。请重新连接。';return false
            }
            // Only an actual transient read failure enables a later explicit
            // read. A verified identity/scene refusal cannot be retried here.
            if(recoveryError instanceof TypeError||[408,429,502,503,504].includes(recoveryError?.status))
              movementFault={saved,request,definiteRefusal,awaitingCommit:!definiteRefusal};
          }
        }
        if(buildingIntent){
          // The original one-POST intent was captured before dispatch.
          // Never recapture a successor scene or overwrite another owner's
          // later fault while a read/download/scene callback was awaited.
          const candidate=buildingIntent;
          if(!initialBuildingCurrent(candidate))return false;
          const foreground=()=>initialBuildingForeground(candidate),owner=linkLandingRead(foreground);
          let pending=false;
          if(!keepalive&&!invalidBuildingRejection&&(!status||[408,409,429].includes(status)||status>=500)){
            try{
              if(await readAndRestoreBuilding(candidate,owner,foreground,()=>finishBuildingCommit(candidate,false,
                  candidate.negative!==null?'rejected':'scene',candidate.negative)))
                return candidate.negative===null;
              pending=initialBuildingCurrent(candidate);
            }catch(e){
              pending=initialBuildingCurrent(candidate)&&(!foreground()||buildingRecoveryPending(e,owner));
            }
          }
          if(!initialBuildingCurrent(candidate))return false;
          if(pending){
            candidate.ownedFault='正在自动核对建筑位置，原位置已保留。';
            buildingFault=candidate;fault=candidate.ownedFault;
          }else fault='建筑位置尚未确认，原位置记录已保留。';
          return false;
        }
        const code=Number.isInteger(status)?'（'+status+'）':'';
        fault='角色位置未同步'+code+(movementFault?'。已保留本机位置，正在自动核对行走记录。':'。请重新连接，已确认的位置已保留。');
        return false;
      }
    })();
    sending=flight;
    try{return await flight}finally{if(sending===flight){
      if(action==='move'){
        if(preserveFlight)persistMovement(ordinaryFlight);
        else if(movementFault?.request===request)persistMovement(movementFault);
        else if(!fault&&steps.length){
          retainedFlight=null;persistDraft();
        }else {retainedFlight=null;outbox.clear()}
        ordinaryFlight=null;
      }
      sending=null;inFlightMotionDistance=0;inFlightMotionPoints=0;
      if(!steps.length){pacedDrain=false;paceNotBefore=0;paceLastMotion=null;paceStalls=paceReadFails=0}
    }}
  }
  // A GET has no acceptedPoints count. A repeated waypoint cannot identify
  // the accepted prefix. Keep the confirmed ground without replaying a loop.
  function uniqueWalkPrefix(points,foot){
    const n=points.findIndex(q=>same(q,foot));
    return n>=0&&!points.slice(n+1).some(q=>same(q,foot))?n:-1;
  }
  // An expired wait still has exactly one original response. A late negative
  // can inform the NEXT independent check, never a GET already in progress.
  // No write, position change or storage of retry authority in this callback.
  function watchLateWalk(candidate,response){
    const before=candidate.saved;
    function record(kind){
      if(candidate===movementFault&&saved===before&&candidate.awaitingCommit)
        candidate.lateRefusal=kind;
    }
    void response.then(reply=>{
      if(reply?.ok!==false||reply.parkArrivalPending===true||
         !/^[a-f0-9]{64}$/.test(initial.ordinaryLocalLife??''))return;
      const p=verified(reply);
      if(p.seq!==before.seq||p.scene!==before.scene||!same(p.point,before.point)||
         p.scene==='indoor'&&(p.door!==before.door||p.level!==before.level))return;
      if(['paused','too-fast'].includes(reply.reason)&&Number.isSafeInteger(p.motionMs)&&p.motionMs===before.motionMs)
        record('timing');
      else if(['blocked-street','unknown-district','ground-unavailable'].includes(reply.reason))
        record('ground');
    },e=>{
      if(e?.status===409&&e.moveNotCommitted===true)record('cas');
      if([401,403].includes(e?.status))record('denied');
    }).catch(()=>{}); // An unverified late reply grants no permission.
  }
  // One new allowance per proven rejection of the exact retry. It is
  // never serialized and still requires a new current-life owner read.
  function deferRejectedWalk(candidate){
    candidate.awaitingCommit=false;candidate.definiteRefusal=true;
    candidate.retryUsed=false;candidate.timingRefusal=false;
    candidate.denials=Math.min(4,(candidate.denials??0)+1);
    candidate.pauseNextAt=performance.now()+500*2**candidate.denials;
  }
  const canRecoverMovement=()=>!!fault&&!!movementFault;
  function retireMovementFault(preserve=false){
    if(preserve)persistMovement(movementFault);else outbox.clear();
    movementFault=null;retainedFlight=null;draftStored=false;
    fault='角色位置仍未同步。请重新连接，已确认的位置已保留。';
  }
  async function recoverMovementFault(stillCurrent=()=>true,automatic=false){
    if(!canRecoverMovement()||locked||sending||!stillCurrent())return false;
    const candidate=movementFault,before=candidate.saved,request=candidate.request;
    if(candidate.lateRefusal){
      if(candidate.lateRefusal==='denied'){retireMovementFault(true);return false}
      if(candidate.lateRefusal==='cas'&&candidate.retryUsed)deferRejectedWalk(candidate);
      if(candidate.retryUsed&&candidate.lateRefusal==='timing'){
        candidate.retryUsed=false;candidate.pauseNextAt=performance.now()+1000;
      }
      candidate.timingRefusal=candidate.lateRefusal==='timing';
      candidate.definiteRefusal=true;candidate.awaitingCommit=false;
      candidate.lateRefusal=null;
    }
    if(performance.now()<(candidate.pauseNextAt??0))return false;
    // Manual/visibility recovery already consumes the one pending
    // automatic check; an insufficient clock or read failure never loops.
    if(candidate.autoTimeAt!==undefined)candidate.autoTimeUsed=true;
    locked=true;
    try{
      const current=await visibleWalkRead(),p=verifiedMovementRead(current);
      if(candidate.lateRefusal||globalThis.document?.hidden||!stillCurrent())return false;
      if(candidate.definiteRefusal)expectRevision(current.journey?.pin,pin);
      const result=movementRecovery(before,request,current);
      // The original single-CAS move may have committed its exact endpoint
      // or an explicitly negotiated contiguous prefix. An unchanged real
      // checkpoint is also safe. Another page's unrelated later position or
      // a different scene/transport cannot inherit this movement.
      const unchanged=p.seq===before.seq&&same(p.point,before.point);
      const prefix=request.acceptPrefix===true&&p.seq===before.seq+1&&
        request.points.some(point=>same(point,p.point));
      if(saved.seq!==before.seq||!same(saved.point,before.point)||current.parkArrivalPending===true||
         candidate.definiteRefusal&&!unchanged||result==='reconnect'||!unchanged&&!prefix&&result!=='committed'){
        retireMovementFault(true);return false;
      }
      if(candidate.localDraft){
        // An unattempted draft is local, never a negative owner receipt.
        // The fresh verified original unchanged life and exact base permit
        // a NEW ordinary bounded path, not a replay of an attempted POST.
        // No direct POST here; normal advance/flush records the attempted
        // marker atomically first and uses every existing owner check.
        if(result==='committed'){
          // Another same-life page may independently complete exactly
          // this local, never-attempted endpoint while our draft is open.
          // Adopt the real current position, not a fabricated receipt for
          // this tab, and never submit our old draft.
          const display=lot?lot.point:street;
          if(!await world.ensure(...display)||!stillCurrent()||!world.ready(...display))return false;
          const index=uniqueWalkPrefix(steps,p.point);
          if(index<0){retireMovementFault(true);return false;}
          saved=p;steps=steps.slice(index+1);queuedMotionDistance=distanceAlong(p.point,steps);
          movementFault=null;fault=null;draftStored=false;if(steps.length)persistDraft();else outbox.clear();
          onChange('movement-time-synced');return true;
        }
        // A visibility change while reading is not a refusal. Keep the same
        // unattempted draft for the next foreground verification.
        if(!stillCurrent())return false;
        if(!unchanged||p.motionMs!==before.motionMs){
          retireMovementFault(true);return false;
        }
        saved=p;movementFault=null;fault=null;persistDraft();
        onChange('movement-time-synced');return true;
      }
      if(candidate.awaitingCommit&&unchanged){
        // A third (or later) real old checkpoint still does not settle
        // the original in-flight write. No rewind, new POST or unlock.
        fault='正在同步实际位置，本机行走与原回执均已保留。';
        return false
      }
      if(!stillCurrent())return false;
      if(candidate.definiteRefusal&&unchanged){
        // Only a real live negative owner receipt plus an independent
        // identical head permits one exact retry. A local journal, old GET
        // or gateway status can never authorize this POST.
        if(candidate.retryUsed){retireMovementFault(true);return false}
        if(candidate.denials&&p.motionMs!==before.motionMs){retireMovementFault(true);return false}
        if(candidate.timingRefusal){
          const clock=current.journey?.clock;
          const need=Math.ceil(distanceAlong(before.point,request.points)*1000/ordinarySpeed(before.scene));
          if(p.motionMs!==before.motionMs||clock?.protocol!=='world63-dual-phase-v1'||
             !Number.isFinite(clock.motionMs)||clock.motionMs-before.motionMs<need||clock.paused!==false){
            candidate.pauseNextAt=performance.now()+1000;
            return false;
          }
        }
        candidate.retryUsed=true;
        // The negative receipt no longer describes the outcome of the
        // retry we are about to send. Publish unknown before this POST;
        // a late committed ACK after a foreground change must be readable
        // as our actual original endpoint, never retired as a rival.
        candidate.awaitingCommit=true;candidate.definiteRefusal=false;
        persistMovement(candidate);
        let reply,q;
        try{reply=await exchange('pose',request);q=verified(reply)}
        catch(e){
          if(e?.walkReceipt)watchLateWalk(candidate,e.walkReceipt);
          if(e?.status===409&&e.moveNotCommitted===true)deferRejectedWalk(candidate);
          return false;
        }
        if(!stillCurrent()){
          if(!reply.ok)watchLateWalk(candidate,Promise.resolve(reply));
          return false;
        }
        const sameScene=q.scene===before.scene&&(q.scene!=='indoor'||q.door===before.door&&q.level===before.level);
        if(reply.ok&&sameScene&&q.seq===before.seq+1&&same(q.point,request.points.at(-1))&&!Object.hasOwn(reply,'acceptedPoints')){
          saved=q;movementFault=null;fault=null;
          retainedFlight=null;if(steps.length)persistDraft();else outbox.clear();
          onChange('movement-time-synced');
          return true;
        }
        // The owner may pause again between the fresh GET and this original
        // POST. Only its exact live negative receipt permits another later
        // explicitly checked attempt; a timeout or cold journal never does.
        if(!reply.ok&&sameScene&&q.seq===before.seq&&same(q.point,before.point)&&q.motionMs===before.motionMs){
          // This is another actual current negative from the original
          // owner, not a local flag or a delayed read. Only now can the
          // known-negative state return. Ordinary non-time retries remain
          // used once; timed pause/too-fast may be explicitly checked later.
          candidate.awaitingCommit=false;candidate.definiteRefusal=true;
          if(['paused','too-fast'].includes(reply.reason)){
            candidate.timingRefusal=true;
            candidate.retryUsed=false;candidate.pauseNextAt=performance.now()+1000;
          }
          return false;
        }
        // A partial or rival reply is not authority for the local suffix.
        if(q.seq!==before.seq||!sameScene||!same(q.point,before.point)){
          const count=reply.acceptedPoints;
          if(reply.ok&&sameScene&&q.seq===before.seq+1&&request.acceptPrefix===true&&
             Number.isSafeInteger(count)&&count>0&&count<request.points.length&&same(request.points[count-1],q.point)){
            const n=count-1;
            saved=q;steps=[...request.points.slice(n+1),...steps];queuedMotionDistance=distanceAlong(q.point,steps);
            movementFault=null;fault=null;retainedFlight=null;if(steps.length)persistDraft();else outbox.clear();
            onChange('movement-time-synced');return true;
          }
          retireMovementFault();
        }
        return false;
      }
      if(result==='committed'){
        // The original accepted checkpoint cannot rewind the later local
        // view; its genuine remaining tail stays on the current canvas.
        saved=p;
      }else if(prefix){
        const n=uniqueWalkPrefix(request.points,p.point);
        if(n<0){retireMovementFault(true);return false}
        steps=[...request.points.slice(n+1),...steps];saved=p;
        queuedMotionDistance=distanceAlong(p.point,steps);
      }else if(await restore(current,stillCurrent)===false)return false;
      movementFault=null;fault=null;retainedFlight=null;
      if(steps.length)persistDraft();else outbox.clear();
      onChange('movement-time-synced');return true;
    }catch(e){
      if(e?.code==='owner-life-changed')retireMovementFault(true);
      else if(!(e instanceof TypeError)&&![408,429,502,503,504].includes(e?.status))retireMovementFault(true);
      return false;
    }finally{locked=false}
  }
  const canRecoverBuilding=()=>!!buildingFault&&typeof buildingFault.ownedFault==='string'&&fault===buildingFault.ownedFault;
  function captureBuildingIntent(request){
    if(!['enter','exit','level'].includes(request.action))return null;
    // A stale retained candidate is ours to retire, never its replacement
    // fault. A caller cannot install or clear a different owner's state.
    if(buildingFault&&fault!==buildingFault.ownedFault)buildingFault=null;
    try{return {before:saved,request,building:request.action==='enter'?null:lot,
      visible:structuredClone(floor?.pose().visibleUnits??[]),oldFloor:floor,oldLot:lot,
      priorFault:fault,ownedFault:null,negative:null}}
    catch{return null}
  }
  const initialBuildingCurrent=candidate=>buildingFault===null&&fault===candidate.priorFault&&sameBuildingOrigin(candidate);
  const initialBuildingForeground=candidate=>globalThis.document?.hidden!==true&&initialBuildingCurrent(candidate);
  const pendingBuildingCurrent=candidate=>buildingFault===candidate&&fault===candidate.ownedFault&&sameBuildingOrigin(candidate);
  function finishBuildingCommit(candidate,pending,type,reason){
    // The original restore calls this synchronously after checking the
    // exact same owner and adopting its ground: no await may expose a gap.
    // Preserve an unrelated fault or the original location notice.
    if(pending){
      if(buildingFault!==candidate)return false;
      buildingFault=null;
      if(fault!==candidate.ownedFault)return false;
      fault=null;
    }else if(buildingFault!==null||fault!==candidate.priorFault)return false;
    onChange(type,reason);return true;
  }
  async function restoreInitialBuilding(reply,candidate,type,reason){
    if(!initialBuildingForeground(candidate)){
      if(initialBuildingCurrent(candidate))throw Object.assign(Error('building verification deferred'),{code:'building-owner-pending'});
      return false;
    }
    const result=await restore(reply,()=>initialBuildingForeground(candidate),
      ()=>finishBuildingCommit(candidate,false,type,reason));
    if(result!==true&&initialBuildingCurrent(candidate))
      throw Object.assign(Error('building verification deferred'),{code:'building-owner-pending'});
    return result===true;
  }
  function sameBuildingOrigin(candidate){
    const {before,request,oldFloor,oldLot}=candidate;
    try{
      if(saved!==before||request.seq!==before.seq||request.points?.length!==0||
         !sameRevision(request.pin,pin)||!sameRevision(map.pin(),pin)||
         !same(position,before.point)||steps.length||oldFloor!==floor||oldLot!==lot||
         riding()||metro.pose()||nativePending)return false;
      if(request.action==='enter')
        return before.scene==='street'&&!floor&&!lot&&same(street,before.point);
      if(!['exit','level'].includes(request.action)||before.scene!=='indoor'||
         !floor||lot?.id!==before.door)return false;
      const actual=floor.pose();
      return actual.level===before.level&&same([actual.x,actual.y],before.point)&&same(street,lot.point);
    }catch{return false}
  }
  function sameNegativeBuildingHead(before,p){
    return p.seq===before.seq&&p.motionMs===before.motionMs&&p.scene===before.scene&&
      p.district===before.district&&same(p.point,before.point)&&
      (p.scene==='street'||p.door===before.door&&p.level===before.level);
  }
  const buildingMapPending=e=>temporaryMapFailure(e)||[429,500].includes(e?.status);
  const buildingRecoveryPending=(e,owner)=>owner.transient(e)||buildingMapPending(e)||
    ['building-owner-pending','building-map-pending'].includes(e?.code);
  async function readAndRestoreBuilding(candidate,owner,current,commit){
    if(!current())return false;
    const {before,request,visible}=candidate;
    let snapshot;
    if(candidate.negative!=null){
      // A real HTTP owner rejection was already received. Re-read its
      // exact unchanged old scene; never wait for a success sequence or
      // resend that rejected mutation. Refresh actual current access only.
      snapshot=await owner.read();
      const p=reviewed?verifiedMovementRead(snapshot):verified(snapshot);
      if(!snapshot.ok||!snapshot.journey?.ok||snapshot.journey.pose||
         snapshot.parkArrivalPending===true||snapshot.air?.held||snapshot.air?.pose||
         snapshot.link?.held||snapshot.link?.pose||!sameNegativeBuildingHead(before,p))
        throw Error('unconfirmed rejected building scene');
    }else{
      if(!candidate.building&&request.action==='enter'){
        const building=await map.locate(request.door,pin);
        if(!current())return false;
        if(!building||building.id!==request.door)throw Error('unverified building entrance');
        candidate.building=building;
      }
      if(!candidate.building)throw Error('unverified building departure');
      snapshot=await readBuildingSceneReceipt(before,request,candidate.building,visible,()=>{
        if(!current())throw Object.assign(Error('building verification deferred'),{code:'building-owner-pending'});
        return owner.read()
      },reviewed?verifiedMovementRead:verified);
    }
    if(!current())return false;
    try{return await restore(snapshot,current,commit)===true}
    catch(e){
      // The old window may be superseded independently of a valid receipt.
      // Only the *same* current signed scene may be retried; bad digests,
      // invalid floors and changed identities remain hard failures.
      if(current()&&snapshot.locationPending===undefined&&
         (buildingMapPending(e)||e?.message==='actor map window superseded'))
        throw Object.assign(Error('committed building map pending'),{code:'building-map-pending'});
      throw e;
    }
  }
  function retireBuildingFault(candidate){
    if(buildingFault!==candidate)return;
    buildingFault=null;
    if(fault===candidate.ownedFault)fault='建筑位置尚未确认，原位置记录已保留。';
  }
  async function recoverBuildingFault(stillCurrent=()=>true){
    if(!canRecoverBuilding()||locked||sending||!stillCurrent())return false;
    locked=true;
    const candidate=buildingFault;
    const current=()=>stillCurrent()&&globalThis.document?.hidden!==true&&pendingBuildingCurrent(candidate);
    const owner=linkLandingRead(current);
    try{
      if(!pendingBuildingCurrent(candidate)){
        retireBuildingFault(candidate);return false;
      }
      const committed=await readAndRestoreBuilding(candidate,owner,current,()=>finishBuildingCommit(candidate,true,
        candidate.negative!=null?'rejected':'scene',candidate.negative??'verified-recovery'));
      if(!committed&&buildingFault===candidate&&fault!==candidate.ownedFault)retireBuildingFault(candidate);
      return committed;
    }catch(e){
      if(buildingFault===candidate&&(fault!==candidate.ownedFault||
         stillCurrent()&&globalThis.document?.hidden!==true&&
         (!pendingBuildingCurrent(candidate)||!buildingRecoveryPending(e,owner))))retireBuildingFault(candidate);
      return false
    }finally{locked=false}
  }
  async function flush(keepalive=false){
    // Capture the local tail before a closing/hidden tab starts awaiting
    // an already-sent request; no extra reads or writes here.
    if(keepalive)persistMovement();
    if(sending&&!await sending)return false;
    while(steps.length)if(!await write('move',{},keepalive))return false;
    return !fault;
  }
  // The original registered-vehicle owner needs one exact, committed
  // pedestrian entry while its separate permit/identity read is underway.
  // Existing scene locks prevent a competing local move/scene write; they
  // grant neither a vehicle nor a new ground receipt.
  async function holdStreetFoot(timeoutMs=15000){
    if(locked||fault||nativePending||riding()||floor||metro.pose()||metro.pending()||saved.scene!=='street')return null;
    locked=true;
    let retained=false,deadline;
    try{
      const flushed=await Promise.race([flush(),new Promise(resolve=>{deadline=setTimeout(()=>resolve(false),timeoutMs)})]);
      if(!flushed||fault||riding()||floor||metro.pose()||metro.pending()||
        saved.scene!=='street'||!point(saved.point)||!Number.isSafeInteger(saved.seq)||
        sending||steps.length||!same(position,saved.point)||!same(street,saved.point))return null;
      const seq=saved.seq,foot=Object.freeze([...saved.point]);let active=true;
      // This is the exact precondition of a new reviewed native pickup.
      // Even at the same door/ground sequence its next driving interval
      // cannot inherit a previous completed local parking confirmation.
      confirmedLocalPark=null;
      retained=true;
      return Object.freeze({seq,point:foot,
        current:()=>active&&locked&&!fault&&!sending&&!steps.length&&!riding()&&!floor&&!metro.pose()&&!metro.pending()&&
          saved.scene==='street'&&saved.seq===seq&&same(saved.point,foot)&&same(street,foot)&&same(position,foot),
        release(){if(active){active=false;locked=false}}
      });
    }finally{clearTimeout(deadline);if(!retained)locked=false}
  }
  async function transition(action,fields) {
    if(locked||fault||riding()||nativePending&&action!=='handoff')return false;
    const alight=action==='ride'&&fields?.id==='alight';
    if(metro.pending()&&!(alight&&metro.canAlightIntent?.())){
      if(alight)metroRideNotice='正在核对原车次；本次下车未提交。请在原目的站车门仍开启时再操作。';
      return false
    }
    // Bind the actual clicked ride and ground before the awaited flush.
    // A late passive read cannot retarget this gesture to another ride.
    const alightIntent=alight?{before:saved,owner:metro,seq:metro.sequence(),ride:metro.pose()}:null;
    if(action==='handoff'){
      // The optional observed point only compares with a read-only owner
      // result; it is never sent as a position or a parking receipt.
      if(!fields||Object.keys(fields).some(k=>k!=='point'))return false;
      return recoverNativeArrival(fields.point??null);
    }
    locked=true;
    try{
      if(!await flush())return false;
      if(action==='metro'){
        if(saved.scene!=='street'||metro.pose())return false;
        if(!lines.has(fields.lineId)){
          const original=await exchange('metro');
          if(!original?.ok||original.pose||original.seq!==metro.sequence())throw Error('metro owner changed');
          await attachMetro(original)
        }
        // A stale cached helper must not submit an entry that independently
        // adopts a different visit after a rejected request.
        if(typeof metro.enterOwned!=='function'||!metro.groundOwnerGuard?.()){
          fault='地铁入站核对功能需更新，请刷新并重新连接。';return false
        }
        const before=saved,seq=metro.sequence(),ok=await metro.enterOwned(fields);
        if(ok){onChange('scene');return true}
        const error=metro.lastError();
        if(error==='unavailable'){
          const snapshot=await readMetroEntryReceipt(before,seq,fields,()=>exchange('pose'),verified);
          const prepared=await prepareMetro(snapshot.journey);
          if(prepared.metro.sequence()!==seq+1||!prepared.metro.pose())throw Error('unconfirmed metro entrance');
          installMetro(prepared);guide=snapshot.guide??null;onChange('scene');return true
        }
        if(['out-of-date','visit-pending','journey-active','identity-unavailable','stale-response'].includes(error))
          throw Error('unconfirmed metro entrance');
        return false;
      }
      if(action==='ride'){
        metroRideNotice=null;
        if(alightIntent)return await transitionMetroAlight(alightIntent);
        const ok=await metro.act(fields.id,fields.approval);
        if(ok)onChange('train');
        return ok;
      }
      if(action==='landing'){
        const end=metro.pose(),before=saved,seq=metro.sequence();
        if(end?.stage!=='outside')return false;
        // Keep the original street locked even if the transport mirror
        // clears before its combined ground receipt reaches the browser.
        landing=true;
        if(!await world.ensure(...end.point)||!world.ready(...end.point)){
          landing=false;return false
        }
        const accepted=await metro.acknowledge();
        if(!accepted&&metro.lastError()==='identity-unavailable')throw Error('unconfirmed identity');
        const owner=linkLandingRead();
        let result;
        try{result=await readMetroLandingReceipt(before,seq,end,owner.read,verified)}
        catch(e){
          // ACK has already been sent, so later recovery is read-only.
          // An explicit business refusal is not an unknown transport ACK.
          if((owner.transient(e)||e instanceof OrdinaryLandingPending)&&(accepted||metro.lastError()==='unavailable'))
            metroLandingFault={before,seq,end,mirror:metro};
          throw e;
        }
        return await acceptMetroLanding(result);

      }
      return await write(action,fields);
    }catch{
      fault=metroLandingFault?'正在核对地铁出站位置，原行程已保留。':'尚未确认行程。请重新连接以核对当前位置。';
      return false
    }finally{locked=false}
  }
  async function acceptMetroLanding(result,stillCurrent=()=>true){
    // Prepare the authenticated empty/settled metro mirror first, but do
    // not replace the visible mirror until the same ground read is ready.
    const prepared=await prepareMetro(result.journey);
    if(!stillCurrent()||await restore(result,stillCurrent)===false)return false;
    installMetro(prepared);guide=result.guide??null;
    transfers.air=result.air;transfers.link=result.link;
    const recovery=!!metroLandingFault;
    landing=false;metroLandingFault=null;fault=null;onChange('scene',recovery?'verified-recovery':undefined);
    return true
  }
  async function installMetroAlight(snapshot,before,owner,stillCurrent=()=>true){
    const prepared=await prepareMetro(snapshot.journey);
    if(!stillCurrent()||saved!==before||metro!==owner)return false;
    if(prepared.metro.sequence()!==snapshot.journey.seq||prepared.metro.pose()?.stage!=='platform'||
       prepared.metro.pose()?.stationId!==snapshot.journey.pose.stationId)throw Error('unverified alight platform');
    installMetro(prepared);guide=snapshot.guide??null;
    metroAlightFault=null;metroRideNotice=null;fault=null;onChange('train');return true
  }
  async function transitionMetroAlight({before,owner,seq,ride}){
    const current=owner.pose();
    if(saved!==before||metro!==owner||owner.sequence()!==seq||ride?.stage!=='ride'||ride.status!=='ready-to-alight'||
       current?.stage!=='ride'||current.status!=='ready-to-alight'||current.atStop!==ride.atStop||
       !sameMetroAlightProof(current.proof,ride.proof)||!owner.actions().some(a=>a.id==='alight'&&!a.disabled)){
      metroRideNotice='车门状态已经变化。本次未下车，请在原目的站车门开启时再操作。';return false
    }
    if(typeof owner.alightOwned!=='function'||typeof owner.canAlightIntent!=='function'){
      fault=metroRideNotice='地铁下车核对功能需更新，请刷新并重新连接。';return false
    }
    const ok=await owner.alightOwned(),error=owner.lastError();
    if(ok){onChange('train');return true}
    if(error==='alight-not-sent'){
      metroRideNotice='车门状态已经变化。本次下车未提交，请在原目的站车门开启时再操作。';return false
    }
    if(error==='action-unavailable'||error==='paused'){
      // A definitive business refusal is not an unknown write. Keep
      // the same actual vehicle; show exactly why no arrival was claimed.
      metroRideNotice=error==='paused'?'游戏交通时钟暂停，本次下车未获准。':
        '本次下车未获准：原服务器车门窗口或下车条件已变化。仍在原列车，请在目的站车门开启时再操作。';
      try{
        const snapshot=await metroAlightExchange('pose');
        if(metroAlightReceiptState(before,seq,ride,snapshot,reviewed?verifiedMovementRead:verified)!=='waiting')
          throw Error('metro alight owner changed');
        const prepared=await prepareMetro(snapshot.journey);
        if(saved===before&&metro===owner){installMetro(prepared);guide=snapshot.guide??null}
      }catch(e){if(!metroAlightTransient(e))fault='原地铁行程已变化，请重新连接核对当前位置。'}
      return false
    }
    if(error!=='unavailable'&&error!=='stale-response'){
      fault=metroRideNotice='原下车状态未获合法确认，请重新连接核对行程。';return false
    }
    try{
      const {state,snapshot}=await readMetroAlightReceipt(before,seq,ride,()=>metroAlightExchange('pose'),reviewed?verifiedMovementRead:verified);
      if(state==='arrived')return await installMetroAlight(snapshot,before,owner);
      metroAlightFault={before,seq,ride,owner}
    }catch(e){if(metroAlightTransient(e))metroAlightFault={before,seq,ride,owner}}
    fault=metroRideNotice=metroAlightFault?'正在核对下车回执，原列车记录已保留。':
      '原下车状态未获合法确认，请重新连接核对行程。';
    return false
  }
  const canRecoverMetroAlight=()=>!!fault&&!!metroAlightFault;
  async function recoverMetroAlightFault(stillCurrent=()=>true){
    if(!canRecoverMetroAlight()||locked||sending||!stillCurrent())return false;
    locked=true;
    const candidate=metroAlightFault,{before,seq,ride,owner}=candidate;
    const current=()=>stillCurrent()&&metroAlightFault===candidate&&saved===before&&metro===owner;
    try{
      if(!current()||floor||riding())throw Error('original alight no longer current');
      const {state,snapshot}=await readMetroAlightReceipt(before,seq,ride,()=>{
        if(!current())throw Error('alight verification no longer current');
        return metroAlightExchange('pose')
      },reviewed?verifiedMovementRead:verified);
      if(!current()||state==='waiting')return false;
      return await installMetroAlight(snapshot,before,owner,current)
    }catch(e){
      if(stillCurrent()&&!metroAlightTransient(e)){
        metroAlightFault=null;fault='原下车状态尚未核实，请重新连接，原行程已保留。'
      }
      return false
    }finally{locked=false}
  }
  const canRecoverMetroLanding=()=>!!fault&&!!metroLandingFault;
  function retireMetroLandingFault(){
    metroLandingFault=null;
    fault='尚未确认地铁出站位置。请重新连接核对，原行程已保留。';
  }
  async function recoverMetroLandingFault(stillCurrent=()=>true){
    if(!canRecoverMetroLanding()||locked||sending||!stillCurrent())return false;
    locked=true;
    const candidate=metroLandingFault,{before,seq,end,mirror}=candidate,owner=linkLandingRead(stillCurrent);
    try{
      if(saved.seq!==before.seq||!same(saved.point,before.point)||saved.scene!=='street'||
         !landing||metro!==mirror||riding()||floor){
        retireMetroLandingFault();return false
      }
      // The original ACK may already have cleared the local mirror. Only
      // its saved exact exit and the owner dual CAS can release the hold.
      const snapshot=await readMetroLandingReceipt(before,seq,end,owner.read,verified);
      return await acceptMetroLanding(snapshot,()=>stillCurrent()&&metroLandingFault===candidate);
    }catch(e){
      if(stillCurrent()&&!owner.transient(e)&&!(e instanceof OrdinaryLandingPending))retireMetroLandingFault();
      return false
    }finally{locked=false}
  }
  function linkLandingRead(stillCurrent=()=>true){
    let failure=null;
    return {
      read:async()=>{
        if(!stillCurrent())throw Error('arrival verification no longer foreground');
        let result;
        try{result=await automaticPositionRead()}
        catch(e){failure=e;throw e}
        failure=null;
        if(reviewed)verifiedMovementRead(result);
        return result;
      },
      transient:e=>e===failure&&(e instanceof TypeError||e instanceof SyntaxError||[408,429,500,502,503,504].includes(e?.status))
    };
  }
  const canRecoverLinkLanding=()=>!!fault&&!!linkLandingFault;
  function retireLinkLandingFault(){
    linkLandingFault=null;
    fault='尚未确认交通出站位置。请重新连接核对，原行程已保留。';
  }
  function acceptLinkLanding(snapshot,last,response,recovery=false){
    transfers.air=snapshot.air;transfers.link=snapshot.link;guide=snapshot.guide??null;
    // Derived local flag: the same original double CAS, never a new
    // ticket, seat or payment. A normal acknowledgement retains its own
    // original response; a lost one can only use the verified owner read.
    const confirmed=response?.ok?response:{...snapshot.link,recoveredLanding:true,...(last.nextRail?{nextRail:last.nextRail}:{})};
    transfers.link=confirmed;linkWriteUnknown=false;onChange('scene',recovery?'verified-recovery':undefined);return confirmed;
  }
  async function recoverLinkLandingFault(stillCurrent=()=>true){
    if(!canRecoverLinkLanding()||locked||sending||!stillCurrent())return false;
    locked=true;
    const candidate=linkLandingFault,{before,last,response}=candidate,owner=linkLandingRead(stillCurrent);
    try{
      if(saved.seq!==before.seq||!same(saved.point,before.point)||saved.scene!=='street'||
         transfers.link?.seq!==last.seq||riding()!=='link'||floor||metro.pose()){
        retireLinkLandingFault();return false;
      }
      const snapshot=await readLinkLandingReceipt(before,last,owner.read,verified);
      if(!stillCurrent()||linkLandingFault!==candidate||await restore(snapshot,stillCurrent)===false)return false;
      linkLandingFault=null;fault=null;
      acceptLinkLanding(snapshot,last,response,true);
      return true;
    }catch(e){
      if(stillCurrent()&&!owner.transient(e)&&!(e instanceof OrdinaryLandingPending))retireLinkLandingFault();
      return false;
    }finally{locked=false}
  }
  const canRecoverAirLanding=()=>!!fault&&!!airLandingFault;
  function retireAirLandingFault(){
    airLandingFault=null;
    fault='尚未确认航空出站位置。请重新连接核对，原行程已保留。';
  }
  function acceptAirLanding(snapshot,response){
    transfers.air=snapshot.air;transfers.link=snapshot.link;guide=snapshot.guide??null;
    const confirmed=response?.ok?response:{...snapshot.air,recoveredLanding:true};
    const recovery=!!airLandingFault;
    transfers.air=confirmed;airLandingFault=null;fault=null;onChange('scene',recovery?'verified-recovery':undefined);return confirmed;
  }
  async function recoverAirLandingFault(stillCurrent=()=>true){
    if(!canRecoverAirLanding()||locked||sending||!stillCurrent())return false;
    locked=true;
    const candidate=airLandingFault,{before,last,response}=candidate,owner=linkLandingRead(stillCurrent);
    try{
      if(saved.seq!==before.seq||!same(saved.point,before.point)||saved.scene!=='street'||
         transfers.air?.seq!==last.seq||riding()!=='air'||floor||metro.pose()||!civilianAirExit(last)){
        retireAirLandingFault();return false;
      }
      const snapshot=await readAirPassengerLanding(before,last,owner.read,verified);
      if(!stillCurrent()||airLandingFault!==candidate||await restore(snapshot,stillCurrent)===false)return false;
      acceptAirLanding(snapshot,response);return true;
    }catch(e){
      if(stillCurrent()&&!owner.transient(e)&&!(e instanceof OrdinaryLandingPending))retireAirLandingFault();
      return false;
    }finally{locked=false}
  }
  // The mode has an independent sequence. A pending write may have
  // committed even on a disconnect. Only a fresh read can resolve it.
  const linkLookups=new Set(['inspect','plan','nearby','railPlan']);
  async function travel(mode,fields=null){
    if(!Object.hasOwn(transfers,mode)||!transfers[mode]||locked||fault||
       riding()&&riding()!==mode||floor||metro.pose()||
       mode==='link'&&linkWriteUnknown&&fields)return null;
    locked=true;
    const last=transfers[mode];
    const lookup=mode==='link'&&linkLookups.has(fields?.id);
    try{
      if(!await flush())return null;
      // A locally projected exit frame is not the authoritative owner
      // endpoint. Older cached hosts may still ask prematurely; retain
      // the original visit and allow their ordinary read before any ACK.
      if(mode==='link'&&fields?.id==='ack'&&last.pose?.stage!=='outside')
        return {ok:false,notice:'正在核对原出站位置，请稍后继续。'};
      const request=fields?{...fields,seq:last.seq}:null;
      if(mode==='link'&&fields?.id==='ack'&&last.pose?.stage==='outside'&&(!last.model?.visit?.legacy||capturedLegacyExit(last))){
        // One original write. Both the normal reply and a lost reply must
        // bind the same completed street foot before releasing journey UI.
        let response=null,notCommitted=false;
        try{response=await exchange(mode,request)}catch(e){
          if(e?.status===401||e?.status===403||e?.status&&e.status<500&&e.status!==409)throw e;
          notCommitted=e?.landingNotCommitted===true&&ordinaryLinkVisit(last)&&!last.pose.cancelled&&
            ['bus','tram','ferry'].includes(last.model.leg.mode)&&!!last.receipt?.id;
        }
        if(response){
          expectRevision(response.pin,pin);
          if(!response.ok&&response.reason!=='stale-visit')return response;
          if(response.ok&&(!response.settled||response.seq!==last.seq+1))
            throw Error('unconfirmed link acknowledgement');
        }
        const before=saved,owner=linkLandingRead();
        try{
          const snapshot=await readLinkLandingReceipt(before,last,owner.read,verified);
          await restore(snapshot);
          return acceptLinkLanding(snapshot,last,response);
        }catch(e){
          // Only the original acknowledgement was sent; after an actual
          // read/transport outage retain its exact old owner and endpoint
          // for an explicit read-only retry. No new ACK, fare or trip.
          if(owner.transient(e)||e instanceof OrdinaryLandingPending)linkLandingFault={before,last,response,notCommitted};
          throw e;
        }
      }
      if(mode==='air'&&fields?.id==='ack'&&civilianAirExit(last)){
        let response=null,notCommitted=false;
        try{response=await exchange(mode,request)}catch(e){
          if(e?.status===401||e?.status===403||e?.status&&e.status<500&&e.status!==409)throw e;
          notCommitted=e?.landingNotCommitted===true&&last.itinerary?.stage==='aboard'&&last.itinerary.role===null;
        }
        if(response){
          expectRevision(response.pin,pin);
          if(!response.ok&&response.reason!=='out-of-date')return response;
          if(response.ok&&(!response.settled||response.seq!==last.seq+1))
            throw Error('unconfirmed air acknowledgement');
        }
        const before=saved,owner=linkLandingRead();
        try{
          const snapshot=await readAirPassengerLanding(before,last,owner.read,verified);
          await restore(snapshot);
          return acceptAirLanding(snapshot,response);
        }catch(e){
          // One original civilian ACK; read-only recheck requires the
          // same actual airport endpoint and both original CAS receipts.
          if(owner.transient(e)||e instanceof OrdinaryLandingPending)airLandingFault={before,last,response,notCommitted};
          throw e;
        }
      }
      let response;
      try{response=await exchange(mode,request)}catch(error){
        // These consultations use POST to carry fields, but the journey
        // host reads them without committing a visit, fare or ground move.
        if(!reviewed||!lookup||![502,503,504].includes(error?.status))throw error;
        await new Promise(resolve=>setTimeout(resolve,400));
        response=await exchange(mode,request);
      }
      expectRevision(response.pin,pin);
      if(!Number.isSafeInteger(response.seq)||response.seq<last.seq||
          response.ok&&response.nowMs<last.nowMs)throw Error('invalid journey');
      if(!response.ok)return response;
      if(mode==='link'&&(request?.id==='wait'||request?.id==='waitRail')&&
         response.seq===last.seq+1&&typeof guide==='string'&&response.reachedGuide===guide&&
         response.model?.leg?.siteId===guide)guide=null;
      if(mode==='link'&&!request&&linkWriteUnknown&&(!last.pose||ordinaryLinkVisit(last))){
        // A delayed link GET can describe a real but already obsolete
        // visit if another same-role page commits ground before its reply.
        // Prove the held original street foot in the authenticated combined
        // read, not merely the independent transport mirror.
        if(response.held)return response;
        const snapshot=await exchange('pose'),p=verified(snapshot),link=snapshot.link;
        if(!snapshot.ok||!snapshot.journey?.ok||snapshot.journey.pose||
           snapshot.parkArrivalPending===true||inTransit(snapshot.air)||
           p.scene!=='street'||!link?.ok||link.held&&!link.pose||
           link.seq!==response.seq||link.nowMs<last.nowMs||
           !!link.pose!==!!response.pose)throw Error('unconfirmed transport position');
        expectRevision(link.pin,pin);
        if(last.pose){
          // Only one uncertain write was sent by this tab. An independently
          // completed or replaced visit requires a normal owner reconnect;
          // never call it our arrival or copy a different page's position.
          if(!link.pose||link.seq>last.seq+1||!sameOrdinaryVisit(last,link)){
            fault='原交通行程已在其他页面改变，请重新连接核对当前位置。';
            return null
          }
          if(!sameOrdinaryVisit(response,link)||
             !sameOrdinaryReceipt(response.receipt,link.receipt)||
             last.receipt&&!sameOrdinaryReceipt(last.receipt,link.receipt)||
             link.receipt&&link.model.visit.runId!==link.receipt.runId)
            throw Error('unconfirmed transport receipt');
        }
        if(p.seq!==saved.seq||!same(p.point,saved.point))throw Error('unconfirmed waiting position');
        transfers.link=link;guide=snapshot.guide??null;linkWriteUnknown=false;
        return link
      }
      // A street-side idle lookup is not a transit entry. A different
      // page may have begun a real ordinary visit, or already completed one
      // and returned to an empty mirror with a newer ground sequence.
      if(!request&&!inTransit(last)){
        const changed=()=>{fault='原交通行程或位置已在其他页面改变，请重新连接核对当前位置。';return null};
        if(mode==='link'&&ordinaryLinkVisit(response)||mode==='air'&&
           response.pose?.kind==='air'&&response.itinerary?.kind==='air'&&!response.itinerary.role)
          return changed();
        // Unchanged idle polls need no second lookup. A new empty sequence
        // can also be a benign nonmovement change and must not be guessed.
        if(!inTransit(response)&&response.seq>last.seq){
          try{
            const snapshot=await exchange('pose'),p=verified(snapshot),current=snapshot[mode];
            if(!snapshot.ok||!snapshot.journey?.ok||snapshot.journey.pose||snapshot.parkArrivalPending===true||
               inTransit(snapshot.air)||inTransit(snapshot.link)||p.scene!=='street'||p.seq!==saved.seq||
               !same(p.point,saved.point)||!current?.ok||current.seq!==response.seq||
               !Number.isSafeInteger(current.nowMs)||current.nowMs<last.nowMs)
              return changed();
            expectRevision(current.pin,pin);transfers[mode]=current;guide=snapshot.guide??null;return current
          }catch{return changed()}
        }
      }
      // An independently read *active* visit can also be new, if another
      // page ended the old one and started again. Keep the original visit
      // instead of mixing its ground with another journey's itinerary.
      if(!request&&response.pose){
        const changed=()=>{fault='原交通行程已在其他页面改变，请重新连接核对当前位置。';return null};
        if(mode==='link'&&ordinaryLinkVisit(last)){
          if(!sameOrdinaryVisit(last,response)||last.receipt&&!sameOrdinaryReceipt(last.receipt,response.receipt))return changed();
          // A genuine later stage may be delayed until another page has
          // already acknowledged this same trip and changed the ground.
          // Only a sequence advance needs the combined owner snapshot;
          // ordinary time projection at the same seq never adds a read.
          if(response.seq>last.seq){
            try{
              const snapshot=await exchange('pose'),p=verified(snapshot),link=snapshot.link;
              if(!snapshot.ok||!snapshot.journey?.ok||snapshot.journey.pose||snapshot.parkArrivalPending===true||
                 inTransit(snapshot.air)||p.scene!=='street'||p.seq!==saved.seq||!same(p.point,saved.point)||
                 !link?.ok||link.seq!==response.seq||!Number.isSafeInteger(link.nowMs)||link.nowMs<response.nowMs||
                 !sameOrdinaryVisit(last,link)||!sameOrdinaryVisit(response,link)||
                 !sameOrdinaryReceipt(response.receipt,link.receipt)||
                 last.receipt&&!sameOrdinaryReceipt(last.receipt,link.receipt)||
                 link.receipt&&link.model.visit.runId!==link.receipt.runId)return changed();
              expectRevision(link.pin,pin);transfers.link=link;guide=snapshot.guide??null;return link
            }catch{return changed()}
          }
        }
        if(mode==='link'&&capturedLegacyLink(last)){
          // The original bridge does not expose its private boarding ID.
          // Only its same captured visit may progress; a new sequence also
          // needs the current combined ground, not a standalone mirror.
          if(!sameCapturedLegacyVisit(last,response)||response.seq>last.seq+1)return changed();
          if(response.seq>last.seq){
            try{
              const snapshot=await exchange('pose'),p=verified(snapshot),link=snapshot.link;
              if(!snapshot.ok||!snapshot.journey?.ok||snapshot.journey.pose||snapshot.parkArrivalPending===true||
                 inTransit(snapshot.air)||p.scene!=='street'||p.seq!==saved.seq||!same(p.point,saved.point)||
                 !link?.ok||link.seq!==response.seq||!Number.isSafeInteger(link.nowMs)||link.nowMs<response.nowMs||
                 !sameCapturedLegacyVisit(last,link)||!sameCapturedLegacyVisit(response,link)||
                 link.model.visit.exitMs!==response.model.visit.exitMs)return changed();
              expectRevision(link.pin,pin);transfers.link=link;guide=snapshot.guide??null;return link
            }catch{return changed()}
          }
        }
        if(mode==='air'&&last.pose?.kind==='air'&&last.itinerary?.kind==='air'&&!last.itinerary.role){
          const civilian=r=>r?.pose?.kind==='air'&&r.itinerary?.kind==='air'&&!r.itinerary.role&&r.itinerary.from===last.itinerary.from;
          if(!civilian(response))return changed();
          // Ordinary time-projected updates retain the same sequence.
          // The first outside frame is exceptional: it authorizes ACK,
          // even without a sequence advance. A delayed independent GET
          // can otherwise revive a visit another page already completed.
          const firstOutside=civilianAirExit(response)&&last.pose.stage!=='outside';
          if(response.seq>last.seq||firstOutside){
            let snapshot;
            try{snapshot=await exchange('pose')}catch(e){
              if(firstOutside&&(e?.status>=500||e instanceof TypeError))return null;
              return changed()
            }
            try{
              const p=verified(snapshot),air=snapshot.air;
              if(!snapshot.ok||!snapshot.journey?.ok||snapshot.journey.pose||snapshot.parkArrivalPending===true||
                 inTransit(snapshot.link)||p.scene!=='street'||p.seq!==saved.seq||!same(p.point,saved.point)||
                 !air?.ok||air.held&&!air.pose||!civilian(air)||air.seq!==response.seq||
                 !Number.isSafeInteger(air.nowMs)||air.nowMs<response.nowMs||
                 firstOutside&&(!civilianAirExit(air)||!same(air.pose.point,response.pose.point))||
                 !['kind','from','stage','role','runId','at','seat','transferAt','revision'].every(k=>air.itinerary[k]===response.itinerary[k]))
                return changed();
              expectRevision(air.pin,pin);transfers.air=air;guide=snapshot.guide??null;return air
            }catch{return changed()}
          }
        }
      }
      // A normal independent journey read cannot acknowledge another
      // page's completed civilian trip or install its later ground. This
      // tab's own ACK and the combined ground receipt are handled above.
      // Preserve the old active mirror until an ordinary owner reconnect.
      if(!request&&!inTransit(response)&&
         (mode==='link'&&(ordinaryLinkVisit(last)||capturedLegacyLink(last))||
          mode==='air'&&last.pose?.kind==='air'&&last.itinerary?.kind==='air'&&!last.itinerary.role)){
        fault='原交通行程已在其他页面结束，请重新连接核对当前位置。';return null
      }
      if(response.settled||inTransit(last)&&!inTransit(response)){
        const snapshot=await exchange('pose');
        const p=verified(snapshot);
        if(!snapshot.ok||!snapshot.journey?.ok||snapshot.journey.pose||p.scene!=='street'||
           snapshot[mode]?.seq!==response.seq||inTransit(snapshot.air)||inTransit(snapshot.link))
          throw Error('unconfirmed arrival');
        await restore(snapshot);
        transfers.air=snapshot.air;transfers.link=snapshot.link;
        guide=snapshot.guide??null;
        transfers[mode]=response;
        onChange('scene');
      }else transfers[mode]=response;
      if(mode==='link'&&!request&&!response.held)linkWriteUnknown=false;
      return response;
    }catch(error){
      // A lookup never requests a move. A failed write must not let a
      // pedestrian walk away until the committed pose is re-read.
      if(fields&&!linkLookups.has(fields.id)){
        transfers[mode]={...last,held:true};if(mode==='link')linkWriteUnknown=true;
      }
      if(lookup&&(error instanceof TypeError||[408,429,502,503,504].includes(error?.status)))
        return {ok:false,notice:'暂时无法查询公共交通，请重试。'};
      if(fields?.id==='ack'&&(mode==='link'&&last.pose?.stage==='outside'&&(!last.model?.visit?.legacy||capturedLegacyExit(last))||
         mode==='air'&&civilianAirExit(last)))
        fault=airLandingFault?.notCommitted||linkLandingFault?.notCommitted?
          '本次出站尚未提交，正在核对原行程。':
          airLandingFault?'正在核对航站楼出口位置，原行程已保留。':linkLandingFault?'正在核对下车位置，原行程已保留。':'尚未确认交通出站位置。请重新连接核对，原行程已保留。';
      return null;
    }finally{locked=false}
  }
  const timingOwnerCheck=()=>movementFault?.autoTimeAt!==undefined;
  const timingAutomaticPending=()=>timingOwnerCheck()&&!!movementFault;
  let autoOwnerRead=null,autoOwnerReadAt=0,autoOwnerReadFailures=0;
  function advance(now,stillCurrent){
    if(fault){
      const c=movementFault,t=performance.now();
      if(c&&autoOwnerRead!==c&&!locked&&!sending&&t>=Math.max(autoOwnerReadAt,c.autoTimeAt??0,c.pauseNextAt??0)&&stillCurrent?.()){
        autoOwnerRead=c;
        // Repeated fresh reads are bounded by backoff. Never replay an
        // unknown POST. Existing exact negative-owner retry rules remain.
        void recoverMovementFault(stillCurrent,true).then(ok=>{
          autoOwnerReadFailures=ok?0:Math.min(5,autoOwnerReadFailures+1);
        }).catch(()=>{autoOwnerReadFailures=Math.min(5,autoOwnerReadFailures+1)}).finally(()=>{
          autoOwnerRead=null;autoOwnerReadAt=performance.now()+Math.min(8000,250*2**autoOwnerReadFailures);
        });
      }
      return;
    }
    autoOwnerReadFailures=0;
    const p=metro.step();
    if(p){
      if(p.stage==='outside'&&!locked)void transition('landing');
      return;
    }
    if(!locked&&!sending&&!paceReading&&(!pacedDrain||performance.now()>=paceNotBefore)&&steps.length&&
       (now-lastSave>=500||steps.length>=160||movementBackpressure())){
      // One checkpoint per heartbeat. flush() drains on purpose before a
      // transition or page exit; chasing new animation frames here turns a
      // 500ms heartbeat into one write per network round trip.
      lastSave=now;void write('move');
    }
  }
  let streetWindowRetry=null;
  function retireOrdinaryWindow(attempt){
    if(attempt?.ownerToken&&!locked&&!nativePending&&!riding()&&!floor&&!metro.pose()&&!metro.pending())
      world.supersedeWindow?.(attempt.ownerToken);
  }
  function ready(x,y) {
    if(!world.ready(x,y)){
      // An ordinary signed map download outage must not permanently
      // break movement when the same legitimate window is still needed.
      // No coordinate is accepted until the original digest is verified.
      const key=districtWindow(x,y).join('|');
      const windowPin=map.pin();
      if(streetWindowRetry?.key!==key||!sameRevision(streetWindowRetry.pin,windowPin)){
        retireOrdinaryWindow(streetWindowRetry);
        streetWindowRetry={key,pin:windowPin,attempts:0,nextAt:0,offline:false};
      }
      const attempt=streetWindowRetry;
      // Keep the verified scene and original foot. A returning network
      // can wake this same window, never one since replaced by a new goal.
      const offline=globalThis.navigator?.onLine===false;
      if(attempt.offline&&!offline)attempt.nextAt=0;
      attempt.offline=offline;
      if(!offline&&!world.busy()&&(!fault||localMovementAllowed())&&performance.now()>=attempt.nextAt){
        attempt.attempts++;
        const job=world.ensure(x,y);
        attempt.ownerToken=world.windowOwnerToken?.()??null;
        void job.then(ok=>{
          if(streetWindowRetry!==attempt||!sameRevision(attempt.pin,map.pin()))return;
          streetWindowRetry=null;if(ok)onChange('district')
        }).catch(e=>{
          if(streetWindowRetry!==attempt||!sameRevision(attempt.pin,map.pin()))return;
          // Map payload verification is separate from the original actor
          // receipt. An invalid digest/authorization never admits new
          // geometry, but also cannot turn the already proved same-life
          // street into a global movement fault. Slow harder failures,
          // retry only the same desired window/verified reader, and let
          // a genuine identity/session rejection retain its original guard.
          const transient=temporaryMapFailure(e)||e?.mapStartupMissing===true||[429,500].includes(e?.status);
          const delay=750*2**Math.min(attempt.attempts-1,7);
          attempt.nextAt=performance.now()+Math.min(transient?30000:60000,transient?delay:Math.max(5000,delay));
        });
      }
      return false;
    }
    retireOrdinaryWindow(streetWindowRetry);streetWindowRetry=null;
    // A genuine return to the current resident scene supersedes an
    // obsolete walking-window request, but never an in-flight owner
    // placement or locked transition loading its own confirmed target.
    if(world.busy()&&!locked&&!sending&&!fault)void world.ensure(x,y)
      .catch(()=>{/* A stale window read cannot fault the current verified street. */});
    return true;
  }
  return Object.freeze({
    pin,map,world,scope,advance,ready,flush,mark,movementBackpressure,localMovementAllowed,timingAutomaticPending,timingOwnerCheck,holdStreetFoot,transition,search,destination,directions,bookmark,confirm,confirmRegisteredPark,recoverNativeArrival,beginNativeArrival,nativeArrivalVisual,nativeArrivalCanWalk,nativeArrivalStored:()=>nativeStored,nativeArrivalNotice:()=>{const q=nativePending;return q?{...q,point:q.point&&[...q.point],base:[...q.base],get tail(){return (q.tail??[]).map(p=>[...p])}}:null},nativeHandoffGuard:2,nativeArrivalViewGuard:1,canRecoverMovement,recoverMovementFault,canRecoverBuilding,recoverBuildingFault,canRecoverLinkLanding,recoverLinkLandingFault,canRecoverMetroLanding,recoverMetroLandingFault,canRecoverMetroAlight,recoverMetroAlightFault,metroRideNotice:()=>metroRideNotice,canRecoverAirLanding,recoverAirLandingFault,guide:()=>guide,
    travel,linkRecoveryPending:()=>linkWriteUnknown,journey:kind=>transfers[kind],
    async claimWage(receipt){
      if(locked||fault||!await flush())return false;
      const q=await exchange('metro',{id:'claim',receipt});
      if(!q.ok)return false;
      expectRevision(q.pin,pin);return true;
    },
    population:(mode,signal)=>exchange('crowd',{mode},false,signal),
    async statement(lineId=null){
      const q=await exchange('metro',{id:'statement',lineId});
      if(!q?.ok)return null;
      expectRevision(q.pin,pin);return q.detail;
    },
    listen(fn){onChange=fn},
    fault:()=>fault,locked:()=>locked||!!fault,saved:()=>saved,street:()=>[...street],locationNotice:()=>locationNotice?.text??null,historicPendingNotice:()=>historicNotice,
    floor:()=>floor,lot:()=>lot,metro:()=>metro,scene:()=>(landing||metro.pose())?'metro':floor?'floor':riding()??'street'
  });
}
