import assert from 'node:assert/strict';
import test from 'node:test';
import {identity,routinePhase,locate} from '../../site/city2d-routine.js';
import {areaAt,wards,villages} from '../../site/city2d-atlas.js';
import {blockResidentCount,isStudentSlot} from '../../site/city2d-settlement-population.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address} from '../../site/city2d-jobs.js';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';

const id=(a,slot=0)=>'local-'+a.i+'-'+a.j+'-'+slot;
test('real base-world 63-city representative homes agree with canonical identity and existing routine',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const names=new Set(),ids=new Set();
 const representatives=wards.filter(a=>a.n===0);
 assert.equal(representatives.length,63);
 for(const area of representatives){
  const city=area.city,localId=id(area),r=readLocalResidentEvidence({city,localId});
  assert.equal(r.ok,true,city+' '+JSON.stringify(r));
  const p=identity(localId),tile=world.at(p.i*width,originY(p.j)),lot=tile.lots.find(l=>l.use==='residential');
  assert.equal(r.mapIdentity.name,p.name);assert.equal(r.mapIdentity.id,p.id);assert.equal(r.mapIdentity.slot,p.slot);
  assert.equal(r.home.plotId,lot.plotId);assert.equal(r.home.room,lot.plotId+':1');
  assert.deepEqual(r.home.door,tile.stops[lot.plotId].slice(0,2));
  assert.equal(routinePhase(p,r.routineProof.sampleWorldMs).index,7);
  const q=locate(world,p,r.routineProof.sampleWorldMs,[]);
  assert.equal(q.room,r.home.room);assert.equal(q.home,r.home.name);assert.deepEqual(q.door,r.home.door);
  assert.equal(r.home.settlement.name,area.name);assert.equal(r.home.city,city);assert.equal(r.home.districtId,null);
  assert.equal(r.mapIdentityVerified,true);assert.equal(r.mapResidenceVerified,true);assert.equal(r.routineProof.baseMapOnly,true);
  assert.equal(r.civilVerified,false);assert.equal(r.residenceVerified,false);assert.equal(r.cid,null);assert.equal(r.generation,null);
  assert.equal(r.registeredEmployment,null);assert.equal(r.materialized,false);assert.equal(r.addedPopulation,0);
  assert.equal(r.dispatchEligible,false);assert.equal(r.assignmentVerified,false);
  names.add(r.mapIdentity.name);ids.add(r.id);
 }
 assert.equal(ids.size,63);assert.ok(names.size>35);
});
test('map household IDs and addresses reproducible, never derive legal district from a ward or another resident',()=>{
 const area=wards.find(a=>a.city===22&&a.n===0),scope={city:22,localId:id(area,2)};
 const first=readLocalResidentEvidence(scope);
 assert.equal(first.ok,true);
 const second=readLocalResidentEvidence({...scope,cid:'forged',generation:55,homeDistrictId:'YD-JH-01-D01',map:{},name:'fake'});
 assert.deepEqual(second,first);
 const sibling=readLocalResidentEvidence({city:22,localId:id(area,3)});
 assert.equal(sibling.ok,true);assert.notEqual(sibling.id,first.id);assert.equal(sibling.home.plotId,first.home.plotId);
 assert.equal(sibling.home.districtId,null);assert.ok(sibling.blocked.includes('home-district-unverified'));
 // Mutating a caller's copy of a result must not change the next read.
 first.home.door[0]=0;first.mapIdentity.name='forged';assert.deepEqual(readLocalResidentEvidence(scope),second);
});
test('student status is a model routine flag, not age evidence; remote village and outer local block identities are original',()=>{
 const city=62,area=wards.find(a=>a.city===city&&a.n===0);
 const student=Array.from({length:blockResidentCount(area.i,area.j)},(_,i)=>i).find(i=>isStudentSlot(area,i));
 assert.ok(Number.isInteger(student));
 const s=readLocalResidentEvidence({city,localId:id(area,student)});
 assert.equal(s.ok,true);assert.equal(s.mapIdentity.student,true);assert.equal(s.mapIdentity.role,'student');
 assert.equal(s.civilVerified,false);assert.ok(s.blocked.includes('age-qualification-unverified'));
 const village=villages.find(a=>a.city===city&&a.n===0);
 const v=readLocalResidentEvidence({city,localId:id(village)});
 assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.home.settlement.village,true);
 const another={i:area.i+1,j:area.j};assert.equal(areaAt(another.i,another.j),area);
 const q=readLocalResidentEvidence({city,localId:id(another,4)});
 assert.equal(q.ok,true,JSON.stringify(q));assert.equal(q.mapIdentity.i,another.i);assert.notEqual(q.home.plotId,s.home.plotId);
});
test('reject visitors, civic/special roster, noncanonical or missing local slots, wrong city, civic lot overriding atlas routine',()=>{
 const city=0,a=wards.find(a=>a.city===city&&a.n===0);
 for(const localId of ['civic-5','ginkgo-1','walk-5','occasional-'+a.i+'-'+a.j+'-0','local-1-2-0','local-0'+a.i+'-'+a.j+'-0',id(a,blockResidentCount(a.i,a.j))]){
  assert.equal(readLocalResidentEvidence({city,localId}).ok,false,localId);
 }
 assert.equal(readLocalResidentEvidence({city:1,localId:id(a)}).code,'unverified-map-resident');
 assert.equal(readLocalResidentEvidence({city:63,localId:id(a)}).code,'invalid-scope');
 const precinct=address(0,0),civicLocal=id(precinct);
 assert.ok(identity(civicLocal)); // generated catalogue alone is insufficient.
 assert.equal(readLocalResidentEvidence({city,localId:civicLocal}).ok,false);
});
