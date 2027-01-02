// Only the original authenticated scene owner calls this adapter. The child
// manifest has been checked against the active release. Its stationReview
// certifies the exact parent and preservation of the remaining timetables,
// station approaches, passages and buildings. It grants no trip or access.
import {expectRevision,requirePin} from '../../../../site/city2d-map-contract.js';
import {guideDestination} from '../../../../site/city2d-rebuild-native.js';
import {isPassage} from '../../../../site/city2d-rebuild-passage.js';
import {sameRecord as same} from '../json-equal.mjs';
import {createMetroHost} from '../metro-host.mjs';
import {rebindMetroVisit} from '../metro-revision.mjs';
import {streetRevision} from './journey-footing.mjs';

const check=ok=>{if(!ok)throw Error('unverified journey revision')};
const seq=n=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER;
async function digest(text){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
function valid(data,key,pin){
 check(data?.format==='xl-owner-scene-v1'&&data.scope===key&&same(data.pin,pin)&&
   same(data.ground?.pose?.pin,pin)&&same(data.transit?.pin,pin)&&
   seq(data.ground.pose.seq)&&seq(data.transit.seq)&&
   (data.guide===null||typeof data.guide==='string'));
}

// Read both versions in a single observation. The parent key is the original
// private life hash. It is never changed, retired or copied to a new user.
const read=`SELECT p.revision previous,p.seq previousSeq,p.state_json previousState,
 c.revision currentRevision,c.seq currentSeq,c.state_json currentState
 FROM (SELECT 1) seed
 LEFT JOIN world63_map_journeys_v1 p ON p.scope=?1
 LEFT JOIN world63_map_journeys_v1 c ON c.scope=?2`;
const table='world63_map_journeys_v1';
// Immutable verified public lineage of the actual R1260 national map.
// The first parent has no stationReview; the live signed map names it as
// its exact parent. Unknown lineage is never a new-life initialization.
const signedRootPin=Object.freeze({"world":"YD","major":1,"minor":0,"frame":"XL-KM-SE-1","unitsPerMetre":24,"revision":"xl-map-02-abaac880d253f4eb34be3271","manifestDigest":"83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee"});
const signedR1260Pin=Object.freeze({"world":"YD","major":1,"minor":0,"frame":"XL-KM-SE-1","unitsPerMetre":24,"revision":"xl-map-02-05f56dbbb7a3b6f9ac5af2f9","manifestDigest":"306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27"});
function parentLineage(parent){
 if(same(parent,signedR1260Pin))return signedRootPin;
 check(same(parent,signedRootPin));
 return null;
}
const readWithAncestor=read.replace('c.state_json currentState',
 'c.state_json currentState, a.revision ancestorRevision,a.seq ancestorSeq,a.state_json ancestorState')+
 ' LEFT JOIN world63_map_journeys_v1 a ON a.scope=?3';
// Recheck the exact source row, including absence, in the same SQL statement
// as the child compare-and-swap. A concurrent parent write during cutover or
// a subsequent rollback cannot silently overwrite either branch.
function prepared(ownerGuard,lineage=false){
 const guard=`EXISTS(${ownerGuard}) AND
 ((?12=0 AND NOT EXISTS(SELECT 1 FROM ${table} WHERE scope=?9)) OR
  (?12>0 AND EXISTS(SELECT 1 FROM ${table} WHERE scope=?9 AND revision=?10 AND seq=?12 AND state_json=?11)))`+
 (lineage?` AND ((?21=0 AND NOT EXISTS(SELECT 1 FROM ${table} WHERE scope=?18)) OR
  (?21>0 AND EXISTS(SELECT 1 FROM ${table} WHERE scope=?18 AND revision=?19 AND seq=?21 AND state_json=?20)))`:'');
 const head=`scope=?13 AND revision=?14 AND seq=?15 AND state_json=?16 AND ${guard}`;
 const insert=`INSERT INTO ${table}(scope,revision,seq,state_json)
   SELECT ?13,?14,?12+1,?15 WHERE ${guard}
   AND (?16=0 OR NOT EXISTS(SELECT 1 FROM society_presence WHERE actor=?1 AND coalesce(vehicle,0)<>0))
   ON CONFLICT(scope) DO NOTHING RETURNING seq`;
 return {
  confirm:`SELECT seq FROM ${table} WHERE ${head}`,
  insert,
  update:`UPDATE ${table} SET seq=seq+1,state_json=?17 WHERE ${head} RETURNING seq`
 };
}

async function resume(view,parent,pin,actor,ground,transit){
 const {saved,clock}=transit;
 if(saved===null)return {...transit,pin,seq:transit.seq===0?0:transit.seq+1};
 const {point,district}=ground.pose;
 check(saved&&ground.pose.scene==='street'&&view.districtAt(...point)===district);
 const area=await view.district(district,pin);
 const passage=isPassage(saved.lineId);
 const line=passage?area.passages?.find(p=>p.id===saved.lineId):
  view.lineDistrict(saved.lineId)===district&&area.metro?.lines.find(l=>l.id===saved.lineId);
 check(line&&line.district===district);
 const resolveLine=id=>view.lineDistrict(id)===district?area.metro?.lines.find(l=>l.id===id):null;
 const start=transit.anchor?resolveLine(transit.anchor.lineId):line;
 check(start&&start.district===district);
 const entrances=passage?line.ends:start.stations.flatMap(s=>[s,...(s.exits??[])]);
 const from=transit.anchor?.exitId??(passage?saved.stationId:saved.proof?.kind==='enter'?saved.proof.exitId:null);
 check(entrances.some(s=>(!from||s.id===from)&&Math.hypot(s.point[0]-point[0],s.point[1]-point[1])<=16));

 // First reconstruct the old owner's exact receipt at its saved clock. Then
 // rebind through the original transport verifier without issuing an enter,
 // wait, board, exit or acknowledgement. The live clock is sampled later by
 // createOwnerScene, just as for a cold worker on the same revision.
 const previous=createMetroHost({pin:parent,clock:()=>clock,resolveLine:id=>id===line.id?line:resolveLine(id)});
 await previous.restore(actor,transit,point);
 check(same(previous.checkpoint(actor),transit));
 const {visit,exit}=await rebindMetroVisit({source:saved,lines:[line],previous:parent,current:pin,
   row:{clock},livePin:()=>pin,resolveLine});
 const next=visit.save()??exit;
 check(next&&same(next,{...saved,proof:{...saved.proof,revision:pin.revision,manifestDigest:pin.manifestDigest}}));
 return {...transit,pin,seq:transit.seq+1,saved:next};
}

// The only absent-parent insert consumers are the original private
// first-position owners. A child row with no ancestors must remember
// that initial native CAS; ordinary future saves need no old presence
// heartbeat or original motion re-read.
const firstSourceKinds=new Set(['formal-motion','legacy-presence','enrolled-birth']);
const exactKeys=(value,keys)=>value&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
function validFirstSource(marker){
 return exactKeys(marker,['kind','digest'])&&firstSourceKinds.has(marker.kind)&&
  typeof marker.digest==='string'&&/^[a-f0-9]{64}$/.test(marker.digest);
}
async function firstSourceCheckpoint(kind,ownerArgs,journey,key,priorKey,child,origin){
 if(!firstSourceKinds.has(kind)||ownerArgs.length!==8)return null;
 let proof;
 try{proof=JSON.parse(ownerArgs[1])}catch{return null}
 const field=kind==='formal-motion'?'formalMotion':kind==='enrolled-birth'?'birthProof':'seen';
 if(!exactKeys(proof,['revision','point',field])||!seq(proof.revision)||
  !Array.isArray(proof.point)||proof.point.length!==2||
  !proof.point.every(n=>Number.isSafeInteger(n)&&n>=0)||
  (kind==='legacy-presence'?!seq(proof.seen):typeof proof[field]!=='string'||!proof[field]))return null;
 const pose=journey?.ground?.pose;
 if(pose?.scene!=='street'||pose.seq!==1||!same(pose.point,proof.point)||journey.transit?.saved!==null||
  journey.transit.seq!==0||journey.guide!==null||journey.air||journey.link||journey.metroMeter)return null;
 // This digest never leaves the original private journal. Its only
 // writer is the selected original first-source SQL CAS below.
 return {...origin,firstSource:{kind,digest:await digest(JSON.stringify(
  ['world63-map-first-native-source-v1',kind,key,priorKey,child,origin,ownerArgs,pose.point]))}};
}

export function journeyRevision(view,ownerGuard,onHold=code=>console.warn('national journey preserved',code),original,initialKind=null){
 check(initialKind===null||firstSourceKinds.has(initialKind));
 const review=view.manifest?.stationReview;
 if(review===undefined)return null;
 const pin=requirePin(view.pin),parent=requirePin(review?.parent);
 check(pin.revision!==parent.revision&&pin.manifestDigest!==parent.manifestDigest&&Array.isArray(review.retired));
 const lineage=parentLineage(parent);
 const retired=new Set(review.retired),added=new Set();
 check(retired.size===review.retired.length&&Array.isArray(review.through??[]));
 for(const {id,district} of review.crossTown??[]){
  check(typeof id==='string'&&id.startsWith('xlr-through-')&&!added.has(id)&&
   typeof district==='string'&&view.lineDistrict(id)===district);
  added.add(id);
 }
 for(const {id,district,members} of review.through??[]){
  check(typeof id==='string'&&id.startsWith('xlr-through-')&&!added.has(id)&&typeof district==='string'&&
   view.lineDistrict(id)===district&&Array.isArray(members));
  added.add(id);
  // A new corridor may have no predecessors. A superseded timetable is
  // never a boarding authority on its successor, even with the same doors.
  for(const member of members){
   check(!retired.has(member)&&typeof member==='string'&&member.startsWith('xlr-'));
   retired.add(member);
  }
 }
 for(const id of retired)check(typeof id==='string'&&/^xl[umtr]-[a-z0-9-]+$/.test(id)&&!view.lineDistrict(id));
 const sql=prepared(ownerGuard,!!lineage);
 const project=streetRevision(view,review,original);
 function hold(code){
  // Stable operational category only. Never log a life key or location.
  onHold(code);
  throw Error('journey held for revision review');
 }
 return async function open({db,key,subject,vehicle}){
  const child=await digest(JSON.stringify(['world63-map-child-v1',key,parent.revision,parent.manifestDigest,
   pin.revision,pin.manifestDigest]));
  const priorKey=lineage?await digest(JSON.stringify(['world63-map-child-v1',key,lineage.revision,lineage.manifestDigest,
   parent.revision,parent.manifestDigest])):key;
  check(child!==key&&child!==priorKey);
  const pair=await db.prepare(lineage?readWithAncestor:read).bind(...(lineage?[priorKey,child,key]:[priorKey,child])).first();
  const prior=pair.previousSeq??0,current=pair.currentSeq??0;
  check(seq(prior)&&seq(current)&&(!prior||pair.previous===parent.revision)&&
   (!current||pair.currentRevision===pin.revision));
  // For a second child, the exact parent record MUST exist and still
  // descend from the original root snapshot. A missing current parent
  // is not evidence of an initial location or an unused life key.
  let ancestor=0;
  if(lineage){
   ancestor=pair.ancestorSeq??0;
   check(seq(ancestor)&&(!ancestor||pair.ancestorRevision===lineage.revision)&&
    (ancestor>0?typeof pair.ancestorState==='string':pair.ancestorState==null));
   if(!prior){
    // Real absence at both original generations, not a malformed zero
    // row. Existing older accepted positions cannot be skipped.
    if(ancestor||pair.ancestorRevision!=null||pair.previous!=null||
      pair.previousSeq!=null||pair.previousState!=null)hold('unverified-parent-scope');
   }else{
    if(ancestor)valid(JSON.parse(pair.ancestorState),key,lineage);
    const previous=JSON.parse(pair.previousState);
    valid(previous,priorKey,parent);
    const checkpoint={pin:lineage,seq:ancestor,digest:ancestor?await digest(pair.ancestorState):null};
    if(prior<=ancestor||!same(previous.parentCheckpoint,checkpoint))hold('ancestor-progress-changed');
   }
  }
  function appendAncestor(args){
   if(!lineage)return;
   if(args.length===16)args.push(null);
   check(args.length===17);
   args.push(key,lineage.revision,pair.ancestorState,ancestor);
  }
  let origin={pin:parent,seq:prior,digest:prior?await digest(pair.previousState):null};
  const absentLineage=!!lineage&&!prior;
  const requiresOriginalFirst=absentLineage&&!current;
  if(requiresOriginalFirst&&(pair.currentRevision!=null||pair.currentSeq!=null||pair.currentState!=null))
   hold('unverified-child-scope');
  let data=null,moved=false;
  if(current){
   const {parentCheckpoint,...record}=JSON.parse(pair.currentState);
   if(absentLineage){
    // The original owner must have committed an explicit first-source
    // checkpoint when both ancestors were absent. This is not a fresh
    // placement, and subsequent saves retain it unchanged.
    if(!validFirstSource(parentCheckpoint?.firstSource))hold('unverified-first-source');
    origin={...origin,firstSource:parentCheckpoint.firstSource};
   }
   if(current<=prior||!same(parentCheckpoint,origin))hold('parent-progress-changed');
   valid(record,child,pin);
   data=record;
  }else if(prior){
   const source=JSON.parse(pair.previousState);
   valid(source,priorKey,parent);
   const {saved,anchor}=source.transit;
   if([saved?.lineId,saved?.proof?.fromLineId,anchor?.lineId].some(id=>retired.has(id)))hold('retired-line-pending');
   if(source.guide!==null&&(retired.has(source.guide)||!await guideDestination(view,source.guide,pin)))
    hold('unresolved-guide');
   let transit;
   try{transit=await resume(view,parent,pin,subject,source.ground,source.transit)}
   catch{hold('unverified-parent-trip')}
   const {pose}=source.ground;
   const point=pose.point;
   let sourceLocation=source.ground.sourceLocation;
   if(pose.scene==='street'&&transit.saved===null){
    const ordinary=!vehicle&&!source.air?.trip&&!source.link?.trip;
    if(ordinary){
     // Never substitute the projection for an accepted parent coordinate.
     // Its result is compatibility information only. An incompatible map
     // must be deferred by the release owner, not by stopping the walker.
     // Keep the old exact (including fractional) point and its provenance.
     let compatible=false;
     try{compatible=view.districtAt(...point)===pose.district&&same(await project(pose),point)}
     catch{}
     if(!compatible)sourceLocation??={pin:pose.pin,district:pose.district,point};
     // Preserve the original conditional no-vehicle insert guard even
     // when the ordinary point happens to be geometrically compatible.
     moved=true;
    }else{
     // No new position/anchor or vehicle entitlement may be constructed
     // for a held original transport. Its native owner must certify this
     // revision (the release gate defers otherwise).
     try{check(same(await project(pose),point))}
     catch{hold('unverified-street-clearance')}
    }
   }
   const {sourceLocation:priorSource,...ground}=source.ground;
   // Retain original private transport history and fare meter. A pin
   // mismatch is NOT new transport authority; the original hosts still
   // enforce their own pin/actor/receipt rules. Activation must separately
   // prove those owners are compatible before making a child map live.
   data={...source,scope:child,pin,
    ground:{...ground,...sourceLocation?{sourceLocation}:{},pose:{...pose,pin,point,seq:pose.seq+1}},transit};
  }
  const version=current||prior;
  // No mutation until the normal scene reader has verified ground, private
  // access, current clock, active transit and the action. A first GET also
  // pins the validated migration exactly once, even with no player input.
  return {key:child,version,data,migrate:!!prior&&!current,requiresOriginalFirst,async finish(ownerArgs,journey,post=null){
   expectRevision(view.pin,pin);
   let checkpoint=origin;
   if(requiresOriginalFirst){
    // A normal actor, commerce, transport or unknown source cannot
    // promote absence to an initial position. Only the specialized
    // owner uses its original exact SQL witness and original point.
    if(vehicle||post||!journey)return false;
    checkpoint=await firstSourceCheckpoint(initialKind,ownerArgs,journey,key,priorKey,child,origin);
    if(!checkpoint)return false;
    moved=true;
   }
   const args=[...ownerArgs,priorKey,parent.revision,pair.previousState,prior,child,pin.revision];
   if(current)args.push(current,pair.currentState);
   if(!journey){
    check(current);
    appendAncestor(args);
    return (await db.prepare(sql.confirm).bind(...args).first())?.seq===current;
   }
   const state={...journey,scope:child,parentCheckpoint:checkpoint};
   valid(state,child,pin);
   const json=JSON.stringify(state);
   check(json.length<=65536);
   args.push(json);
   if(!current)args.push(Number(moved));
   appendAncestor(args);
   const change=db.prepare(current?sql.update:sql.insert).bind(...args);
   if(post)return post(change,child,version+1);
   const result=await change.first();
   return result?.seq===version+1;
  }};
 };
}
