import {westStationHallVisits} from './west-station-visit.mjs';

const string=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const revision=v=>Number.isSafeInteger(v)&&v>=0;
const keys=['world','epoch','mapRevision','uid','cid','generation'];
const scopeOf=v=>v&&keys.slice(0,-1).every(k=>string(v[k]))&&revision(v.generation)
 ?Object.freeze(Object.fromEntries(keys.map(k=>[k,v[k]]))):null;
const same=(scope,v)=>!!scope&&!!v&&keys.every(k=>scope[k]===v[k]);

// No HTTP entry. resolveActor must use existing official session/role/epoch;
// snapshotPhysicalAndVisit must read a complete committed server motion head and
// that actor's visit in one validated snapshot; neither may use presence or
// client coordinates. commitIfCurrent must compare current scope, motion
// revision AND visit revision in the same write transaction. A failed compare
// discards the answer, never retries a stale event or writes back across roles.
export function createWestStationVisitAdapter({clock,resolveActor,snapshotPhysicalAndVisit,commitIfCurrent}){
 if([clock,resolveActor,snapshotPhysicalAndVisit,commitIfCurrent].some(fn=>typeof fn!=='function'))
  throw new TypeError('trusted motion and atomic persistence adapters required');
 const load=async session=>{
  const scope=scopeOf(await resolveActor(session));
  if(!scope)return null;
  const snapshot=await snapshotPhysicalAndVisit(scope);
  if(!snapshot||snapshot.source!=='physical-motion-worker-v1'||snapshot.complete!==true||
     !same(scope,snapshot.scope)||!revision(snapshot.motionRevision)||!revision(snapshot.visitRevision)||
     !same(scope,snapshot.event))return null;
  const visit=snapshot.visit;
  if(visit&&(!same(scope,visit.scope)||!revision(visit.motionRevision)||visit.motionRevision>snapshot.motionRevision||!visit.record))return null;
  return {scope,snapshot,visit,domain:westStationHallVisits({clock,readVerifiedStep:async()=>snapshot.event})};
 };
 return Object.freeze({
  async updateFromMotion(session){
   const input=await load(session);
   if(!input)return null;
   const {scope,snapshot,visit,domain}=input;
   if(visit?.motionRevision===snapshot.motionRevision)return null;
   const record=await domain.advance(scope,visit?.record);
   if(!record||!same(scope,await resolveActor(session)))return null;
   const saved=await commitIfCurrent(scope,{motionRevision:snapshot.motionRevision,visitRevision:snapshot.visitRevision,
    visit:{scope,motionRevision:snapshot.motionRevision,record}});
   return saved===true?{state:record.state,motionRevision:snapshot.motionRevision}:null;
  },
  async readVisual(session){
   const input=await load(session);
   if(!input)return null;
   const {scope,snapshot,visit,domain}=input;
   if(visit?.motionRevision!==snapshot.motionRevision||visit.record.sequence!==snapshot.event.sequence||
      !same(scope,await resolveActor(session)))return null;
   const view=domain.resume(scope,visit.record);
   // An eventual UI must additionally discard obsolete async reads by scope
   // and motionRevision. A visual response is not accepted presence evidence.
   return view?{...view,motionRevision:snapshot.motionRevision}:null;
  }
 });
}
