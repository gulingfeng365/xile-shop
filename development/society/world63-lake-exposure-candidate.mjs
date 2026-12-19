// Dormant until an internal motion authority can attest a continuous path.
// A projected position, browser animation or two unrelated samples cannot
// certify any of the intervals in this module.
import {national,coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';

const tickWindow=6*60_000;
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const idPattern=/^[-a-zA-Z0-9_:]{8,80}$/;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const lakeX=(coreI+1)*width,lakeY=streetTop(coreJ+1);
const [u,v]=parkLakeSurface;
const owned=(s,id)=>typeof id==='string'&&Object.hasOwn(s.people??{},id)?s.people[id]:null;

function lakeGeometry(officialWorld){
 if(!national||typeof officialWorld?.at!=='function')return null;
 const tile=officialWorld.at(lakeX+u,lakeY+v);
 if(tile?.lake!==true||tile.x!==lakeX||tile.y!==lakeY||!int(tile.key,1)||
    tile.water?.length!==4||parkLakeSurface.some((n,i)=>n!==tile.water[i])||
    !Array.isArray(tile.boxes)||tile.streetLights!==undefined&&!Array.isArray(tile.streetLights))return null;
 const features=[...tile.boxes,...(tile.streetLights??[]).map(q=>q.base)];
 if(features.some(b=>!Array.isArray(b)||b.length<4||!b.slice(0,4).every(Number.isFinite)||b[2]<0||b[3]<0))
  return null;
 // Conservatively keep the full fixture envelopes, including overhead signs.
 // This is stricter than local walking, never a way around a physical obstacle.
 const boxes=features.map(([x,y,w,h])=>[tile.x+x-8,tile.y+y-8,tile.x+x+w+8,tile.y+y+h+8]);
 return {tile,boxes};
}

function meetsBox(from,to,[left,top,right,bottom]){
 let lo=0,hi=1;
 for(const [axis,low,high] of [[0,left,right],[1,top,bottom]]){
  const d=to[axis]-from[axis];
  if(d===0){
   if(from[axis]<low||from[axis]>high)return false;
   continue;
  }
  const a=(low-from[axis])/d,b=(high-from[axis])/d;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  if(hi<lo)return false;
 }
 return true;
}

function provesDeep(world,{tile,boxes},record){
 const {segments,from,at}=record;
 if(!Array.isArray(segments)||segments.length===0||segments.length>64||!int(from,0,at-1)||at-from>tickWindow)
  return false;
 let last=from,lastEnd=null;
 const deep=p=>lakeFooting(tile,p[0],p[1])?.kind==='deep'&&world.at(p[0],p[1])===tile&&
  !blocker('street',p[0],p[1],world,true,true);
 for(const span of segments){
  if(!span||span.from!==last||!int(span.to,last+1,at)||!point(span.start)||!point(span.end)||
     lastEnd&&!same(lastEnd,span.start)||!['held','linear'].includes(span.motion)||
     span.motion==='held'&&!same(span.start,span.end))return false;
  // The official inner ellipse is convex. Its two endpoints certify the
  // whole chord only when this input is an independently attested linear
  // segment (or a held pose). Never interpolate arbitrary endpoint reports.
  if(!deep(span.start)||!deep(span.end)||boxes.some(box=>meetsBox(span.start,span.end,box)))
   return false;
  last=span.to;lastEnd=span.end;
 }
 return last===at;
}

// Neither officialWorld nor lookup may come from an HTTP request. The lookup
// must come from the actual server-controlled movement source for this game
// snapshot, including continuous route segments. Only the isolated fixture
// provides such a lookup today. This function does not write, deduce a source
// from presence, change position, or advance the official clock.
export async function stageWorld63LakeExposure(snapshot,{exposureId,clock,policy}={},authority){
 const no=reason=>({applied:false,reason});
 if(typeof authority?.lookup!=='function'||!authority.officialWorld)return no('no-trusted-path');
 const {state,version}=snapshot??{};
 if(policy!==world63LifePolicy||clock?.paused!==false||clock.rate!==50||
    !int(clock.worldMs)||!int(clock.revision)||state?.now!==clock.worldMs||!int(version,1))
  return no('clock-policy-or-snapshot');
 if(typeof exposureId!=='string'||!idPattern.test(exposureId))return no('unknown-exposure-reference');
 let record,geometry;
 try{
  record=await authority.lookup(Object.freeze({exposureId,worldVersion:version,clockRevision:clock.revision}));
  geometry=lakeGeometry(authority.officialWorld);
 }catch{return no('authority-unavailable')}
 if(!geometry)return no('official-lake-unavailable');
 if(!record||record.exposureId!==exposureId||record.worldVersion!==version||record.clockRevision!==clock.revision||
    record.kind!=='continuous-foot-immersion'||record.room!=='street'||record.at!==state.now||
    !int(record.sequence,1))return no('unverified-or-stale-path');
 const actor=owned(state,record.actor);
 if(!actor?.cid||typeof actor.cid!=='string'||record.cid!==actor.cid||
    !int(record.generation,1)||record.generation!==(actor.generation??1))return no('unmatched-life');
 try{
  if(!provesDeep(authority.officialWorld,geometry,record))return no('not-continuously-in-real-deep-water');
 }catch{return no('authority-unavailable')}
 const effect=applyWorld63SceneVitals(actor,{kind:'water',cid:actor.cid,generation:record.generation,
  sequence:record.sequence,at:record.at,from:record.from,depth:'deep'},clock,policy);
 if(!effect.applied)return no(effect.reason);
 return {applied:true,expectedVersion:version,at:record.at,injury:effect.injury,
  receipt:{actor:'',delta:0,requestId:'sys:verified-lake-exposure:'+exposureId},
  state:{...state,people:{...state.people,[record.actor]:effect.actor}}};
}


// The isolated continuation preview consumes the same real park-lake
// geometry. This does not authenticate a motion record: its private host
// must bind the returned observation to the current in-game scene first.
export function readWorld63LakeSafetyFooting(officialWorld,record){
 const geometry=lakeGeometry(officialWorld);
 if(!geometry||!['continuous-foot-immersion','continuous-footing'].includes(record?.kind)||record.room!=='street')return null;
 const {tile,boxes}=geometry,{segments,from,at}=record;
 if(!Array.isArray(segments)||segments.length<1||segments.length>64||!int(from,0,at-1)||
    !int(at)||at-from>tickWindow)return null;
 let last=from,prior=null,start=null;
 const validFoot=p=>point(p)&&officialWorld.at(...p)===tile&&
    !blocker('street',...p,officialWorld,true,true);
 for(const segment of segments){
  if(!segment||segment.from!==last||!int(segment.to,last+1,at)||
     !validFoot(segment.start)||!validFoot(segment.end)||
     prior&&!same(prior,segment.start)||!['linear','held'].includes(segment.motion)||
     segment.motion==='held'&&!same(segment.start,segment.end)||
     boxes.some(box=>meetsBox(segment.start,segment.end,box)))return null;
  start??=segment.start;last=segment.to;prior=segment.end;
 }
 if(last!==at)return null;
 const region=lakeFooting(tile,...prior)?.kind??'dry';
 if(region==='dry'&&tailBlocked())return null;
 return Object.freeze({region,completeDeep:region==='deep'&&provesDeep(officialWorld,geometry,record),
  start:Object.freeze([...start]),end:Object.freeze([...prior])});
 function tailBlocked(){return blocker('street',...prior,officialWorld,true)}
}
