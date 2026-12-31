// Local visual pedestrians only. The host supplies its existing person()
// appearance sampler and the same npcSceneSample used by the street scene.
// These models do not create households, duties, visits or vehicle claims.
import {isRetailStore} from './city2d-rebuild-services.js';
import {blockKey,metre} from './city2d-grid.js';
import {DAY_SECONDS,clampWalkSpeed} from './city2d-npc-activity.js';
import {contains} from './city2d-rebuild-block.js';
import {clip} from './city2d-rebuild-physics.js';
import {requirePin} from './city2d-map-contract.js?v=w63owner3-nation296';

const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
const hash=n=>Math.imul((n^(n>>>16))+17,2654435761)>>>0;
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const hourAt=t=>Math.floor(((t%DAY_SECONDS+DAY_SECONDS)%DAY_SECONDS)*24/DAY_SECONDS);

// Stay on this block's own pavement. The only non-sidewalk segments are the
// two measured approaches. A route that goes outside this envelope could
// otherwise vanish in a neighbouring tile or pass through a parked car.
function trace(ground,block,a,b,used) {
  if(!a.id||!b.id||a.id===b.id||!valid(a.point)||!valid(b.point))return null;
  const route=ground.walk(a.point,b.point,{limit:128}),p=route?.points;
  if(!Array.isArray(p)||p.length<4||!p.every(valid)||!route.streets?.length||
     !same(p[0],a.point)||!same(p.at(-1),b.point)||
     !same(p[1],a.sidewalk)||!same(p.at(-2),b.sidewalk))return null;
  let length=0;
  const ends=[0],strips=[];
  for(let k=1;k<p.length;k++) {
    const u=p[k-1],v=p[k];
    // Each approach starts at the edge of the sidewalk. Its axis is
    // certified by the actual door and sidewalk endpoints above.
    const paved=k===1?contains(a.approach,...u,8):k===p.length-1?contains(b.approach,...v,8):
      block.walks.some(r=>contains(r,...u,8)&&contains(r,...v,8));
    if(!paved||!contains(block.envelope,...v,8)||!ground.clear(u,v)||
       block.lots.some(l=>l.bays.some(r=>clip(r,u,v,8)))||used.some(r=>clip(r,u,v,16)))return null;
    const dx=Math.abs(v[0]-u[0]),dy=Math.abs(v[1]-u[1]);
    if(!(dx||dy))return null;
    length+=Math.hypot(dx,dy);
    ends.push(length);
    strips.push([Math.min(u[0],v[0]),Math.min(u[1],v[1]),dx,dy]);
  }
  if(!Number.isFinite(route.distanceM)||Math.abs(route.distanceM*metre-length)>1e-6)return null;
  used.push(...strips);
  return {a,b,p,ends,length};
}

function plan(ground,block) {
  const rows=[[],[]],trips=[],used=[];
  for(const lot of block.lots) {
    const second=lot.facing==='S'||lot.facing==='E';
    rows[second?1:0].push(lot);
  }
  // Pair adjacent real entrances around the perimeter, including the walk
  // round a corner between opposing rows. Never invent a second address.
  const ring=rows[0].concat(rows[1].reverse());
  if(rows[0].length&&rows[1].length)ring.push(...ring.splice(0,rows[0].length-1));
  const key=blockKey(block.i,block.j);
  for(let i=0;i+1<ring.length;i+=2) {
    const trip=trace(ground,block,ring[i],ring[i+1],used);
    if(!trip)continue;
    const seed=hash(key*17+i);
    const quiet=[trip.a,trip.b].every(l=>l.spec.type==='detached');
    const speed=clampWalkSpeed(24+seed%11);
    const gap=(quiet?47:11)+(seed>>>8)%19;
    // An admission retains only this exact public route proof and its
    // deadline. It is never used to reconstruct a person's coordinates.
    const routeProof=trip.p.length<=64?JSON.stringify([trip.a.id,trip.b.id,trip.p,speed,gap]):null;
    const proof=routeProof&&routeProof.length<=4096?routeProof:null;
    trips.push({...trip,key,i,seed,speed,gap,span:trip.length/speed+gap,proof});
  }
  return trips;
}

// Art time is worldMs / 50. The local motion clock is continuous across
// rate changes; the original departure-time night policy applies to a newly
// admitted trip, never removes one already walking on its measured path.
function active(trip,t,scale,motion) {
  const {seed,span,gap,speed,length,ends,p}=trip;
  const seconds=motion+span*((seed>>>12)%997)/997;
  const wave=Math.floor(seconds/span);
  const n=hash(seed+wave*97);
  const elapsed=seconds-wave*span-(n%479)*gap/1000;
  if(elapsed<0||elapsed*speed>length)return null;
  const departure=hourAt(t-elapsed*scale);
  const nightAllowed=!(departure<6||departure>=22)||(n>>>16)%6===0;
  const reverse=!!(n&4),distance=elapsed*speed;
  const u=reverse?length-distance:distance;
  let k=1;
  while(k<ends.length-1&&ends[k]<u)k++;
  const a=p[k-1],b=p[k],dx=b[0]-a[0],dy=b[1]-a[1];
  const f=(u-ends[k-1])/(ends[k]-ends[k-1]);
  return {wave,k,nightAllowed,departAt:motion-elapsed,arriveAt:motion+length/speed-elapsed,
    x:a[0]+dx*f,y:a[1]+dy*f,reverse,
    dir:Math.sign(dx||dy)*(reverse?-1:1),visualTravel:[dx*(reverse?-1:1),dy*(reverse?-1:1)],step:Math.sin(elapsed*10)*2.4,progress:distance/length};
}

function walker(person,trip,{wave,x,y,dir,step,reverse,progress,visualTravel}) {
  const {key,i}=trip,from=reverse?trip.b:trip.a,to=reverse?trip.a:trip.b;
  const shop=isRetailStore(to.spec),intent=shop?'shop':to.spec.kind==='housing'?'visit':'travel';
  const activity='走向'+to.name+'门口';
  const slot=i+wave*16;
  const art=person?.(key,slot,shop?'retail':'stroll',x,y,dir,step)??{};
  return {id:'xl-walk-'+key+'-'+i+'-'+wave,name:art.name??'街坊',color:art.color??'#487668',
    hat:!!art.hat,hair:art.hair??0,bag:!!art.bag,child:false,x,y,dir,step,visualTravel,
    job:'街区行人',role:'街区行人（模型）',room:'street',entrance:'street',
    intent,activity,phase:activity,purpose:activity,progress,origin:from.name,destination:to.name,
    originDoor:from.id,destinationDoor:to.id,door:to.point.slice(),home:null,workplace:null,
    greeting:'我从'+from.name+'门口过来。',reply:'沿人行道走到'+to.name+'门口。',
    modelOnly:true,formalPresence:false,actualDuty:false,activitySource:'rebuild-ambient-model-v1'};
}

// The signed reader deep-freezes each reconstructed block. Reusing a
// different object is justified only by its complete exact contents, not
// block coordinates, a lossy hash, a claimed key, or mutable geometry.
function frozenBlockKey(block,pinKey){
  if(!pinKey||!Object.isFrozen(block))return null;
  const seen=new WeakSet();
  const frozen=x=>{
    if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return true;
    if(typeof x!=='object'||!Object.isFrozen(x)||!Array.isArray(x)&&Object.getPrototypeOf(x)!==Object.prototype&&Object.getPrototypeOf(x)!==null)return false;
    if(seen.has(x))return true;
    seen.add(x);return Object.values(x).every(frozen);
  };
  if(!frozen(block))return null;
  try{const key=pinKey+'|'+JSON.stringify(block);return key.length<=65536?key:null}catch{return null}
}

export function createRebuildWalkers({ground,person,pin}={}) {
  if(typeof ground?.walk!=='function'||typeof ground.clear!=='function'||
     person!=null&&typeof person!=='function')throw Error('invalid street sampler');
  let paths=new WeakMap();
  // Scope geometry caches to this exact ground and verified map revision.
  // Same-pin ground changes clear those caches before route re-proving;
  // a different revision or unapproved source replaces the sampler.
  const verifiedPinKey=value=>{try{const p=requirePin(value);return JSON.stringify([p.revision,p.manifestDigest,p.minor])}catch{return null}};
  const pinKey=verifiedPinKey(pin);
  const stable=new Map(),maxStableBlocks=256,maxStableChars=2*1024*1024;
  let stableChars=0;
  function restorePlan(block){
    if(paths.has(block))return paths.get(block);
    const key=frozenBlockKey(block,pinKey);
    let trip=null;
    if(key&&stable.has(key)){
      const old=stable.get(key);stable.delete(key);stableChars-=key.length;
      // A recreated block is only a cache hit if the entire original
      // route still passes current ground clearance. No geometry shortcut
      // even if the native ground changed without recreating the block.
      if(old.length&&old.every(t=>t.p.every((p,i)=>i===0||ground.clear(t.p[i-1],p))))trip=old;
    }
    if(!trip)trip=plan(ground,block);
    // Negative route results are not saved across object recreation:
    // a previously blocked door might have become available.
    if(key&&trip.length&&trip.length<=32&&trip.every(t=>t.p.length<=64)){
      while(stable.size>=maxStableBlocks||stableChars+key.length>maxStableChars){
        const oldest=stable.keys().next().value;
        if(oldest===undefined)break;
        stable.delete(oldest);stableChars-=oldest.length;
      }
      stable.set(key,trip);stableChars+=key.length;
    }
    // On a same-pin ground replacement, these routes have just been
    // re-derived using the new ground and the measured block's pavement,
    // bays and approaches. Reject any old admission without its exact
    // original route, even if this tile is recreated again later.
    const recheck=pendingProofs.get(blockKey(block.i,block.j));
    if(recheck){
      const verified=new Set(trip.map(t=>t.proof).filter(Boolean));
      for(const row of recheck)if(!verified.has(row.proof))row.invalid=true;
      pendingProofs.delete(blockKey(block.i,block.j));
    }
    paths.set(block,trip);return trip;
  }
  function clearPlans(){paths=new WeakMap();stable.clear();stableChars=0;}
  // Admission is independent of the nationwide seal: only the existing local
  // door-to-door artwork may drain. No historic position is ever replayed.
  // Admissions retain only IDs, deadlines and bounded public route proofs,
  // not actor coordinates or player data. Half-open tiles share the same
  // key even when the ground's block object has been re-created.
  const admitted=new Map(),pendingProofs=new Map(),maxLocalTrips=2048;
  let previous=null,previousMs=-1,previousScale=null,previousMotion=null,admitFrom=-Infinity,firstExpiry=Infinity;
  let artAnchor=0,motionAnchor=0,suspended=false,rebindDeparture=null,frameDeparture=null;
  // At a seamless same-pin district load, only a just-departed route whose
  // exact public origin was already in the preceding sampled street layer
  // may start. Retain bounded route proofs, never previous actor positions.
  let frameViews=[];
  function clearFrameRoutes(){frameViews=[];}
  // Record a bounded set of actual tile views once per frame. Route proofs
  // are collected from their already-computed old plans only on the rare
  // same-revision ground replacement, not once per walking actor per frame.
  function departProofs(){
    const proofs=new Map();let chars=0;
    for(const view of frameViews){
      const [x,y,w,h]=view.bounds,inView=p=>p[0]>=x&&p[0]<x+w&&p[1]>=y&&p[1]<y+h;
      for(const block of view.blocks)for(const trip of paths.get(block)??[]){
        if(!trip.proof)continue;
        const sides=(inView(trip.a.point)?1:0)|(inView(trip.b.point)?2:0);
        if(!sides)continue;
        const prior=proofs.get(trip.proof);
        if(prior){proofs.set(trip.proof,prior|sides);continue}
        if(proofs.size>=128||chars+trip.proof.length>96*1024)continue;
        proofs.set(trip.proof,sides);chars+=trip.proof.length;
      }
    }
    return proofs;
  }
  function reset(){
    admitted.clear();pendingProofs.clear();previous=null;previousMs=-1;previousScale=previousMotion=null;admitFrom=-Infinity;firstExpiry=Infinity;
    artAnchor=motionAnchor=0;suspended=false;rebindDeparture=frameDeparture=null;clearFrameRoutes();
  }
  // A hidden scene is not an explicit model-mode shutdown. Keep only
  // existing local artwork admissions and public route proofs, never sealed positions.
  // Returning after real elapsed time admits no unseen mid-route departure.
  function suspend(){rebindDeparture=frameDeparture=null;clearFrameRoutes();if(previous!==null)suspended=true;}
  // Loading/releasing a neighbouring district can replace the ground
  // while this exact signed map revision and the observed model's public
  // route remain unchanged. Discard every geometry cache. Only already
  // admitted identity/deadline/proof and the accumulated animation clock
  // survive until the route is re-proven on the new ground. No midpoint
  // admission of unseen people and no coordinates transferred.
  function rebindGround(next,nextPin){
    if(!pinKey||verifiedPinKey(nextPin)!==pinKey||typeof next?.walk!=='function'||typeof next.clear!=='function'){
      clearPlans();reset();return false;
    }
    if(next===ground)return true;
    const oldProofs=!suspended&&previous==='start'&&Number.isFinite(previousMotion)?departProofs():null;
    clearPlans();pendingProofs.clear();ground=next;
    for(const row of admitted.values())if(!row.invalid){
      // Oversized local route proofs remain valid within their old ground
      // but cannot be retained across replacement; bound proof memory.
      if(!row.proof){row.invalid=true;continue}
      const rows=pendingProofs.get(row.block)??[];rows.push(row);pendingProofs.set(row.block,rows);
    }
    // A live, continuously sampled view is distinct from an explicit
    // hidden/paused scene. Only a natural door departure within one short
    // frame of this exact route may survive this same-pin handoff.
    rebindDeparture=oldProofs?.size?{from:previousMotion,scale:previousScale,proofs:oldProofs}:null;
    clearFrameRoutes();frameDeparture=null;
    if(previous!==null)suspended=true;
    return true;
  }
  function sample(tile,ms,hour,scale=1,admission='start') {
    if(admission==='suspend'){suspend();return []}
    if(admission!=='start'&&admission!=='drain'){if(previous!==null||stable.size)clearPlans();reset();return []}
    const view=tile?.rebuild;
    if(!Number.isFinite(ms)||ms<0||ms>Number.MAX_SAFE_INTEGER/50||
       (scale!==1&&scale!==1.5/50)||!Array.isArray(view?.blocks)||
       !Array.isArray(view.bounds)||view.bounds.length!==4||!view.bounds.every(Number.isFinite))return [];
    const t=ms/1000+DAY_SECONDS/3;
    if(hour!==hourAt(t))return [];
    if(ms<previousMs)reset();
    if(previousScale!==null&&scale!==previousScale){
      // The exact rate transition may fall between two sampled art times.
      // Preserve the previous cumulative progress and conservatively use
      // the slower conversion for just that partial frame. A freeze does
      // not advance any route. Ordinary later frames use the new rate.
      const prior=previousMs/1000+DAY_SECONDS/3;
      motionAnchor+=(prior-artAnchor)/previousScale+(t-prior)/Math.max(scale,previousScale);
      artAnchor=t;
      // A model from an old, unobserved departure is not newly admitted
      // halfway down a street just because the rate changed.
      admitFrom=motionAnchor;
    }
    const motion=motionAnchor+(t-artAnchor)/scale;
    if(frameDeparture&&(frameDeparture.ms!==ms||frameDeparture.scale!==scale||admission!=='start'))frameDeparture=null;
    if(ms!==previousMs||scale!==previousScale||admission!==previous)clearFrameRoutes();
    if(suspended){
      const r=rebindDeparture,from=r?.from;
      // Only a bounded 125ms of actual visual-motion time may be bridged.
      // After sleep, rollback, clock-rate change, drain or a new pin no
      // unseen trip may materialize halfway to its destination.
      frameDeparture=r&&previous==='start'&&admission==='start'&&scale===r.scale&&motion>=from&&motion-from<=.125?
        {...r,ms}:null;
      admitFrom=motion;rebindDeparture=null;suspended=false;
    }
    // On a return to fallback don't materialize unseen people halfway along
    // their route. New trips start at their own measured door, on their clock.
    if(previous==='drain'&&admission==='start')admitFrom=motion;
    previous=admission;previousMs=ms;previousScale=scale;previousMotion=motion;
    if(motion>firstExpiry){
      firstExpiry=Infinity;
      for(const [key,row] of admitted){
        if(motion>row.end)admitted.delete(key);else firstExpiry=Math.min(firstExpiry,row.end);
      }
    }
    if(admission==='drain'&&!admitted.size)return [];
    const [x,y,w,h]=view.bounds,people=[];
    if(admission==='start'&&frameViews.length<64&&view.blocks.length<=64)
      frameViews.push({bounds:[x,y,w,h],blocks:view.blocks.slice()});
    for(const block of view.blocks) {
      for(const trip of restorePlan(block)) {
        const q=active(trip,t,scale,motion);
        if(!q||q.x<x||q.x>=x+w||q.y<y||q.y>=y+h)continue;
        if(!ground.clear(trip.p[q.k-1],trip.p[q.k]))continue;
        const id=JSON.stringify([trip.key,trip.i,q.wave,trip.a.id,trip.b.id]);
        const old=admitted.get(id);
        if(old){if(old.invalid||old.proof!==trip.proof){old.invalid=true;continue}}
        else{
          const witnessedDoor=frameDeparture&&q.departAt>=frameDeparture.from&&q.departAt<=motion&&
            !!(frameDeparture.proofs.get(trip.proof)&(q.reverse?2:1));
          if(admission!=='start'||!q.nightAllowed||q.departAt<admitFrom&&!witnessedDoor||admitted.size>=maxLocalTrips)continue;
          admitted.set(id,{end:q.arriveAt,proof:trip.proof,block:trip.key,invalid:false});firstExpiry=Math.min(firstExpiry,q.arriveAt);
        }
        people.push(walker(person,trip,q));
      }
    }
    return people;
  }
  return Object.freeze({sample,suspend,rebindGround,invalidate(){clearPlans();reset()}});
}
