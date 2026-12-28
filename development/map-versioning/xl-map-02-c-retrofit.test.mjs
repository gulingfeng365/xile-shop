import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {ruralHousingSites} from '../../site/city2d-rural-housing-manifest.js';
import {ruralFeederSites} from '../../site/city2d-rural-feeder-manifest.js';
import {existingRuralHomes} from '../../site/city2d-rural-existing-manifest.js';
import {reviewResidentialLot,reviewFloorProposal} from './xl-map-02-c-residential.mjs';
import {surveyAdditionalUrbanResidential} from './xl-map-02-c-survey-adapter.mjs';
import {planResidentialRetrofit,summarizeRetrofitCandidates} from './xl-map-02-c-retrofit.mjs';
const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
const designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
test('classified need/unknown and actual mapped beds remain distinct, all original keys preserved',()=>{
 const r={door:'road-21',kind:'urban',legacyRoomKeys:['road-21#101','road-21#102'],floors:[{floor:1,floorKey:'road-21:1',legacyRoomKeys:['road-21#101','road-21#102'],rectangleM2:40,mappedSleepingPlaces:null}]};
 const p=planResidentialRetrofit(r);
 assert.equal(p.floors[0].status,'expand-same-floor-or-review-authoritative-remap');
 assert.ok(p.floors[0].requiredAdditionalSameFloorM2>0);
 assert.equal(p.floors[0].verticalAdditionCanResolveExistingDeficit,false);
 assert.ok(p.floors[0].alternatives.every(a=>a.requiresOldRightMapping&&!a.mayActivate));
 assert.ok(reviewFloorProposal(r.floors[0],p.floors[0].design).ok);
 assert.equal(planResidentialRetrofit({...r,floors:[{...r.floors[0],rectangleM2:null}]}).floors[0].status,'unknown-rectangle');
 const rural=planResidentialRetrofit({...r,kind:'rural',floors:[{...r.floors[0],mappedSleepingPlaces:3}]});
 assert.equal(rural.floors[0].design,null);assert.equal(rural.floors[0].mappedSleepingPlaces,3);assert.equal(rural.floors[0].actualCapacity,null);
 assert.equal(p.actualUsableM2,null);assert.equal(p.mayActivate,false);
});
test('national named housing + explicit tile sampled candidate area needs preserve every room',async t=>{
 const m=expand(region(simulate(0)),0,()=>{}),records=[];
 for(const i of wards.keys()){
  const h=apartment(i),tile=m.at(h.i*width+420,originY(h.j)+220),lot=tile.lots.find(l=>l.plotId===h.id),review=reviewResidentialLot(lot);
  assert.ok(review);records.push({district:districtAtKm(project(...tile.stops[h.id].slice(0,2))),review});
 }
 const addRural=(tile,district)=>{for(const r of tile.ruralHousingCandidate?.receipts??[]){const review=reviewResidentialLot(m.venues.get(r.door));assert.ok(review);records.push({district,review});}};
 for(const s of ruralHousingSites)addRural(m.at(s.spec.i*width+width/2,originY(s.spec.j)+220),s.spec.district);
 for(const s of ruralFeederSites){const tile=m.at(...s.proof.path[0].point);assert.ok(tile.ruralFeeder);addRural(tile,s.spec.district);}
 for(const r of existingRuralHomes){m.at(...r.point);const review=reviewResidentialLot(m.venues.get(r.door));assert.ok(review);records.push({district:r.district,review});}
 assert.equal(records.filter(r=>r.review.kind==='rural').length,491);
 const sampleSource=wards.flatMap((w,i)=>[w,apartment(i)]);
 let D;try{D=await import('./xl-map-02-d-survey.mjs')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!String(e.message).includes('xl-map-02-d-survey.mjs'))throw e;}
 const samples=D?D.enumerateSurveySampleTiles(designRows).samples:sampleSource;
 const surveyed=surveyAdditionalUrbanResidential(m,regions,samples);
 records.push(...surveyed.records);
 const result=summarizeRetrofitCandidates(regions,records);
 assert.equal(result.districts.length,296);assert.equal(result.unmatched.length,0);assert.equal(result.candidates.length,records.length);
 const counts=result.districts.reduce((a,d)=>({buildings:a.buildings+d.buildings,floors:a.floors+d.floors,tooSmall:a.tooSmall+d.tooSmallFloors,fit:a.fit+d.fitBudgetFloors,additionalM2:a.additionalM2+d.requiredAdditionalSameFloorM2,ruralPreserved:a.ruralPreserved+d.ruralFloorsPreserved}),{buildings:0,floors:0,tooSmall:0,fit:0,additionalM2:0,ruralPreserved:0});
 assert.ok(counts.tooSmall>0);assert.ok(counts.fit>0);assert.ok(counts.ruralPreserved>=491);
 assert.ok(result.candidates.every(c=>!c.mayActivate&&c.actualAvailable===null&&c.actualUsableM2===null));
 // Proposal keeps all original IDs, not only aggregate capacity.
 for(const c of result.candidates){const keys=c.floors.flatMap(f=>f.oldKeys);assert.deepEqual(keys,c.sourceLegacyRoomKeys);for(const f of c.floors)if(f.design)assert.deepEqual(f.design.rooms.map(r=>r.homeId),f.oldKeys);}
 console.log({source:D?'D shared nationwide sample':'C independent atlas samples',...counts,districts:result.districts.filter(x=>x.buildings>0).length});
});
