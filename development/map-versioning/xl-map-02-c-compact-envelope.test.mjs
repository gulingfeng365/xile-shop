import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
import {planVerifiedResidentialFloor} from './xl-map-02-c-floor-layout.mjs';
import {assessCompactEnvelope} from './xl-map-02-c-compact-envelope.mjs';
const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
const designRows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
test('supported bank dimensions never relax old room IDs, minimum area or hallway',()=>{
 const keys=['road-1#101','road-1#102','road-1#103','road-1#104'];
 const small=assessCompactEnvelope(264,228,keys);
 assert.equal(small.possibilities.length,0);
 assert.equal(small.status,'no-fit-under-supported-bank-geometry');
 const larger=assessCompactEnvelope(320,360,keys);
 assert.ok(larger.possibilities.length>0);assert.equal(larger.geometryValidated,false);
 assert.ok(larger.possibilities.every(p=>!p.mayActivate&&p.roomKeys.join(',')===keys.join(',')));
 assert.throws(()=>assessCompactEnvelope(264,228,[keys[0],keys[0]]));
});
test('actual source floors: compact bank fallback preserves all four keys or clearly refuses',async()=>{
 const map=expand(region(simulate(0)),0,()=>{});
 let D;try{D=await import('./xl-map-02-d-survey.mjs')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!String(e.message).includes('xl-map-02-d-survey.mjs'))throw e;}
 const tiles=D?D.enumerateSurveySampleTiles(designRows).samples:wards.flatMap((w,i)=>[w,apartment(i)]);
 const {records}=collectResidentialSurveyRecords(map,regions,tiles),cache=new Map();
 let checked=0,fit=0,sourceProofMissing=0,minWidth=Infinity,maxWidth=0,depths=new Set();
 for(const {review} of records)for(const f of planResidentialRetrofit(review).floors){
  if(f.status!=='area-budget-fits-needs-layout-and-access')continue;
  const p=planVerifiedResidentialFloor(map,review,f.floor),a=p.alternatives?.find(x=>x.kind==='studio');
  if(!a){sourceProofMissing++;continue;}
  assert.equal(p.oldKeys.length,4);assert.equal(a.representedRoomKeys.length,2);
  const k=[a.width,a.depth,p.oldKeys.length].join(':');let result=cache.get(k);
  if(!result){result=assessCompactEnvelope(a.width,a.depth,p.oldKeys);cache.set(k,result);}
  checked++;if(result.possibilities.length)fit++;
  minWidth=Math.min(minWidth,a.width);maxWidth=Math.max(maxWidth,a.width);depths.add(a.depth);
 }
 assert.ok(checked>0);assert.equal(fit,0);
 assert.equal(minWidth,238);assert.equal(maxWidth,264);assert.deepEqual([...depths],[228]);
 console.log({checked,fit,sourceProofMissing,distinctProfiles:cache.size,minWidth,maxWidth,depths:[...depths],scope:'supported-rectangular-bank-only',actualActivation:0});
});
