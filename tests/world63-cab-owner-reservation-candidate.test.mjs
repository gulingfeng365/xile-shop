import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {cabOwnerCandidateScope as scope,openCabOwnerReservationCandidate,verifyCabOwnerEvidence} from '../development/society/world63-cab-owner-reservation-candidate.mjs';
const ddl=readFileSync(new URL('../database/candidates/cab-owner-reservation-candidate.sql',import.meta.url),'utf8');
const existing=readFileSync(new URL('../database/migrations/city2d-society.sql',import.meta.url),'utf8');
const id='12345678-1234-4234-8234-123456789abc',id2='12345678-1234-4234-8234-123456789abd',a={uid:'synth-a',cid:'synth-cid-a',generation:1},b={uid:'synth-b',cid:'synth-cid-b',generation:1};
const req=(passenger=a,vehicleId=id,reservation='r1')=>({id:reservation,passenger,vehicleId,mode:'taxi'});
const initial={epochId:'synthetic.cab.owner.contract',version:1,worldMs:1000,motionMs:100,paused:false};
function evidence(q,h){
 const item=(source,ref,extra)=>({source,ref,revision:1,readOnly:true,...h,...extra});
 const base={vehicleId:q.vehicleId,city:0};
 return {scope,synthetic:true,
 identity:item('authenticated-passenger-owner','identity-ref',{...q.passenger,active:true,inJourney:false}),
 operator:item('business-licence-owner','operator-ref',{operatorId:'operator-1',mode:q.mode,status:'active',validFrom:0,validUntil:100000000,city:0}),
 title:item('original-vehicle-title-owner','title-ref-'+q.vehicleId,{...base,ownerKind:'enterprise',ownerId:'operator-1',tenure:'owned',serviceable:true,duplicate:false,seats:4}),
 assignment:item('attendance-and-driver-assignment-owner','assignment-'+q.vehicleId,{...base,operatorId:'operator-1',driver:{uid:'driver-own',cid:'driver-cid',generation:1},mode:q.mode,onDuty:true,qualified:true,validFrom:0,validUntil:100000000}),
 parking:item('parking-owner','parking-'+q.vehicleId,{...base,available:true,mapRevision:'map-ref',spaceRef:'space-'+q.vehicleId,legal:true}),
 movement:item('dynamic-vehicle-motion-owner','motion-'+q.vehicleId,{...base,operatorId:'operator-1',mapRevision:'map-ref',spaceRef:'space-'+q.vehicleId,atActualBay:true,freeSeats:4,unoccupied:true,sampleMotionMs:h.motionMs}),
 route:item('surveyed-current-route-owner','route-ref',{city:0,mapRevision:'map-ref',fullHull:true,pickupDoor:true,exitDoor:true,from:'stop-a',to:'stop-b'})}
}
function fixture(change=(q,h)=>evidence(q,h)){
 const d=new DatabaseSync(':memory:');d.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE bank_accounts(user_id TEXT,deposit INTEGER,frozen INTEGER);'+existing+ddl);
 let h={...initial},calls=0;
 const put=()=>d.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(h.version,JSON.stringify({format:2,now:h.worldMs,cabOwnerCandidateScope:scope,cabOwnerCandidateEpoch:h.epochId,cabOwnerCandidateMotionMs:h.motionMs,cabOwnerCandidatePaused:h.paused}));put();
 const formal=new DatabaseSync(':memory:');formal.exec('CREATE TABLE sentinel(n INTEGER); INSERT INTO sentinel VALUES(99)');
 const db={prepare(sql){const s=d.prepare(sql);return {bind(...v){return {async first(){return s.get(...v)}}}}}};
 const authority=(q,x)=>{calls++;return change(q,x)};
 const candidate=openCabOwnerReservationCandidate({scope,db,formalDb:formal,readHead:()=>({...h}),readAuthority:authority});
 return {d,formal,db,candidate,calls:()=>calls,h:()=>h,advance(update){h={...h,...update};put()},rows:()=>d.prepare('SELECT * FROM cab_owner_candidate_reservations ORDER BY reservation_id').all(),close(){d.close();formal.close()}};
}
function no(r){assert.equal(r.ok,false);assert.equal(r.formal,false);assert.equal(r.paymentAllowed,false);assert.equal(r.boardAllowed,false)}
test('actual existing schema + isolated additive reference-only reservation; unique replay no formal fare',async()=>{const f=fixture();const q=req();let r=await f.candidate.reserve(q);assert.equal(r.code,'reserved');assert.equal(r.paymentAllowed,false);assert.equal((await f.candidate.reserve(q)).code,'replayed');assert.equal(f.rows().length,1);assert.equal(f.rows()[0].status,'waiting');assert.equal(f.rows()[0].owner_licence_ref,undefined);assert.equal(f.rows()[0].operator_licence_ref,'operator-ref');no(f.candidate.board());assert.equal(f.d.prepare('SELECT count(*) n FROM bank_accounts').get().n,0);assert.equal(f.d.prepare('SELECT count(*) n FROM society_receipts').get().n,0);assert.equal(f.formal.prepare('SELECT n FROM sentinel').get().n,99);f.close()});
test('missing, private/household/rental title, expired permit, wrong driver, stale motion, wrong rank/map, geometry and fabricated source claims fail closed',async()=>{const cases=[e=>({...e,operator:null}),e=>({...e,title:{...e.title,ownerKind:'household'}}),e=>({...e,title:{...e.title,tenure:'rental'}}),e=>({...e,operator:{...e.operator,validUntil:1000}}),e=>({...e,assignment:{...e.assignment,onDuty:false}}),e=>({...e,movement:{...e.movement,sampleMotionMs:99}}),e=>({...e,parking:{...e.parking,spaceRef:'wrong'}}),e=>({...e,route:{...e.route,pickupDoor:false}}),e=>({...e,operator:{...e.operator,source:'client-taxi-claim'}}),e=>({...e,synthetic:false}),e=>({...e,title:{...e.title,duplicate:true}}),e=>({...e,assignment:{...e.assignment,driver:a}})];
 for(const mutate of cases){const f=fixture((q,h)=>mutate(evidence(q,h)));no(await f.candidate.reserve(req()));assert.equal(f.rows().length,0);f.close()}});
test('concurrent distinct passengers on one car, one passenger two cars, and old-life account active all mutually exclusive',async()=>{for(const qs of [[req(a,id,'r1'),req(b,id,'r2')],[req(a,id,'r1'),req(a,id2,'r2')],[req(a,id,'r1'),req({...a,generation:2,cid:'synth-new'},id2,'r2')]]){const f=fixture();const r=await Promise.all(qs.map(q=>f.candidate.reserve(q)));assert.equal(r.filter(x=>x.ok).length,1);assert.equal(f.rows().length,1);f.close()}});
test('concurrent identical request is idempotent, never two reservations',async()=>{const f=fixture();const q=req();const r=await Promise.all([f.candidate.reserve(q),f.candidate.reserve(q)]);assert.equal(r.filter(x=>x.ok).length,2);assert.equal(f.rows().length,1);assert.equal(r.filter(x=>x.code==='reserved').length,1);f.close()});
test('same request id cannot be replayed for new vehicle, mode, generation or owner; cancel and rebook one at a time',async()=>{const f=fixture(),q=req();assert.equal((await f.candidate.reserve(q)).ok,true);for(const x of [{...q,vehicleId:id2},{...q,mode:'ridehail'},{...q,passenger:{...a,generation:2}}])no(await f.candidate.reserve(x));no(await f.candidate.release({...q,op:'expire'}));assert.equal((await f.candidate.release({...q,op:'cancel'})).code,'cancelled');no(await f.candidate.reserve(q));assert.equal((await f.candidate.reserve(req(b,id,'r2'))).ok,true);assert.equal(f.rows().map(x=>x.status).join(','),'cancelled,waiting');f.close()});
test('expired waiting reservation does not release car until current owner verifies same title and safe physical bay',async()=>{let changed=false;const f=fixture((q,h)=>{const r=evidence(q,h);if(changed)r.parking.ref='different-bay';return r});const q=req();assert.equal((await f.candidate.reserve(q)).ok,true);f.advance({version:2,worldMs:1010,motionMs:90100});no(await f.candidate.reserve(req(b,id,'r2')));changed=true;no(await f.candidate.release({...q,op:'expire'}));assert.equal(f.rows()[0].status,'waiting');changed=false;assert.equal((await f.candidate.release({...q,op:'expire'})).code,'expired');assert.equal((await f.candidate.reserve(req(b,id,'r2'))).ok,true);f.close()});
test('head changes and DB marker loss fail closed; SQL constraint/trigger failure rolls insertion back',async()=>{let f=fixture((q,h)=>{f.advance({version:2});return evidence(q,h)});no(await f.candidate.reserve(req()));assert.equal(f.rows().length,0);f.close();f=fixture();f.d.exec("UPDATE society_world SET body='{}'");no(await f.candidate.reserve(req()));assert.equal(f.rows().length,0);f.close();f=fixture();f.d.exec("CREATE TRIGGER force_cab_rollback BEFORE INSERT ON cab_owner_candidate_reservations BEGIN SELECT RAISE(ABORT,'synthetic failed fence'); END;");no(await f.candidate.reserve(req()));assert.equal(f.rows().length,0);assert.equal(f.formal.prepare('SELECT n FROM sentinel').get().n,99);f.close()});
test('SQL fence catches head race after last source verification and before insertion',async()=>{const f=fixture();const db={prepare(sql){if(sql.startsWith('INSERT OR IGNORE INTO cab_owner_candidate_reservations'))f.d.exec('UPDATE society_world SET version=2');return f.db.prepare(sql)}};const c=openCabOwnerReservationCandidate({scope,db,formalDb:f.formal,readHead:()=>f.h(),readAuthority:evidence});no(await c.reserve(req()));assert.equal(f.rows().length,0);f.close()});
test('requires explicit isolated scope and distinct formal db; no actual formal mode activated',()=>{const f=fixture();for(const o of [{scope:'formal'},{scope,formalDb:f.db},{scope,formalDb:null}])assert.throws(()=>openCabOwnerReservationCandidate({scope,db:f.db,formalDb:f.formal,readHead:()=>initial,readAuthority:evidence,...o}));f.close()});

test('a different bay, motion receipt, driver or permit cannot inherit or release the original reservation',async()=>{
 for(const kind of ['parking','movement','assignment','operator','route']){
  let changed=false;
  const f=fixture((q,h)=>{const e=evidence(q,h);if(changed)e[kind].ref+='-other';return e});
  try{
   const q=req();assert.equal((await f.candidate.reserve(q)).code,'reserved');
   changed=true;no(await f.candidate.reserve(q));no(await f.candidate.release({...q,op:'cancel'}));
   assert.equal(f.rows()[0].status,'waiting');
   changed=false;assert.equal((await f.candidate.release({...q,op:'cancel'})).code,'cancelled');
  }finally{f.close()}
 }
});
test('replay is checked against a concurrent cancellation and the exact motion fence',async()=>{
 for(const edit of [
  "UPDATE cab_owner_candidate_reservations SET status='cancelled'",
  "UPDATE society_world SET body=json_set(body,'$.cabOwnerCandidateMotionMs',101)",
  "UPDATE society_world SET body=json_set(body,'$.cabOwnerCandidatePaused',json('true'))"
 ]){
  const f=fixture();
  try{
   const q=req();assert.equal((await f.candidate.reserve(q)).code,'reserved');
   const db={prepare(sql){
    if(sql.startsWith('SELECT 1 ok FROM cab_owner_candidate_reservations WHERE reservation_id=? AND'))f.d.exec(edit);
    return f.db.prepare(sql)
   }};
   const c=openCabOwnerReservationCandidate({scope,db,formalDb:f.formal,readHead:()=>f.h(),readAuthority:evidence});
   no(await c.reserve(q));assert.equal(f.rows().length,1);
  }finally{f.close()}
 }
});
test('a different generation of the passenger account cannot be its own driver',async()=>{
 const f=fixture((q,h)=>{
  const e=evidence(q,h);
  e.assignment.driver={...q.passenger,cid:'synth-other-life',generation:q.passenger.generation+1};
  return e;
 });
 try{no(await f.candidate.reserve(req()));assert.equal(f.rows().length,0)}
 finally{f.close()}
});
