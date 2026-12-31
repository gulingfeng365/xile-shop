// Definitions only. The live website checks are separate and never tamper
// with rosters, clock or attendance to manufacture missing evidence.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resident} from '../site/city2d-jobs.js';
import {sceneCompaniesFromCrew} from '../site/city2d-routine.js';
import {rosterPeople} from '../site/city2d-crowd.js';
import {streetImpactIdentity} from '../site/city2d-vehicle-impact.js';

const officer={...resident(1,2),index:7,activity:'在岗'};
const lot={firm:1,sector:1,city:0};
const project=(crew,overrides={})=>sceneCompaniesFromCrew([null,{...lot,open:true,crew,...overrides}]);
const subject={...officer,worker:true,firm:1};

test('a verified peer behind a missing or unobserved slot remains reachable without inventing colleagues',()=>{
 for(const bad of [null,undefined,{...officer,index:5,id:'wrong'},false]){
  const rows=[bad,,officer],firms=project(rows);
  assert.equal(firms[1].crew[0],bad===null?null:undefined);
  assert.equal(firms[1].crew[1],undefined);
  assert.equal(firms[1].crew[2].index,7);
  assert.deepEqual(rosterPeople(null,lot,firms,0).map(p=>p.id),[officer.id]);
  assert.equal(streetImpactIdentity(subject,firms)?.kind,'legacy-roster');
  assert.equal(streetImpactIdentity({...subject,name:'wrong'},firms),null);
  assert.equal(streetImpactIdentity({...subject,formalPresence:false},firms),null);
 }
});
test('malformed station, hidden candidate and wrong city cannot enter the public scene',()=>{
 for(const firms of [
  project({2:officer}),project([,,officer,,,null]),project([,,officer],{city:1}),
  project([,,officer],{sector:2}),project([,,{...officer,activity:'暂不在场'}])
 ]){
  assert.deepEqual(rosterPeople(null,lot,firms,0),[]);
  assert.equal(streetImpactIdentity(subject,firms),null);
 }
});
