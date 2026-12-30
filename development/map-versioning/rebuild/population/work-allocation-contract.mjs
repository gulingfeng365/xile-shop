// Internal source-only admission for a *new* anonymous model map binding.
// There is no production caller, route endpoint, formal attendance or ledger.
// The owner must verify one immutable mapping manifest, original source claims
// and the complete occupancy for every touched home unit/worksite/shift.
// This reader rechecks geometry/identities/capacities; the owner is NOT replaced
// by a nearby lot search or the design capacity of a room.
import {requirePin,sameRevision,unitId,verifyLot} from '../../../../site/city2d-map-contract.js';
import {housingSlots} from '../../../../site/city2d-rebuild-housing.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {metre} from '../../../../site/city2d-grid.js';
import {verifiedModelRouteSegments,readBoundedModelRoute} from '../../../../site/city2d-anonymous-route-segments.js';
import {ANON_STREET_PIN as P} from '../../../society/world63-current-anonymous-street-reader.mjs';
import {covered} from './geometry.mjs';

export const anonymousWorkAllocationAuthority=Symbol('private verified anonymous model allocation owner');
const maxMembers=10000;
const N=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const S=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const samePoint=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a[0]===b[0]&&a[1]===b[1];
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v)))),x=>x.toString(16).padStart(2,'0')).join('');
const deny=reason=>Object.freeze({ok:false,reason,modelOnly:true,formalPresence:false,actualAttendance:null,formalWrites:0});
const scopeKeys=['manifestHash','sourceRoot','sourceStaticProof','district','epochId','epochAt','pin','allocationVersion'];
const sameScope=(a,b)=>exact(a,scopeKeys)&&exact(b,scopeKeys)&&scopeKeys.every(k=>k==='pin'?sameRevision(a.pin,b.pin):a[k]===b[k]);
const scopeOK=v=>exact(v,scopeKeys)&&v.manifestHash===P.manifestHash&&v.sourceRoot===P.sourceRoot&&H(v.sourceStaticProof)&&S(v.district)&&v.epochId===P.epochId&&v.epochAt===P.epochAt&&!!requirePin(v.pin)&&N(v.allocationVersion,1);
const sourceKeys=['ordinal','householdKey','enterpriseKey','sector','shiftStartMinute','shiftEndMinute'];
const homeKeys=['householdKey','lotId','floor','room','members','capacityProof'];
const workKeys=['enterpriseKey','sector','lotId','shiftStartMinute','shiftEndMinute','capacity','workers','capacityProof'];
const batchKeys=['kind','scope','sourceClaims','households','worksites','modelOnly','formalWrites'];
const validOrd=v=>N(v,1,25000000);
const workerKey=(s,sector,district)=>S(s)&&s.startsWith(district+'-'+sector+'-')&&/^\d+$/.test(s.slice((district+'-'+sector+'-').length));
function intervals(a,b){
 return b<=1440?[[a,b]]:[[a,1440],[0,b-1440]];
}
function withinCapacity(rows,limit){
 const events=[];
 for(const r of rows)for(const [a,b] of intervals(r.shiftStartMinute,r.shiftEndMinute)){
  if(b>a)events.push([a,r.workers.length],[b,-r.workers.length]);
 }
 events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 let n=0;for(const [_,delta] of events){n+=delta;if(n<0||n>limit)return false}return n===0;
}
function publicPath(map,home,work){
 const ground=streetGround(map),path=ground.walk(home.point,work.point,{limit:512}),points=path?.points;
 if(!Array.isArray(points)||points.length<4||points.length>64||
  !samePoint(points[0],home.point)||!samePoint(points[1],home.sidewalk)||
  !samePoint(points.at(-2),work.sidewalk)||!samePoint(points.at(-1),work.point))return null;
 // Exact existing measured pedestrian connectors, including explicit
 // crossing aprons. No short crossing through any numbered parking bay.
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],blocks=map.around([Math.min(a[0],b[0])-8,Math.min(a[1],b[1])-8,
   Math.abs(a[0]-b[0])+16,Math.abs(a[1]-b[1])+16]);
  if(!blocks.length||!ground.clear(a,b)||samePoint(a,b)||
    blocks.some(t=>t.lots.some(l=>l.bays.some(r=>clip(r,a,b,8))))||
    i>1&&i<points.length-1&&!covered(a,b,blocks.flatMap(t=>[...t.walks,...t.crossings,...(t.aprons??[])])))return null;
 }
 const segments=verifiedModelRouteSegments(points),legs=segments?.length>1?segments:undefined,geometry=segments&&readBoundedModelRoute(points,legs);
 if(!geometry||Math.abs(path.distanceM*metre-geometry.total)>=1e-5)return null;
 return {pathPoints:points.map(p=>p.slice()),...(legs?{routeSegments:legs.slice()}:{}),distanceM:path.distanceM};
}

export async function openAnonymousWorkAllocation({expected,batch,map,readPin,verifyOwner,recheckOwner}={},authority){
 if(authority!==anonymousWorkAllocationAuthority||typeof readPin!=='function'||typeof verifyOwner!=='function'||typeof recheckOwner!=='function')return deny('owner-required');
 try{
  // Snapshot supplied data, not external callbacks. No raw original
  // identifiers go into a public scene. All fields are narrowly enumerated.
  const scope=structuredClone(expected),data=structuredClone(batch);
  if(!scopeOK(scope)||!exact(data,batchKeys)||data.kind!=='new-anonymous-work-allocation-v1'||!sameScope(data.scope,scope)||
   data.modelOnly!==true||data.formalWrites!==0||map?.district!==scope.district||!sameRevision(readPin(),scope.pin)||
   !Array.isArray(data.sourceClaims)||!Array.isArray(data.households)||!Array.isArray(data.worksites)||
   !data.sourceClaims.length||data.sourceClaims.length>maxMembers||data.households.length>maxMembers||
   data.worksites.length>maxMembers)return deny('scope-or-batch');
  const digest=await sha(data);
  // The trusted owner verifies the original source identity claims and
  // all mappings + capacity proofs across partitions, not just this slice.
  async function current(initial=false){
   if(!sameRevision(readPin(),scope.pin))return false;
   // Opening proves full bytes once. Thereafter the owner rechecks only
   // the same immutable digest, revision and revocation; no full-roster replay.
   const v=initial?await verifyOwner(structuredClone(scope),digest,structuredClone(data)):
    await recheckOwner(structuredClone(scope),digest);
   return v?.verified===true&&v.kind==='anonymous-model-allocation-owner-v1'&&
    v.allocationDigest===digest&&v.completeTouchedUnits===true&&v.completeTouchedWorksiteShifts===true&&
    v.originalSourceClaimsVerified===true&&v.capacityProofsVerified===true&&
    v.modelOnly===true&&v.formalWrites===0&&sameRevision(readPin(),scope.pin);
  }
  if(!await current(true))return deny('allocation-proof');
  const source=new Map(),people=new Map(),homes=new Set(),units=new Set(),assigned=new Map(),siteRows=new Map(),enterpriseLots=new Map(),enterpriseShifts=new Set();
  for(const q of data.sourceClaims){
   if(!exact(q,sourceKeys)||!validOrd(q.ordinal)||source.has(q.ordinal)||!S(q.householdKey)||
    !(q.enterpriseKey===null&&q.sector===null&&q.shiftStartMinute===null&&q.shiftEndMinute===null||
      N(q.sector,0,11)&&workerKey(q.enterpriseKey,q.sector,scope.district)&&
      N(q.shiftStartMinute,0,1439)&&N(q.shiftEndMinute,q.shiftStartMinute+1,q.shiftStartMinute+1440)))return deny('source-claim');
   source.set(q.ordinal,q);
  }
  for(const h of data.households){
   if(!exact(h,homeKeys)||!S(h.householdKey)||homes.has(h.householdKey)||!S(h.lotId)||!N(h.floor,1,200)||!S(h.room)||
    !H(h.capacityProof)||!Array.isArray(h.members)||!h.members.length||h.members.length>maxMembers)return deny('household');
   const lot=map.locate(h.lotId),key=unitId(h.lotId,h.room);
   if(!lot||lot.id!==h.lotId||lot.district!==scope.district||lot.spec.kind!=='housing'||units.has(key))return deny('home-unit');
   verifyLot(lot);
   const slot=housingSlots(lot.spec,h.floor).find(u=>u.room===h.room);
   if(!slot||!N(slot.people,1)||h.members.length>slot.people)return deny('home-overbook');
   homes.add(h.householdKey);units.add(key);
   for(const ordinal of h.members){
    if(!validOrd(ordinal)||people.has(ordinal)||source.get(ordinal)?.householdKey!==h.householdKey)return deny('home-member');
    people.set(ordinal,lot);
   }
  }
  if(people.size!==source.size)return deny('incomplete-household');
  for(const w of data.worksites){
   if(!exact(w,workKeys)||!N(w.sector,0,11)||!workerKey(w.enterpriseKey,w.sector,scope.district)||!S(w.lotId)||
    !N(w.shiftStartMinute,0,1439)||!N(w.shiftEndMinute,w.shiftStartMinute+1,w.shiftStartMinute+1440)||
    !H(w.capacityProof)||!N(w.capacity,1)||!Array.isArray(w.workers)||!w.workers.length||w.workers.length>w.capacity)return deny('worksite');
   const lot=map.locate(w.lotId);
   if(!lot||lot.id!==w.lotId||lot.district!==scope.district||lot.spec.kind!=='service'||!N(lot.spec.workstations,1)||w.capacity>lot.spec.workstations)return deny('worksite-capacity');
   verifyLot(lot);
   const shift=w.enterpriseKey+'|'+w.shiftStartMinute+'|'+w.shiftEndMinute;
   if(enterpriseShifts.has(shift)||enterpriseLots.has(w.enterpriseKey)&&enterpriseLots.get(w.enterpriseKey)!==lot.id)return deny('duplicate-enterprise-binding');
   enterpriseShifts.add(shift);enterpriseLots.set(w.enterpriseKey,lot.id);
   const rows=siteRows.get(lot.id)??[];rows.push(w);siteRows.set(lot.id,rows);
   for(const ordinal of w.workers){
    const claim=source.get(ordinal);
    if(!validOrd(ordinal)||assigned.has(ordinal)||!people.has(ordinal)||claim?.enterpriseKey!==w.enterpriseKey||claim?.sector!==w.sector||
      claim.shiftStartMinute!==w.shiftStartMinute||claim.shiftEndMinute!==w.shiftEndMinute)return deny('worksite-member');
    assigned.set(ordinal,{lot,row:w});
   }
  }
  for(const [id,rows] of siteRows)if(!withinCapacity(rows,map.locate(id).spec.workstations))return deny('worksite-overbook');
  if(!await current())return deny('allocation-changed');
  return Object.freeze({ok:true,kind:'anonymous-work-allocation-validated-v1',modelOnly:true,formalPresence:false,actualAttendance:null,formalWrites:0,
   allocationDigest:digest,people:people.size,workers:assigned.size,
   async geometryRequest(ordinal,key){
    if(key!==anonymousWorkAllocationAuthority||!assigned.has(ordinal))return deny('owner-or-assignment');
    try{
     if(!await current())return deny('allocation-changed');
     const home=people.get(ordinal),{lot:work,row}=assigned.get(ordinal),path=publicPath(map,home,work);
     if(!path)return deny('no-verified-public-route');
     if(!await current())return deny('allocation-changed');
     // This is a geometric request, never a current travel/activity plan.
     // A separate sealed-phase owner must prove every actual model time.
     return Object.freeze({ok:true,kind:'new-model-work-route-geometry-v1',allocationDigest:digest,
      modelOnly:true,newModelAssignment:true,formalPresence:false,actualAttendance:null,formalWrites:0,
      pin:structuredClone(scope.pin),homeLot:home.id,workLot:work.id,
      shiftStartMinute:row.shiftStartMinute,shiftEndMinute:row.shiftEndMinute,
      routeProof:'verified-public-walk-no-car-lane-v1',...path});
    }catch{return deny('unverified-route')}
   }
  });
 }catch{return deny('allocation-unverified')}
}
