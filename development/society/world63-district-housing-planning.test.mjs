import {test} from 'node:test';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';import {writeFileSync} from 'node:fs';
import {region,simulate,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';import {residentialUnits} from '../../site/city2d-residential-units.js';import {wards,apartment} from '../../site/city2d-atlas.js';
import {districtHousingPlanningAuthority as H,planDistrictResidence as plan,reviewHousingRegistration as review} from './world63-district-housing-planning.mjs';
test('all R535 2097 geometry-only residences: actual entrances, explicit room numbers, adjacent stairs and every interior room, no allocation',()=>{
 const map=expand(region(simulate(0)),0,()=>{}),old=new Set(wards.map((_,i)=>apartment(i).id)),doors=new Set(),existing=new Set(),future=new Set(),districts=[];let actualCapacity=0,verticalCapacity=0,noRooms=0,failures=[],first;
 const verifiedPlans=[];
 const start=performance.now();
 // Keep the R535 checks reproducible if later neighborhoods are appended.
 const original=districtInfillSites.slice(0,233);
 assert.equal(new Set(original.map(site=>site.district)).size,233);
 for(const spec of original){let result={district:spec.district,buildings:0,actualGeometryCandidateUnits:0,verticalProposedUnits:0,actualGeometryCandidatePeople:0,verticalProposedPeople:0};
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const t=map.at((spec.i+dx)*840+420,originY(spec.j+dy)+220),l=t.lots.find(x=>x.use==='residential');
   const p=plan(map,t,l,spec,H);
   if(!p){failures.push([spec.district,t.key,l?.facing,l?.w,l?.footprint]);continue}
   if(!first)first={p,t,l,spec};
   assert.ok(!doors.has(l.plotId)&&!old.has(l.plotId));doors.add(l.plotId);assert.equal([...residentialUnits(l)].length,0);noRooms++;
   for(const [field,set] of [['existingGeometryLayoutCandidate',existing],['verticalExtensionCandidate',future]]){
    const v=p[field];assert.equal(v.registeredUnits,0);assert.equal(v.allocationAllowed,false);
    for(const u of v.units){assert.ok(!set.has(u.candidateHome));set.add(u.candidateHome);assert.equal(u.room,String(u.floor)+'01');assert.equal(u.registered,false);assert.equal(u.allocationAllowed,false)}
    for(const f of v.definitions){assert.ok(f.adjacentFloors.every(n=>Math.abs(n-f.floor)===1));assert.ok(Object.values(f.paths).every(x=>x.points>1&&x.metres>0));assert.ok(f.widthMm<=Math.max(l.w,l.footprint)*1000/24+1);}
   }
   result.buildings++;result.actualGeometryCandidateUnits+=p.existingGeometryLayoutCandidate.units.length;result.verticalProposedUnits+=p.verticalExtensionCandidate.units.length;
   result.actualGeometryCandidatePeople+=p.existingGeometryLayoutCandidate.proposedPeople;result.verticalProposedPeople+=p.verticalExtensionCandidate.proposedPeople;
   actualCapacity+=p.existingGeometryLayoutCandidate.proposedPeople;verticalCapacity+=p.verticalExtensionCandidate.proposedPeople;
   if(verifiedPlans.length<3)verifiedPlans.push(p);
  }
  districts.push(result);
 }
 console.log(JSON.stringify({districts:districts.length,buildings:doors.size,failures:failures.slice(0,20),failedCount:failures.length,currentLayoutUnits:existing.size,currentLayoutPeople:actualCapacity,verticalCandidateUnits:future.size,verticalCandidatePeople:verticalCapacity,registeredRooms:noRooms?0:null,oldListedDoors:old.size,elapsedMs:performance.now()-start}));
 assert.equal(failures.length,0);assert.equal(doors.size,2097);assert.equal(noRooms,2097);assert.equal(districts.reduce((n,d)=>n+d.buildings,0),2097);
 const {p,t,l,spec}=first,unit=p.existingGeometryLayoutCandidate.units[0],r={source:spec.source,plotId:l.plotId,home:unit.candidateHome,floor:unit.floor,room:unit.room};
 assert.equal(plan(map,t,l,spec,Symbol()),null);assert.equal(review(p,{authority:H,verifiedRegistryRows:[r],occupiedAddresses:new Set([r.home])}).ok,false);
 assert.equal(review(p,{authority:H,verifiedRegistryRows:[{...r,room:'999'}],occupiedAddresses:new Set()}).ok,false);
 assert.equal(review(p,{authority:H,verifiedRegistryRows:[r,r],occupiedAddresses:new Set()}).ok,false);
 assert.equal(review(p,{authority:H,verifiedRegistryRows:[],occupiedAddresses:new Set()}).ok,false);
 assert.equal(review({},{authority:H,verifiedRegistryRows:[r],occupiedAddresses:new Set()}).ok,false);
 const onlyReview=review(p,{authority:H,verifiedRegistryRows:[r],occupiedAddresses:new Set()});assert.ok(onlyReview.ok);assert.equal(onlyReview.allocationAllowed,false);assert.equal(onlyReview.writes,0);
 if(process.env.HOUSING_PLAN_PROOF)writeFileSync(process.env.HOUSING_PLAN_PROOF,JSON.stringify({districts,verifiedPlans,stats:{buildings:doors.size,currentLayoutUnits:existing.size,currentLayoutPeople:actualCapacity,verticalCandidateUnits:future.size,verticalCandidatePeople:verticalCapacity,registeredRooms:0,existingMarketAddressesUnchanged:true}}));
});
