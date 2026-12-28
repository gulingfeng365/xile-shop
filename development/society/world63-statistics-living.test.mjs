import test from 'node:test';
import assert from 'node:assert/strict';
import {statisticsWebFixture} from './world63-statistics-fixture.mjs';
import {readStatisticsEconomy} from './world63-statistics-economy.mjs';
import {readOfflineStatisticsEconomy} from './world63-statistics-economy-offline.mjs';
import {housingSurveyDDL,appendHousingSurvey,housingSurveyAuthority} from './world63-statistics-living-owner.mjs';
import {fleetPlate} from '../../site/city2d-fleet.js';

async function fixture(t){
 const f=await statisticsWebFixture();
 const scope={...f.scope,tick:12};
 t.after(()=>f.sqlite.close());
 const read=async()=>{
  const before=f.sqlite.prepare('SELECT total_changes() n').get().n;
  const report=await readStatisticsEconomy(f.db,scope);
  assert.equal(report.ok,true,report.reason);
  assert.doesNotMatch(JSON.stringify(report.observed),/npc-cid-|npc-economy|road-|fixture-|house-|survey-/);
  f.sqlite.exec('PRAGMA query_only=ON;BEGIN');
  try{assert.deepEqual((await readOfflineStatisticsEconomy(f.sqlite,scope)).observed,report.observed)}
  finally{f.sqlite.exec('ROLLBACK;PRAGMA query_only=OFF')}
  assert.equal(f.sqlite.prepare('SELECT total_changes() n').get().n,before);
  return report.observed;
 };
 return {...f,scope,read};
}

test('formal moves retire original allocations, not physical occupancies, and require consumed evidence',async t=>{
 const {read,get,sqlite,event}=await fixture(t);
 const {residence:r,survey,work}=await read();
 assert.deepEqual([r.current,r.occupied,r.released,r.relocated,survey.value],[3,3,0,0,null]);
 assert.deepEqual([work.adults,work.employed,work.withoutJob,work.earners,work.value],[6,3,3,1,.5]);
 const d=JSON.parse(get(1).current_json).district;
 const q=await event(1,'residence',{district:d,homeId:'road-98#401'});
 const moved=await read();
 assert.deepEqual([moved.residence.current,moved.residence.occupied,moved.residence.relocated,moved.residence.released],[2,2,1,1]);
 assert.equal(moved.survey.value,null);
 sqlite.prepare('UPDATE society_pop_authority_proofs SET consumed_request=NULL WHERE proof_id=?').run(q.proofId);
 const bad=await read();
 assert.deepEqual([bad.residence.current,bad.residence.relocated,bad.residence.released],[2,0,0]);
});

test('formal adult vehicle slots require banking, unique title, and explicit empty records',async t=>{
 const {read,sqlite,scope}=await fixture(t);
 const set=sqlite.prepare("UPDATE society_npc_economic_principals SET actor_json=? WHERE ordinal=3");
 const car={vehicleInstanceId:'12345678-0000-4000-a000-012345678901',model:0,city:0,plate:fleetPlate(0,99),
   purchased:scope.worldMs-1000,insuredUntil:scope.worldMs+5000};
 assert.equal((await read()).vehicles.unknown,6);
 set.run(JSON.stringify({caravan:car}));
 let v=(await read()).vehicles;
 assert.deepEqual([v.value,v.owned,v.rented,v.none,v.unknown],[1,1,0,0,5]);
 set.run(JSON.stringify({caravan:{...car,plate:fleetPlate(0,1)}}));
 assert.equal((await read()).vehicles.value,null);
 delete car.insuredUntil;
 set.run(JSON.stringify({caravan:{...car,rentedUntil:scope.worldMs+10}}));
 v=(await read()).vehicles;
 assert.deepEqual([v.value,v.owned,v.rented,v.unknown],[0,0,1,5]);
 set.run(JSON.stringify({caravan:null}));
 assert.equal((await read()).vehicles.none,1);
 sqlite.exec('UPDATE bank_accounts SET frozen=1');
 assert.equal((await read()).vehicles.none,0);
});

test('only approved whole-unit surveys at the exact head establish physical vacancy',async t=>{
 const {read,db,sqlite,scope}=await fixture(t);
 sqlite.exec(housingSurveyDDL.join(';'));
 const input={...scope,source:'residential-owner-complete-survey-v1',approved:true,committed:true,
   allResidentsVerified:true,geometrySha:'1'.repeat(64),homeId:'road-1#401',residents:1};
 const add=(receipt,changes={},authority=housingSurveyAuthority)=>appendHousingSurvey(db,receipt,
   async()=>({...input,receipt,...changes}),authority);
 assert.equal((await read()).survey.value,null);
 assert.equal((await add('survey-1',{},null)).ok,false);
 for(const change of [{committed:false},{approved:false},{allResidentsVerified:false},{residents:3},{residents:-1},
  {worldVersion:scope.worldVersion-1},{worldMs:scope.worldMs+1},{geometrySha:'0'.repeat(64)},{homeId:'unknown'}])
  assert.equal((await add('survey-x',change)).ok,false);
 assert.deepEqual(await add('survey-1'),{ok:true,replayed:false});
 assert.deepEqual(await add('survey-1'),{ok:true,replayed:true});
 assert.equal((await add('survey-1',{residents:0})).ok,false);
 assert.equal((await add('survey-2',{homeId:'road-2#401',residents:0})).ok,true);
 const s=(await read()).survey;
 assert.deepEqual([s.value,s.surveyed,s.vacant,s.occupied,s.registered,s.residents],[.5,2,1,1,3,1]);
 assert.throws(()=>sqlite.exec('DELETE FROM world63_statistics_housing_survey_v1'),/immutable/);
 assert.throws(()=>sqlite.exec('UPDATE world63_statistics_housing_survey_v1 SET residents=0'),/immutable/);
 sqlite.exec('UPDATE society_world SET version=version+1');
 scope.worldVersion++;
 assert.equal((await read()).survey.value,null);
});
