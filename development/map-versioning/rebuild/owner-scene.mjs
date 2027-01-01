// Private callback for createReviewedMapAssets. Reconstruct from the original
// owner's one committed character record on EVERY request. Process lifetime,
// browser storage, and which instance serves the next request are irrelevant.
// No account lookup, guest, SQL binding, public route or publication here.
import {expectRevision,requireId,requirePin} from '../../../site/city2d-map-contract.js';
import {sameRecord} from './json-equal.mjs';
import {readPublicClock} from '../../../site/city2d-world-calendar.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {guideDestination} from '../../../site/city2d-rebuild-native.js';
import {housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {isPassage} from '../../../site/city2d-rebuild-passage.js';
import {airStep} from './air/host.mjs';
import {linkStep} from './links/host.mjs';
import {createMetroHost} from './metro-host.mjs';
import {createPoseHost} from './pose-host.mjs';
import {describePlace,searchPlaces} from '../../../site/city2d-rebuild-place-directory.js';

import {startMeter,metroOffer,confirmMetro} from './mobility/metro-ticket.mjs';

const freeze=Object.freeze;
const format='xl-owner-scene-v1';
const sha=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const count=n=>Number.isSafeInteger(n)&&n>0;
const check=ok=>{if(!ok)throw Error('scene unavailable')};
const fields=['epochId','epochAt','cid','generation'];
const sameActor=(a,b)=>a&&b&&fields.every(k=>a[k]===b[k]);
const reply=(status,body={ok:false})=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const one=(value,key)=>value&&Object.keys(value).length===1&&Object.hasOwn(value,key);

// The HTTP owner already checked the active release, session and origin.
// Bound memory before parsing. No request fields enter the storage key.
async function readBody(request) {
  const reader=request.body?.getReader();
  if(!reader)return null;
  let length=0;
  const bytes=new Uint8Array(32768);
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      if(length+value.length>bytes.length){await reader.cancel();return null}
      bytes.set(value,length);length+=value.length;
    }
    const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
    if(body&&typeof body==='object'&&!Array.isArray(body))return body;
  }catch{return null}
  finally{reader.releaseLock()}
  return null;
}

import {readStreetProjection} from './population/scene.mjs';

function subject(owner,context) {
  check(owner?.verified===true&&owner.user===context.user&&sha(owner.scope)&&
    owner.bundleDigest===context.bundleDigest&&owner.releaseDigest===context.releaseDigest&&
    Number.isSafeInteger(owner.version)&&owner.version>=0);
  expectRevision(owner.pin,context.pin);
  const {epochId,epochAt,cid,generation}=owner.subject;
  requireId(epochId);requireId(cid);
  check(count(epochAt)&&count(generation));
  return freeze({epochId,epochAt,cid,generation});
}

// A scoped browser-only reconciliation tag, not a database key or a
// receipt. The exact original actor context is already authenticated. The
// distinct domain prevents reuse for any other service or account lookup.
async function ordinaryLocalLife(user,{cid,generation,epochId,epochAt}){
  const input=JSON.stringify(['xile-ordinary-local-position-life:v1',user,cid,generation,epochId,epochAt]);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
async function publicDoors(index,view,pin,term,position) {
  expectRevision(index.pin,pin);
  const shortlist=await index.search(term,{point:[...position],limit:12});
  check(Array.isArray(shortlist)&&shortlist.length<=12);
  // Personal aliases have already been converted to a public door ID. Do
  // not let a new street name shadow that door or expose any room metadata.
  const exact=shortlist.filter(r=>r.id===term||r.name===term);
  const extra=exact.length&&exact.some(r=>r.id===term)?[]:await searchPlaces(view,term,{point:[...position],limit:12});
  const featured=['business','municipal','reception'].includes(extra[0]?.place?.kind);
  const rows=[],seen=new Set();
  for(const ref of featured?extra:[...exact,...extra,...shortlist]){
    if(rows.length===12)break;
    if(seen.has(ref.id))continue;
    seen.add(ref.id);
    // Re-read public identity and geometry, even for an owner-hosted index.
    const lot=await view.locate(ref.id,pin);
    check(lot?.id===ref.id&&lot.district===ref.district&&lot.name===ref.name&&
      lot.settlementId===ref.settlementId&&lot.point.every((n,k)=>n===ref.point[k]));
    const {id,district,point,settlementId,name,spec:{kind,use,type}}=lot;
    const settlementName=requireId(ref.settlementName),{city}=view.hierarchy(district);
    rows.push({id,district,city,point,settlementId,settlementName,name,kind,use,type,place:describePlace(lot,pin)});
  }
  return rows;
}

// Only a successful ordinary final ACK may be reopened once after the
// original owner explicitly returns false. No boarding, legacy/native
// arrival, worker duty, training, cancellation or staged posting qualifies.
function ordinaryLandingProof({mode,body,prior,step,services,heldMetro,canCheckPark,tick}){
  const state=mode==='link'?prior?.link:mode==='air'?prior?.air:null;
  const trip=state?.trip,receipt=trip?.receipt;
  if(!trip||body?.id!=='ack'||Object.keys(body).length!==2||body.seq!==state.seq||
    heldMetro||prior.ground?.pose?.scene!=='street'||canCheckPark||tick.paused||
    !services||services.occupied!==false||services.rights?.vehicle!==false||
    services.legacy?.active||services.legacy?.unclaimedArrival||
    typeof receipt?.id!=='string'||!receipt.id||receipt.runId!==trip.runId||
    !step.ok||step.changed===false||step.reply?.settled!==true||
    step.state?.seq!==state.seq+1||step.reply.seq!==state.seq+1||step.state.trip!==null||
    !Array.isArray(step.land)||step.land.length!==2||!step.land.every(Number.isFinite)||
    step.dutyResult||step.jobChange||services.commerce&&
      services.commerce.hasPendingPosting?.()!==false)return null;
  if(mode==='link'){
    if(!['bus','tram','ferry'].includes(receipt.mode)||trip.legacy||trip.cancelMs!=null||
      receipt.service!==trip.service||!Number.isSafeInteger(trip.boardedMs)||
      !Number.isSafeInteger(trip.exitMs))return null;
  }else if(mode==='air'){
    if(!services.commerce||trip.kind!=='air'||trip.role!==null||trip.stage!=='aboard'||
      receipt.mode!=='air'||!count(trip.seat)||trip.trial||trip.job||
      !Array.isArray(trip.events)||trip.events.length||
      step.state.lock!==null||!sameRecord(step.state.log,state.log))return null;
  }else return null;
  return {mode,seq:state.seq,receipt:structuredClone(receipt),point:[...step.land],
    rights:structuredClone(services.rights),legacy:structuredClone(services.legacy??null),
    coastPilot:!!services.coastPilot,occupied:services.occupied};
}

// openActor(env, context) is an internal capability. Its verified snapshot
// supplies the character, tick, current rights, scene version and optional
// original migration projection. finish() rechecks those facts and the
// active release in the SAME transaction as the conditional replacement.
// A false result means no write. Never acknowledge a speculative position.
export function createOwnerScene({view,original=null,openActor,index,read}={}) {
  const pin=freeze({...requirePin(view?.pin)});
  check(typeof openActor==='function');
  async function execute(env,context,body,moveRetry=null,landingRetry=null,initialReadRetry=null) {
    // One guard per attempt. A prior explicit false proves that the first
    // CAS did not commit. Never inherit that proof across a new finish().
    const phase={denial:moveRetry?.denial??null};
    try{return await executeOnce(env,context,body,moveRetry,landingRetry,initialReadRetry,phase)}
    catch(error){
      if(phase.denial)return reply(409,phase.denial);
      throw error;
    }
  }
  async function executeOnce(env,context,body,moveRetry,landingRetry,initialReadRetry,phase){
    const {action}=context;
    let owner,reopened=false;
    try{owner=await openActor(env,context)}
    catch(error){
      // The original authenticated actor loader is read-only. No movement
      // has been prepared. One fresh read must still pass the life fence.
      if(moveRetry||!context.ordinaryFootCandidate||!context.ordinaryLocalLife)throw error;
      reopened=true;owner=await openActor(env,context);
    }
    // An earlier heartbeat may commit after the clock read but before
    // the journey read. Refresh the whole owner once, never a synthetic
    // time. Keep both original and refreshed role checks before restore.
    const observed=owner?.record?.ground;
    if(!reopened&&!moveRetry&&!initialReadRetry&&action==='pose'&&
       (!body||context.ordinaryFootCandidate&&context.ordinaryLocalLife)&&observed?.pose?.scene==='street'&&
       (observed.pose.motionMs>owner.clock?.motionMs||observed.revision>owner.clock?.revision)){
      const previous=subject(owner,context),fresh=await openActor(env,context);
      if(fresh.scope!==owner.scope||!sameActor(subject(fresh,context),previous))
        return reply(409,{ok:false,reason:'actor-life-changed'});
      owner=fresh;
    }
    const actor=subject(owner,context),{scope,version}=owner;
    const localLife=(action==='pose'&&!body||context.ordinaryLocalLife!==undefined)?
      await ordinaryLocalLife(context.user,actor):null;
    // A new client binds every ordinary movement to the same original
    // life tag. A concurrent CID change cannot retarget the old gesture.
    if(context.ordinaryLocalLife!==undefined&&context.ordinaryLocalLife!==localLife)
      return reply(409,{ok:false,reason:'actor-life-changed'});
    const tick=freeze(structuredClone(owner.clock));
    check(readPublicClock(tick)?.epoch===railMotionProtocol&&tick.worldMs>=actor.epochAt);
    const clock=()=>tick;
    if(action==='crowd'){
      if(!body||context.ownerScope!==scope)return reply(403);
      const result=await readStreetProjection({env,context,body,owner,view,original,
        recheck:async()=>{const next=await openActor(env,context);subject(next,context);return next}});
      return reply(200,result);
    }
    const prior=structuredClone(owner.record);
    const first=prior===null;
    if(initialReadRetry&&(scope!==initialReadRetry.scope||!sameRecord(actor,initialReadRetry.actor)))
      return reply(409,{ok:false,reason:'actor-life-changed'});
    // Retrying an uncommitted step must never bind to a newer life or head.
    if(moveRetry&&(scope!==moveRetry.scope||version!==moveRetry.version||
      !sameRecord(actor,moveRetry.actor)||!sameRecord(prior,moveRetry.prior)))
      return reply(409,moveRetry.denial);
    if(landingRetry&&(scope!==landingRetry.scope||version!==landingRetry.version||
      !sameRecord(actor,landingRetry.actor)||!sameRecord(prior,landingRetry.prior)||
      tick.paused||tick.revision!==landingRetry.tick.revision||tick.motionMs<landingRetry.tick.motionMs||
      tick.worldMs<landingRetry.tick.worldMs))return reply(409,landingRetry.denial);
    if(first){
      check(version===0&&typeof owner.initialDoor==='string');
    }else{
      check(version>0&&prior?.format===format&&prior.scope===scope&&sameActor(prior.subject,actor));
      expectRevision(prior.pin,pin);
      // Only an identified, same-pin ordinary street movement can receive
      // a pre-write negative. Every stale/malformed context stays unknown.
      const base=prior.ground?.pose,services=owner.mobility;
      if(context.ordinaryFootCandidate&&localLife&&body?.action==='move'&&
        Number.isSafeInteger(body.seq)&&body.seq>=0&&base?.scene==='street'&&base.seq===body.seq&&
        sameRecord(body.pin,pin)&&!prior.transit?.saved&&!prior.air?.trip&&!prior.link?.trip&&
        !services?.occupied&&!services?.rights?.vehicle&&!services?.commerce&&!owner.canCheckPark&&
        !services?.legacy?.active&&!services?.legacy?.unclaimedArrival)
        phase.denial={ok:false,reason:'move-not-committed',scope,pin,seq:body.seq};
    }
    const initial=first?await view.locate(owner.initialDoor,pin):null;
    if(first)check(initial?.id===owner.initialDoor);
    const access=lot=>{
      if(lot.spec.kind!=='housing')return [];
      const units=owner.visibleUnits(lot);
      check(Array.isArray(units)&&units.every(q=>typeof q==='string'));
      // Only return the intersection of the grant and the public unit
      // register for this door. Never echo notes or retired unit keys.
      const grants=new Set(units),visible=[];
      for(let floor=1;floor<=lot.spec.levels;floor++){
        for(const slot of housingSlots(lot.spec,floor)){
          const key=slot.room??'home';
          if(grants.has(key))visible.push(key);
        }
      }
      return visible;
    };
    // Retain the actual district object for this transaction. Other actors
    // may concurrently evict their own districts from the bounded cache.
    let district=null;
    const metro=createMetroHost({pin,clock,canTransfer:(line,s)=>pose.canTransfer(district,line,s),resolveLine:(id,p)=>{
      if(!district||view.districtAt(...p)!==district.district)return null;
      if(isPassage(id))return district.passages?.find(t=>t.id===id);
      return view.lineDistrict(id)===district.district?district.metro.lines.find(l=>l.id===id):null;
    }});
    const pose=createPoseHost({pin,view,initial,resumeOnly:!first,original,clock,access,
      retained:id=>district?.district===id?district:null,
      migrate:()=>owner.migration,validScope:key=>key===scope,canMove:()=>{
        const state=metro.read(actor);
        return state.ok&&!state.pose;
      }});
    let guide=prior?.guide??null;
    let ground=first?pose.read(scope):await pose.restore(scope,prior.ground);
    check(ground);
    if(first&&owner.migration!=null){
      // Migrations are accepted only from the original private owner.
      check(owner.migration.ok===true);
      const recovered=await pose.recover(scope);
      check(recovered.ok);ground=recovered.pose;
    }
    if(!first){
      if(prior.transit.saved){
        check(ground.scene==='street');
        district=await view.district(ground.district,pin);
      }
      await metro.restore(actor,prior.transit,ground.point);
    }
    let arrival=null;
    async function resumeNative(){
      // A native parking, bus, tram, rail, ferry or other completed arrival
      // stays with its original owner. The browser requests a sync by seq.
      const reject=()=>({ok:false,reason:'arrival-unconfirmed',pose:ground});
      if(!body.pin||body.seq!==ground.seq||!Array.isArray(body.points)||body.points.length||
          Object.keys(body).some(k=>!['action','seq','pin','points'].includes(k))||
          typeof owner.readArrival!=='function'||ground.scene!=='street'||tick.paused||metro.read(actor).pose)
        return reject();
      expectRevision(body.pin,pin);
      const proof=structuredClone(await owner.readArrival(ground));
      if(proof?.verified!==true||proof.scope!==scope||!sameActor(proof.subject,actor)||
         proof.fromSeq!==ground.seq||!Number.isSafeInteger(proof.motionMs)||
         proof.motionMs<ground.motionMs||proof.motionMs>tick.motionMs)return reject();
      expectRevision(proof.pin,pin);
      const outcome=await pose.handoff(scope,body.seq,proof.position);
      if(outcome.ok)arrival=requireId(proof.receiptId);
      return outcome;
    }
    let result,landingProof=null;
    let changed=first||ground.seq!==prior.ground.pose.seq;
    let air=prior?.air??null,link=prior?.link??null;
    const services=owner.mobility;
    const commerce=services?.commerce;
    let meter=prior?.metroMeter??null;
    const legacy=ground.scene==='street'&&!!(services?.legacy?.active||services?.legacy?.unclaimedArrival);
    const heldAir=!!air?.trip,heldLink=!!link?.trip,heldMetro=!!metro.read(actor).pose;
    const away=heldAir||heldLink||legacy;
    check(Number(heldAir)+Number(heldLink)+Number(heldMetro)<=1);
    const ordinaryPosition=action==='pose'&&!first&&!away&&!heldMetro&&
      !services?.occupied&&!services?.rights?.vehicle&&!commerce&&!owner.canCheckPark&&
      !services?.legacy?.active&&!services?.legacy?.unclaimedArrival;
    const ordinaryMove=ordinaryPosition&&body?.action==='move';
    if(moveRetry){
      if(!ordinaryMove||!sameRecord(services?.rights??null,moveRetry.rights)||
        ground.seq!==body.seq||!sameRecord(ground,prior.ground.pose))
        return reply(409,moveRetry.denial);
      const lot=ground.scene==='indoor'?await view.locate(ground.door,pin):null;
      if(!sameRecord(lot?access(lot):[],moveRetry.units))return reply(409,moveRetry.denial);
    }
    // A new claim on the street is forbidden until the transport owner
    // confirms the final threshold crossing in this same conditional write.
    const travel=(mode,intent)=> {
      const flying=mode==='air';
      const journeyBusy=heldMetro||!!services.occupied||(flying?heldLink||legacy:heldAir);
      return (flying?airStep:linkStep)({...services,pin,original,view,read,ground,subject:actor,scope,
        journeyBusy,body:intent,clock:tick,nowMs:tick.motionMs,record:flying?air:link});
    };
    if(action==='air'||action==='link'){
      if(!services)return reply(404);
      if(context.ownerScope!==scope)return reply(409);
      const step=await travel(action,body);
      result=step.reply;
      if(body)commerce?.checkIn(step);
      landingProof=ordinaryLandingProof({mode:action,body,prior,step,services,heldMetro,
        canCheckPark:owner.canCheckPark,tick});
      if(landingRetry&&(!landingProof||!sameRecord(landingProof,landingRetry.proof)))
        return reply(409,landingRetry.denial);
      if(step.ok&&body&&step.changed!==false){
        if(step.land){
          check(step.reply.settled&&!step.state?.trip&&!heldMetro);
          const landed=await pose.handoff(scope,ground.seq,step.land);
          if(!landed.ok)return reply(409);
          ground=landed.pose;
          if(landingProof&&(ground.scene!=='street'||ground.seq!==prior.ground.pose.seq+1||
            !sameRecord(ground.point,landingProof.point)))landingProof=null;
          if(landingRetry&&!landingProof)return reply(409,landingRetry.denial);
        }
        if(action==='air')air=step.state;
        else {
          link=step.state;
          // A confirmed railway entry completes its ground approach. A
          // different saved destination can still be useful after the ride.
          const leg=result.model?.leg;
          if((body.id==='wait'||body.id==='waitRail')&&
             (leg?.mode==='rail'||leg?.mode==='hsr')&&guide===leg.siteId){
            result={...result,reachedGuide:guide};
            guide=null;
          }
        }
        check(Number(!!air?.trip)+Number(!!link?.trip)+Number(heldMetro)<=1);
        changed=true;
      }
    }else if(action==='pose'){
      // Original and conditional requests contend for exactly the same
      // journey version. Only an ordinary, unchanged street pose can win.
      // Leave all geometry, permission and speed checks with pose.move.
      let moveBody=body;
      if(body&&Object.hasOwn(body,'resumeFrom')){
        const p=body.resumeFrom;
        if(!ordinaryMove||!localLife||!context.ordinaryFootCandidate||tick.paused!==false||
           body.acceptPrefix!==true||ground.scene!=='street'||body.seq!==ground.seq||
           !sameRecord(ground,prior.ground.pose)||!Array.isArray(p)||p.length!==3||
           p[0]!==ground.point[0]||p[1]!==ground.point[1]||p[2]!==ground.motionMs)
          return reply(409,{ok:false,reason:'street-step-changed'});
        moveBody={...body};delete moveBody.resumeFrom;
      }
      const move=body&&away?{ok:false,reason:'journey-active',pose:ground}:
        body?.action==='handoff'?await resumeNative():
        body?await pose.move(scope,moveBody):{ok:true,pose:ground};
      check(move.pose);
      ground=move.pose;
      const lot=ground.scene==='indoor'?await view.locate(ground.door,pin):null;
      result={...move,scope,guide,units:lot?access(lot):[],walkPrefix:1};
      // Read-only private metadata. It cannot be supplied by a client to
      // change the authoritative coordinate or claim a door, route or asset.
      const locationPending=pose.locationPending(scope);
      if(locationPending)result.locationPending=locationPending;
      if(lot&&ground.level===1&&lot.spec.kind==='service'){
        const place=describePlace(lot,pin);
        if(place?.kind)result.place=place;
      }
      if(!body){
        result.ordinaryLocalLife=localLife;
        if(ordinaryPosition&&!changed&&ground.scene==='street'&&localLife)
          result.streetContinuation=1;
        if(owner.canCheckPark&&!away&&!heldMetro){
          const v=await owner.readArrival(ground);
          if(v?.verified===true)result.parkArrivalPending=true;
        }
        result.journey=metro.read(actor);
        check(result.journey.ok&&(!result.journey.pose||!lot));
        if(services){
          // A single snapshot suffices for resume. Failed recovery keeps
          // movement locked and the original checkpoint intact.
          result.air=(await travel('air',null)).reply;
          result.link=(await travel('link',null)).reply;
          if(heldAir)result.air.held=true;
          if(heldLink||legacy)result.link.held=true;
        }
      }
      changed||=!!body&&move.ok;
    }else if(action==='metro'&&body?.id==='claim'){
      if(!commerce||heldMetro||away||ground.scene!=='street'||Object.keys(body).length!==2||
          !await commerce.claim(body.receipt))return reply(200,{ok:false});
      result={ok:true,pin};
      changed=true;
    }else if(action==='metro'&&body?.id==='statement'){
      if(!commerce||Object.keys(body).length!==2||!Object.hasOwn(body,'lineId'))return reply(200,{ok:false});
      const line=body.lineId;
      const where=line===null?ground.district:typeof line==='string'&&line.length<=256&&view.lineDistrict(line);
      if(!where||line!==null&&!(await view.district(where,pin)).metro?.lines.some(l=>l.id===line))
        return reply(200,{ok:false});
      const detail=await commerce.statement(view.hierarchy(where).city,line);
      result={ok:true,pin,detail};
    }else if(action==='metro'){
      if(body&&(away||!heldMetro&&(services?.rights?.vehicle||services?.occupied)))
        return reply(200,{ok:false,reason:'journey-active'});
      if(body?.id==='enter'&&ground.scene==='street')district=await view.district(ground.district,pin);
      if(body?.id==='ack'){
        const pending=metro.read(actor),outside=pending.pose;
        if(!pending.ok||pending.seq!==body.seq||outside?.stage!=='outside'||Object.keys(body).length!==2||tick.paused)
          return reply(200,{ok:false,reason:'ground-unconfirmed'});
        const destination=view.districtAt(...outside.point);
        check(destination);
        district=await view.district(destination,pin);
        ground=pose.land(scope,outside.point,outside);
        check(ground);
      }
      // Only entries initiated after activation carry a meter. A saved
      // train/transfer in progress before the cutover finishes at no cost.
      const served=district&&{...district,city:view.hierarchy(district.district)?.city};
      let purchase=null,intent=body;
      if(body?.id==='board'&&meter){
        purchase=await confirmMetro(commerce,served,metro.read(actor),scope,meter,body);
        if(!purchase)return reply(200,{ok:false,reason:'fare-changed'});
        intent={id:'board',seq:body.seq};
      }
      result=intent?metro.act(actor,intent,ground.scene==='street'?ground.point:null):metro.read(actor);
      if(result.ok){
        if(body?.id==='enter'&&commerce&&result.saved?.stage!=='passage')meter=startMeter();
        if(purchase)meter=purchase();
        if(body?.id==='ack')meter=null;
        if(commerce)result={...result,metered:!!meter,card:commerce.cardSnapshot(),
          fare:await metroOffer(commerce,served,result,scope,meter)};
      }
      if(body?.id==='ack')check(result.ok&&result.settled);
      changed||=!!body&&result.ok;
    }else if(action==='guide'){
      if(!one(body,'door')||body.door!==null&&!(typeof body.door==='string'&&body.door.length<=256&&
          await guideDestination(view,body.door,pin)))return reply(400);
      changed||=body.door!==guide;
      guide=body.door;
      result={ok:true,pin,door:guide};
    }else{
      if(!one(body,'term')||typeof body.term!=='string'||body.term.length>80)return reply(400);
      const p=ground.scene==='street'?ground.point:(await view.locate(ground.door,pin))?.point;
      // Resolve a personal landmark only inside this authenticated request.
      // The public index receives an ordinary door id, never a room or UID.
      const key=await owner.destinationKey?.(body.term)??body.term;
      result={ok:true,pin,rows:await publicDoors(index,view,pin,key,p)};
    }

    const record=changed?{format,pin,scope,subject:actor,guide,
      ground:pose.checkpoint(scope),transit:metro.checkpoint(actor),
      ...(air?{air}:{}),...(link?{link}:{}),...(meter?{metroMeter:meter}:{})}:null;
    if(changed)check(record.ground&&record.ground.pose.seq===ground.seq);
    expectRevision(view.pin,pin);
    const ordinaryFoot=ordinaryMove&&arrival===null&&result?.ok===true&&Number.isSafeInteger(body.seq)&&
      body.seq===prior.ground.pose.seq&&ground.seq===body.seq+1&&ground.scene===prior.ground.pose.scene;
    // pose.move has already walked the signed geometry, checked this door,
    // stairs and private floor access. No building command is ever retried.
    const ordinaryBuilding=ordinaryPosition&&!!context.buildingStep&&arrival===null&&
      result?.ok===true&&Number.isSafeInteger(body.seq)&&
      body.seq===prior.ground.pose.seq&&ground.seq===body.seq+1;
    // Clear BEFORE entering storage, even if it throws synchronously.
    phase.denial=null;
    const accepted=await owner.finish({context,scope,subject:actor,version,tick,record,arrival,ordinaryFoot,ordinaryBuilding});
    if(accepted===true)return reply(200,result);
    if((ordinaryFoot||moveRetry)&&accepted!==false)return reply(503);
    // A GET's first original presence pin may lose an exact-row CAS to a
    // more recent accepted heartbeat. Re-read once in the same life only;
    // never retry an unknown result or any ordinary movement transaction.
    if(accepted===false&&!initialReadRetry&&first&&!body&&action==='pose'&&owner.initialPresence)
      return execute(env,context,body,null,null,{scope,actor});
    if(initialReadRetry)return accepted===false?reply(409,{ok:false,reason:'initial-position-not-committed'}):reply(503);
    if(landingRetry)return accepted===false?reply(409,landingRetry.denial):reply(503);
    if(accepted===false&&landingProof&&arrival===null&&(!commerce||commerce.hasPendingPosting?.()===false)){
      const denial={ok:false,reason:'landing-not-committed',scope,pin,seq:body.seq};
      return execute(env,context,body,null,{denial,scope,actor,version,prior,tick,proof:landingProof});
    }
    // Once only, reopen the original owner and validate a step known not to
    // have committed. A second CAS rejection is explicit, never a replay
    // grant. Exceptions (including unknown storage outcomes) do not retry.
    if(moveRetry)return reply(409,moveRetry.denial);
    if(ordinaryFoot){
      const denial={ok:false,reason:'move-not-committed',scope,pin,seq:body.seq};
      return execute(env,context,body,{denial,scope,actor,version,prior,
        rights:structuredClone(services?.rights??null),units:structuredClone(result.units)});
    }
    return reply(409);
  }
  return async function scene(request,env,binding){
    try{
      const {user,action,bundleDigest,releaseDigest}=binding;
      check(sha(bundleDigest)&&sha(releaseDigest)&&typeof user==='string'&&user);
      expectRevision(binding.pin,pin);
      if(!['pose','metro','air','link','guide','search','crowd'].includes(action))return reply(404);
      const post=request.method==='POST';
      if(!post&&(request.method!=='GET'||!['pose','metro','air','link'].includes(action)))return reply(405);
      if(request.headers.get('If-Match')!=='"'+pin.manifestDigest+'"')return reply(412);
      if(post&&(request.headers.get('Content-Type')!=='application/json'||
          request.headers.get('Origin')!==new URL(request.url).origin))return reply(403);
      const body=post?await readBody(request):null;
      if(post&&!body)return reply(400);
      const ordinaryLife=post&&action==='pose'&&['move','handoff'].includes(body?.action)?
        request.headers.get('X-Map-Local-Life'):null;
      if(ordinaryLife!==null&&!sha(ordinaryLife))return reply(403);
      const context=freeze({user,action,pin,bundleDigest,releaseDigest,
        ...!post&&action==='pose'?{initialPositionRead:true}:{},
        ...ordinaryLife!==null?{ordinaryLocalLife:ordinaryLife}:{},
        // Read the private movement witness only for a possible ordinary POST.
        ...(post&&action==='pose'&&body?.action==='move'?{ordinaryFootCandidate:true}:{}),
        ...(post&&action==='pose'&&['enter','exit','level'].includes(body?.action)?
          {buildingStep:freeze({kind:body.action,door:body.door,level:body.level})}:{}),
        ...['link','air','crowd'].includes(action)?{ownerScope:request.headers.get('X-Map-Actor')}:{}});
      const response=await execute(env,context,body);
      // The game opens pose and metro concurrently. A second first read
      // can observe the winner's committed record. Never retry a command.
      if(!post&&response.status===409){
        const denial=await response.clone().json().catch(()=>null);
        // A bounded initial read cannot escape its original life or start
        // a third attempt through the older generic concurrent-read retry.
        if(['actor-life-changed','initial-position-not-committed'].includes(denial?.reason))return response;
        return execute(env,context,null);
      }
      return response;
    }catch{return reply(503)}
  };
}
