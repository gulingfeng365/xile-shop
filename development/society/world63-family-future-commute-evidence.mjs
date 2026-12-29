// Actual bounded generated-NPC household future shift & rented-home inputs.
// Does not extrapolate today's appointment, model routines, historic arrival,
// or a home/office pair into a future commute or required vehicle journeys.
import {readFamily,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {currentWorldHead} from './world63-family-mobility-decision-core.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {readFormalNpcScheduledReservations,formalNpcScheduledReadAuthority} from './world63-formal-npc-work-completion-owner.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {width,originY} from '../../site/city2d-region.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {streetEntry} from './world63-workplace-door.mjs';
import {workplaceSpace} from './world63-workplace-space.mjs';
export const familyFutureCommuteEvidenceAuthority=Symbol('private actual family future commute input evidence');
const token=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const pos=n=>nat(n)&&n>0;
const read=(db,s,...a)=>db.prepare(s).bind(...a).first();
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const eq=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const none=(reason,more={})=>({ready:false,reason,scopeOnly:true,completeSchedule:false,requiredTrips:null,futureScheduleVerified:false,alternativeCoverageVerified:false,
 actualAttendanceVerified:false,actualTripsVerified:false,authorizesPay:false,authorizesPurchase:false,writes:0,...more});
const own=(v,q)=>v?.ok&&v.nativeMarketAccount&&v.current?.household===q.householdId&&v.current.lifeState==='active'&&v.current.age>=18&&
 eq(v,q,['epochId','epochAt','ordinal','cid','generation','memberRevision','worldVersion','worldMs'])&&v.memberHash===q.stateHash;
async function currentHome(db,q,v,map){
 const l=v.actor?.lease,h=v.actor?.homeRevision;
 if(!l||v.actor?.homeTitle||!pos(h)||!nat(l.unit)||!wards[l.unit]||!pos(l.until)||!token(l.home))return null;
 const tick=await read(db,"SELECT json_extract(body,'$.tick') tick FROM society_world WHERE singleton=1 AND version=?",q.worldVersion);
 // Native market lease expiry is in absolute original elapsed shift ticks.
 if(!nat(tick?.tick)||tick.tick!==Math.floor(q.worldMs/shiftMs)||l.until<=tick.tick||!nat(l.until*shiftMs))return null;
 const unit=apartment(l.unit);
 if(unit.city!==l.city||unit.id!==l.door||l.home!==l.door+'#'+l.room||l.room!==l.floor+'01'||!pos(l.floor))return null;
 if(v.current.homeId!=null&&v.current.homeId!==l.home)return null;
 const proofs=(await db.prepare(`SELECT a.request_id,a.proof_id,a.actor_revision,a.actor_next,a.firm_key,a.world_version,a.world_ms,r.delta,r.version,r.world_ms posted_ms
  FROM society_npc_economic_authorizations a JOIN society_receipts r ON r.actor=a.principal_key AND r.request_id=a.request_id
  WHERE a.principal_key=? AND a.kind='npc-rent' AND r.command='npc-rent' AND a.delta=r.delta AND a.delta<0 AND r.version=a.world_version+1
  AND r.version<=? AND r.world_ms=a.world_ms AND r.world_ms<=? AND json_extract(a.actor_next,'$.homeRevision')=? LIMIT 2`)
  .bind(v.principalKey,q.worldVersion,q.worldMs,h).all()).results;
 const r=proofs?.length===1?proofs[0]:null,after=parse(r?.actor_next);
 if(!r||!token(r.proof_id)||!token(r.request_id)||!nat(r.actor_revision)||r.actor_revision+1>v.actorRevision||
  r.firm_key!==String(l.city*12+9)||JSON.stringify(after?.lease)!==JSON.stringify(l)||after?.homeRevision!==h)return null;
 // Same actual native holder's rented unit; not proof of physical occupancy
 // or an entire multi-member household living there.
 const tile=map.at(unit.i*width,originY(unit.j)),lot=tile?.lots?.find(a=>a.plotId===unit.id),door=tile?.stops?.[unit.id];
 if(!lot||!door||lot.use!=='residential'||lot.site||lot.closed||![...residentialUnits(lot)].some(x=>x.home===l.home&&x.floor===l.floor))return {rightVerified:true,doorVerified:false,untilWorldMs:l.until*shiftMs};
 const entry=streetEntry(map,{tile,door,facing:lot.facing});
 if(!entry)return {rightVerified:true,doorVerified:false,untilWorldMs:l.until*shiftMs};
 return {rightVerified:true,doorVerified:true,city:l.city,untilWorldMs:l.until*shiftMs,door:unit.id,point:entry.position,
  sourceDigest:await hash([v.principalKey,r.proof_id,r.version,h,l,entry.position])};
}
function actualWorkPosition(map,s){
 // Require the exact original workstation rather than a firm or
 // address-only decorative label. Other worksite categories stay unknown.
 const match=/^(district-\d{1,2}-\d{1,2}|front-\d{1,2}-\d{1,5}):(\d+)\/(.+)$/.exec(s.siteId);
 if(!match)return null;
 const [,plot,floor]=match,space=workplaceSpace(map,plot,+floor);
 if(!space||space.city!==s.city||space.sector!==s.sector||!space.entrance?.position)return null;
 if(plot.startsWith('district-')&&plot!=='district-'+s.city+'-'+s.sector)return null;
 if(plot.startsWith('front-')&&String(map.venues?.get(plot)?.firm)!==s.firmKey)return null;
 if(!space.stations?.some(x=>x.id===s.siteId&&x.roles?.includes(s.roleKey)))return null;
 return {door:plot,point:space.entrance.position};
}
export async function readFamilyFutureCommuteEvidence(env,q,authority){
 if(authority!==familyFutureCommuteEvidenceAuthority||!env?.XILE_DB?.prepare||q?.sourceKind!=='generated-npc')return null;
 try{
  const db=env.XILE_DB;
  if(!await currentWorldHead(db,q))return none('current-formal-head-unavailable');
  const family=await readFamily(db,q),member=family?.members.find(x=>x.ordinal===q.ordinal);
  if(!member||member.sourceKind!=='generated-npc'||member.cid!==q.cid||member.generation!==q.generation||
    member.revision!==q.memberRevision||member.stateHash!==q.stateHash)return none('current-family-member-unavailable');
  const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
  if(!own(v,q))return none('current-formal-principal-unavailable');
  const schedule=await readFormalNpcScheduledReservations(db,q,formalNpcScheduledReadAuthority);
  if(!schedule?.verified)return none('original-future-reservation-unavailable');
  const topology=await readFormalSceneTopology(env,q,formalMotionContextAuthority);
  if(!topology?.map||topology.topologyHash!==q.topologyHash)return none('current-topology-unavailable',{verifiedScheduledShifts:schedule.shifts.length});
  const h=await currentHome(db,q,v,topology.map),pairs=[];
  for(const s of schedule.shifts){
   const work=actualWorkPosition(topology.map,s);
   if(!work||!h?.doorVerified||h.untilWorldMs<=s.shiftEnd||work.door===h.door)continue;
   // The pairing proves a possible home/work origin-destination pair and
   // reserved shift, NOT that the actor is at home, will make this journey,
   // whether an existing transit mode covers it, or a return leg.
   pairs.push({shiftStart:s.shiftStart,shiftEnd:s.shiftEnd,sourceDigest:await hash([s.sourceDigest,h.sourceDigest,work.door,work.point,q.topologyHash])});
  }
  const final=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority),finalSchedule=await readFormalNpcScheduledReservations(db,q,formalNpcScheduledReadAuthority),
   finalTopology=await readFormalSceneTopology(env,q,formalMotionContextAuthority);
  if(!own(final,q)||v.actorRevision!==final.actorRevision||JSON.stringify(finalSchedule)!==JSON.stringify(schedule)||
   !sameFamilySnapshot(db,family,await readFamily(db,q))||finalTopology?.topologyHash!==q.topologyHash||!await currentWorldHead(db,q))
   return none('future-commute-evidence-changed');
  return none('independent-current-future-trip-plan-and-mode-coverage-unavailable',{
    source:'original-reserved-shift-and-native-rented-home-v1',verifiedScheduledShifts:schedule.shifts.length,
    verifiedHolderRight:!!h?.rightVerified,verifiedHomeDoor:!!h?.doorVerified,verifiedHomeWorkPairs:pairs.length,
    horizonWorldMs:schedule.horizon,planningEvidenceDigest:await hash([q.epochId,q.epochAt,q.worldVersion,q.worldMs,q.memberRevision,q.stateHash,pairs]),
    unknownReasons:['actual-departure-origin','future-travel-plan','alternative-service-capacity-and-fare','existing-fleet-coverage','other-household-legs-and-members']});
 }catch{return none('future-commute-evidence-unavailable')}
}

