import test from 'node:test';
import assert from 'node:assert/strict';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {collectMappedWorkplaceObservation} from './xl-map-02-e-mapped-workplace.mjs';
test('all fixed original worksite catalogue sources are reviewed, only physically route-tested first-floor stations counted',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),r=collectMappedWorkplaceObservation(map,{revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'});
 assert.equal(r.attempted,756);assert.equal(r.districts.length,296);
 assert.equal(r.districts.reduce((n,d)=>n+d.attemptedWorksites,0)+r.unassigned.length,r.attempted);
 const seen=new Set();
 for(const d of r.districts){
  assert.equal(d.formalJobs,null);assert.equal(d.formalClinicCapacity,null);
  for(const p of d.records){
   assert.ok(!seen.has(p.plotId));seen.add(p.plotId);assert.equal(p.formalPresence,false);assert.equal(p.actualAvailableJobs,null);assert.equal(p.actualClinicCapacity,null);
   assert.equal(new Set(p.reachableRoleStations).size,p.reachableRoleStations.length);
  }
 }
 console.log(JSON.stringify({attempted:r.attempted,unassigned:r.unassigned.length,verified:r.districts.reduce((n,d)=>n+d.verifiedWorksites,0),
 roleStations:r.districts.reduce((n,d)=>n+(d.mappedStaffStationsLowerBound??0),0),clinicWaiting:r.districts.reduce((n,d)=>n+(d.mappedClinicWaitingStationsLowerBound??0),0),clinicProviders:r.districts.reduce((n,d)=>n+(d.mappedClinicProviderStationsLowerBound??0),0)}));
});
