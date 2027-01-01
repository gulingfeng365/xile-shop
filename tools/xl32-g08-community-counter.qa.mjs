import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {communityScope as scope} from '../development/society/world63-health-service-community.mjs';
import {openCommunityWork} from '../development/society/world63-health-service-community-work.mjs';
import {roleCatalogForSector} from '../site/city2d-occupation-catalog.js';
import {createPilotSceneOwner} from '../development/society/world63-occupation-pilot-scene.mjs';
import {reviewCommunityOwner} from './xl32-g08-community-shadow.mjs';

const ok=t=>{assert.equal(t?.ok,true,JSON.stringify(t));return t};
const read=name=>readFileSync(new URL('../development/society/world63-health-service-community-'+name+'.sql',import.meta.url),'utf8');
export function newCounter(){
 return {template(source){
  assert.equal(createHash('sha256').update(source).digest('hex'),'1bd28f643fad35d7c09fc24f7afda97503492cdf6a9b151cc32b29cd0904c4a3');
  const marker="WHERE w.required_service='clinic' AND w.role_key='base:0';";
  assert.equal(source.split(marker).length,2);
  const prefix='DROP VIEW pop_pilot_work_external_span;';
  assert.equal(source.split(prefix).length,2);
  return source.replace(prefix,read('counter')+'\n'+prefix).replace(marker,marker.slice(0,-1)+'\n'+read('span'));
 }};
}

export async function staffCounter(x,workplaces,work){
 const {db,map,one,f,head,evidence,subjects:{staff:a,guide:g,clinician}}=x;
 const current=async()=>one(`SELECT revision,json_extract(body,'$.openingFunds') total,
  json_extract(body,'$.employers[0].balance') clinic,json_extract(body,'$.wallets[0].balance') guide,
  json_extract(body,'$.employers[1].balance') hospital,json_extract(body,'$.wallets[1].balance') doctor,
  (SELECT count(*) FROM pop_pilot_economy_receipts WHERE kind='settle') settled
  FROM pop_pilot_economy_head`);
 let changed={},queries=0;
 const readPermit=(h,t)=>{
  queries++;
  const m=t.action==='advance-clinic'?clinician:a;
  assert.equal(t.cid,m.cid);assert.equal(t.selection,m.localId);assert.equal(t.offer,evidence.offer);
  assert.equal(t.assignmentId,m.assignmentId);assert.equal(t.assignmentRevision,m.assignmentRevision);
  assert.equal(t.roleKey,m.roleKey);assert.equal(t.employerId,m.employerId);
  assert.equal(t.waitingId,evidence.waitingId);
  if(m===a){assert.equal(t.actorIndex,g.actorIndex);assert.equal(t.stationId,evidence.stationId)}
  return {...h,...t,source:'authorized-community-employer',approved:true,formal:false,synthetic:true,
   occupancyChecked:true,availableForStaff:true,qualified:true,funded:true,
   receipt:'community-shift-'+t.actorIndex,expiresAt:h.worldMs+3600000,...changed};
 };
 const api=()=>openCommunityWork({db,map,workplaces,readPermit});
 if(!work){
  assert.equal(await api().counter(),null);assert.equal(queries,0);
  return null;
 }
 const owner=await reviewCommunityOwner(),economyOptions={additionalRoles:roleCatalogForSector(4)};
 const build=()=>owner(db,scope,{economyOptions,community:api().station});
 const selection=g.localId;
 const q=id=>({selection,requestId:'community-guide-'+id});
 const old=createPilotSceneOwner(db,scope,{economyOptions}),off=owner(db,scope,{economyOptions});
 assert.equal((await old.startCommute(q('old'))).ok,false);
 assert.equal((await off.startCommute(q('off'))).ok,false);
 assert.throws(()=>owner(db,{...scope,epoch:'synthetic.pop.community.city5.v1'},{economyOptions,community:api().station}));
 const start=await head();
 for(const bad of [{approved:false},{formal:true},{availableForStaff:false},{generation:999},{worldVersion:0},
  {assignmentRevision:0},{stationId:evidence.waitingId},{cid:clinician.cid},{qualified:false},{funded:false}]){
  changed=bad;assert.equal((await build().startCommute(q('invalid'))).ok,false);
 }
 changed={};assert.deepEqual(await head(),start);
 const reserve={action:'hold-shift',requestId:'community_guide_hold'};
 const counter={action:'staff-counter',requestId:'community_guide_counter'};
 const payout={action:'settle-wage',requestId:'community_guide_wage'};
 const deny=async q=>assert.equal((await api().act(q)).ok,false);
 await deny(reserve);await deny(counter);await deny(payout);
 let scene=build(),v=ok(await scene.startCommute(q('start'))).scene;
 for(let i=0;i<120&&v.phase!=='arrived';i++){
  if(i===3){f.open();scene=build();assert.equal(ok(await scene.view(selection)).scene.seq,v.seq)}
  v=ok(await scene.advanceCommute(q('walk-'+i))).scene;
 }
 assert.equal(v.phase,'arrived');assert.equal(v.crossedDoors,2);
 assert.deepEqual([v.x,v.y],a.desk.position);
 assert.equal((await scene.checkIn(q('before'))).ok,false);
 const opening=start.worldMs+900000;
 for(let i=0;i<4&&v.worldMs<opening;i++)v=ok(await scene.waitForShift(q('wait-'+i))).scene;
 assert.equal(v.worldMs,opening);
 await deny(counter);await deny(reserve);
 const check=q('checked');
 assert.equal(ok(await scene.checkIn(check)).scene.confirmedOnDuty,true);
 assert.equal(ok(await scene.checkIn(check)).replayed,true);
 const observations=await scene.communityDuty(selection).observations(g.actorIndex,48);
 assert.equal(observations.length,1);assert.equal(observations[0].kind,'checkin');
 const before=await current();
 assert.equal(before.total,60);assert.equal(before.guide,0);assert.equal(before.clinic,30);
 await deny(counter);await deny({...reserve,wage:9000});
 const held=ok(await api().act(reserve));assert.equal(held.wageReserved,a.wagePerShift);
 assert.equal(held.paid,0);assert.equal(ok(await api().act(reserve)).replayed,true);
 changed={availableForStaff:false};await deny(counter);changed={};
 assert.equal(ok(await api().act(counter)).replayed,false);
 f.open();assert.equal(ok(await api().act(counter)).replayed,true);
 await deny({...counter,requestId:'duplicate_counter'});await deny(payout);
 assert.equal((await scene.startCommute(q('duplicate'))).ok,false);
 work.counter=()=>api().counter();
 const pose=await work.counter();assert.ok(pose);
 assert.equal(await api().statement(),null);
 if(f.sql){
  f.sql.exec("SAVEPOINT invalid_arrival;UPDATE pop_pilot_duty_receipt SET performed_at=performed_at+1 WHERE kind='checkin'");
  try{assert.equal(await work.counter(),null)}finally{f.sql.exec('ROLLBACK TO invalid_arrival;RELEASE invalid_arrival')}
  assert.deepEqual(await work.counter(),pose);
 }
 Object.assign(evidence,pose);
 changed={approved:false};assert.equal(await work.counter(),null);changed={};
 assert.equal((await one('SELECT count(*) n FROM pop_pilot_scene_state')).n,0);
 assert.equal((await one('SELECT count(*) n FROM pop_pilot_community_counter')).n,1);
 return {trip:{metres:v.walkedMetres,steps:pose.guideTrip.steps,doors:v.crossedDoors,held:held.wageReserved},
  async revoke(input){
   changed={approved:false};assert.equal((await x.service().act(input)).ok,false);changed={};
  },
  async advance(requestId){
   const cmd={action:'advance-clinic',requestId};
   const t=ok(await api().act(cmd));
   if(!t.replayed){const h=await head();assert.equal(ok(await api().act(cmd)).replayed,true);assert.deepEqual(await head(),h)}
   return t;
  },
  async settle(){
   const parked=await current();assert.equal(parked.settled,0);assert.equal(parked.guide,0);
   changed={assignmentRevision:0};await deny(payout);changed={};assert.deepEqual(await current(),parked);
   const rivals=[payout,{...payout,requestId:'another_guide_wage'}];
   const results=await Promise.all(rivals.map(v=>api().act(v)));
   assert.equal(results.filter(r=>r.ok).length,1,JSON.stringify(results));
   const i=results.findIndex(v=>v.ok),p=results[i];assert.equal(p.paid,a.wagePerShift);assert.equal(p.workedMs,14400000);
   const settled=await current();assert.equal(settled.guide,a.wagePerShift);
   assert.equal(settled.clinic+settled.guide,30);assert.equal(settled.settled,1);
   f.open();assert.equal(ok(await api().act(rivals[i])).replayed,true);
   changed={approved:false};await deny(rivals[i]);changed={};await deny(rivals[1-i]);
   assert.deepEqual(await current(),settled);
   return {guideWage:p.paid,guideIntervals:p.intervals,guideWorkedMs:p.workedMs};
  },
  async verify(){
   const r=await current();
   assert.equal(r.settled,2);assert.equal(r.guide,a.wagePerShift);assert.equal(r.doctor,12);
   const report=ok(await api().statement());
   assert.equal(report.paid,r.guide);assert.equal(report.shiftEnd-report.shiftStart,14400000);
   assert.equal(report.station,evidence.stationId);assert.equal(report.roleKey,'extra:medical-receptionist');
   assert.equal(/patient|doctor|stock|balance|homePlot|identity|cid/.test(JSON.stringify(report)),false);
   f.open();assert.deepEqual(await api().statement(),report);
   changed={approved:false};assert.equal(await api().statement(),null);changed={};
   assert.deepEqual(await current(),r);
   assert.equal(r.clinic+r.guide+r.hospital+r.doctor,r.total);
   assert.equal((await one('SELECT count(*) n FROM pop_pilot_scene_state')).n,1);
   assert.equal((await one("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE reference_key='clinic:team:refer'")).n,1);
   return r;
  }};
}
