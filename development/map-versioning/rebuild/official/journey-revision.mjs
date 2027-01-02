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
// Recheck the exact source row, including absence, in the same SQL statement
// as the child compare-and-swap. A concurrent parent write during cutover or
// a subsequent rollback cannot silently overwrite either branch.
function prepared(ownerGuard){
 const guard=`EXISTS(${ownerGuard}) AND
 ((?12=0 AND NOT EXISTS(SELECT 1 FROM ${table} WHERE scope=?9)) OR
  (?12>0 AND EXISTS(SELECT 1 FROM ${table} WHERE scope=?9 AND revision=?10 AND seq=?12 AND state_json=?11)))`;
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

export function journeyRevision(view,ownerGuard,onHold=code=>console.warn('national journey preserved',code),original){
 const review=view.manifest?.stationReview;
 if(review===undefined)return null;
 const pin=requirePin(view.pin),parent=requirePin(review?.parent);
 check(pin.revision!==parent.revision&&pin.manifestDigest!==parent.manifestDigest&&Array.isArray(review.retired));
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
 const sql=prepared(ownerGuard);
 const project=streetRevision(view,review,original);
 function hold(code){
  // Stable operational category only. Never log a life key or location.
  onHold(code);
  throw Error('journey held for revision review');
 }
 return async function open({db,key,subject,vehicle}){
  const child=await digest(JSON.stringify(['world63-map-child-v1',key,parent.revision,parent.manifestDigest,
   pin.revision,pin.manifestDigest]));
  check(child!==key);
  const pair=await db.prepare(read).bind(key,child).first();
  const prior=pair.previousSeq??0,current=pair.currentSeq??0;
  check(seq(prior)&&seq(current)&&(!prior||pair.previous===parent.revision)&&
   (!current||pair.currentRevision===pin.revision));
  const origin={pin:parent,seq:prior,digest:prior?await digest(pair.previousState):null};
  let data=null,moved=false;
  if(current){
   const {parentCheckpoint,...record}=JSON.parse(pair.currentState);
   if(current<=prior||!same(parentCheckpoint,origin))hold('parent-progress-changed');
   valid(record,child,pin);
   data=record;
  }else if(prior){
   const source=JSON.parse(pair.previousState);
   valid(source,key,parent);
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
  return {key:child,version,data,migrate:!!prior&&!current,async finish(ownerArgs,journey,post=null){
   expectRevision(view.pin,pin);
   const args=[...ownerArgs,key,parent.revision,pair.previousState,prior,child,pin.revision];
   if(current)args.push(current,pair.currentState);
   if(!journey){
    check(current);
    return (await db.prepare(sql.confirm).bind(...args).first())?.seq===current;
   }
   const state={...journey,scope:child,parentCheckpoint:origin};
   valid(state,child,pin);
   const json=JSON.stringify(state);
   check(json.length<=65536);
   args.push(json);
   if(!current)args.push(Number(moved));
   const change=db.prepare(current?sql.update:sql.insert).bind(...args);
   if(post)return post(change,child,version+1);
   const result=await change.first();
   return result?.seq===version+1;
  }};
 };
}
