import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
if(!process.env.BASELINE_SITE)throw Error('BASELINE_SITE must reference exact R530 public site checkout');
const baseline=name=>import(pathToFileURL(resolve(process.env.BASELINE_SITE,name)));
const {expand}=await baseline('city2d-roam.js');const {region,simulate}=await baseline('city2d-region.js');
import {onRoad} from '../../site/city2d-streets.js';
import {prepareDistrictInfill,verifyDistrictInfill,candidateDistrictInfillTile} from './world63-pop-district-infill.mjs';
const specs=JSON.parse(readFileSync(new URL('world63-pop-district-infill-manifest.json',import.meta.url),'utf8'));
const rows=JSON.parse(readFileSync(new URL('world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
const state=id=>id.split('-').slice(0,2).join('-');
test('fixed 10 district real map candidates: 90 blocks, street connection, physical geometry and local pedestrian paths',()=>{
 const base=expand(region(simulate(0)),0,()=>{}),chosen=[],states=new Set(),built=new Set(),start=performance.now();let maxBuildMs=0;
 for(const spec of specs){
  const source=rows.find(d=>d[0]===spec.district)?.[8].find(s=>s[0]===spec.source);
  assert.deepEqual(source?.[2],spec.point);
  assert.ok(!states.has(state(spec.district)));
  const timer=performance.now(),tiles=prepareDistrictInfill(base,spec);maxBuildMs=Math.max(maxBuildMs,performance.now()-timer);
  assert.equal(tiles?.size,9,'invalid geometry '+spec.source);
  const proof=verifyDistrictInfill(base,tiles,spec);assert.ok(proof,'invalid physical paths or road connection '+spec.source);
  for(const t of tiles.values()){
   const old=base.at(t.x+420,t.y+220);
   assert.equal(old.wilderness,true);assert.ok(old.lots.every(l=>!l.use));assert.deepEqual(old.plotIds,t.plotIds);
   assert.ok(!built.has(t.key));built.add(t.key);
   for(let a=20;a<840;a+=40)for(let b=20;b<560+t.dy;b+=40)assert.equal(onRoad(old,t.x+a,t.y+b),onRoad(t,t.x+a,t.y+b),'road shape changed');
  }
  states.add(state(spec.district));chosen.push({spec,proof});
 }
 assert.equal(chosen.length,10);assert.equal(built.size,90);
 const stats={selected:chosen.length,states:[...states],blocks:built.size,residentialBuildings:chosen.reduce((n,r)=>n+r.proof.residentialBuildings,0),facilityBuildings:chosen.reduce((n,r)=>n+r.proof.facilityBuildings,0),verifiedDoorApproaches:chosen.reduce((n,r)=>n+r.proof.approachesVerified,0),routes:chosen.reduce((n,r)=>n+r.proof.paths.length,0),connectedCountryRoadArms:chosen.reduce((n,r)=>n+r.proof.unmodifiedConnectedCountryRoadArms.length,0),maxBuildMs,elapsedMs:performance.now()-start};
 console.log(JSON.stringify(stats));if(process.env.INFILL_OUTPUT)writeFileSync(process.env.INFILL_OUTPUT,JSON.stringify({stats,chosen}));
});
