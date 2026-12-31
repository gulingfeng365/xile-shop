// CITY_NATIONAL=1 node development/map-versioning/rebuild/activity-audit.mjs <bundle>
// Synthetic, authorized test observations at actual candidate doors. Output
// only coverage counts. No real people or population database are used.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readArtifact} from './artifact.mjs';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {housingFloor,housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor,isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {createRebuildActivity} from '../../../site/city2d-rebuild-activity.js';
import {unitId} from '../../../site/city2d-map-contract.js';

const uses=new Map([['residential','home'],['office','work'],['education','school'],['retail','shop']]);
const purpose=s=>s.use==='retail'&&!isRetailStore(s)?null:uses.get(s.use);
function examples(shard) {
  // Select one settlement with all four real uses. Work in compact codes
  // when finding nearby test doors, expanding only the selected blocks.
  const kinds=shard.specs.map(purpose);
  for(const place of shard.places) {
    const byUse=new Map();
    for(const r of place.blocks)for(const row of [r[5],r[6]])for(const code of row) {
      const kind=kinds[code<0?shard.legacy[-code-1][1]:code];
      if(!kind)continue;
      if(!byUse.has(kind))byUse.set(kind,new Set());
      byUse.get(kind).add(r);
    }
    if(byUse.size!==uses.size)continue;
    const [office]=byUse.get('work');
    const distance=r=>(r[0]-office[0])**2+(r[1]-office[1])**2;
    const candidates=new Map();
    for(const [kind,rows] of byUse) {
      const record=[...rows].reduce((a,b)=>distance(a)<=distance(b)?a:b);
      const block=readBlock(shard,place,record),lot=block.lots.find(l=>purpose(l.spec)===kind);
      const {spec}=lot;
      let homeId=null,unit=null;
      if(kind==='home'){
        for(let floor=spec.levels;floor>0&&!unit;floor--)unit=housingSlots(spec,floor).at(-1);
        homeId=unit.room===null?lot.id:unitId(lot.id,unit.room);
      }
      const ref={district:shard.district,door:lot.id,homeId,floor:unit?.floor??1};
      candidates.set(kind,{lot,unit,ref});
    }
    return candidates;
  }
  throw Error('missing activity address type');
}
const street=point=>({scene:'street',point});

export async function auditActivity(root,{onGap}={}) {
  const artifact=readArtifact(root),{pin}=artifact;
  const retained=expand(region(simulate(0)),0,()=>{});
  const totals={districts:0,routed:0,unreachable:0,segments:0,approaches:0,arrivals:0,entries:0,exits:0,units:0,rejected:0};
  const q={uid:'local-test',cid:'test-person',generation:1,epochId:'fixture',epochAt:1,worldMs:2,worldVersion:1};
  for(const {id} of artifact.manifest.districts) {
    const shard=artifact.district(id),district=openDistrict(shard),cases=examples(shard);
    const addresses=Object.fromEntries([...cases].map(([kind,v])=>[kind,v.ref]));
    const network=streetGround(district,retained);
    let target,actual;
    const activity=createRebuildActivity({
      pin:()=>pin,authorize:()=>true,
      readPerson:()=>({...q,pin,verified:true,addresses,plan:{target,progress:1},actual}),
      locate:(d,door)=>d===id?district.locate(door):null,
      route:(a,b)=>network.walk(a,b),clear:(a,b)=>network.clear(a,b)
    });
    const sample=async data=>{
      actual={target,...data};
      const view=await activity.read(q,pin);
      assert.ok(view.ok);
      assert.ok(Object.values(view.addresses).every(Boolean));
      return view;
    };
    for(const [kind,row] of cases) {
      target=kind;
      const {lot,ref,unit}=row,{spec,point,sidewalk}=lot;
      const origin=cases.get(kind==='home'?'work':'home').lot;
      const from=origin.point;
      const dispatch=await sample({position:street(from)});
      assert.equal(dispatch.actual.walk,null);
      assert.equal(dispatch.actual.visits[kind].atDoor,false);
      const route=dispatch.plan.route;
      if(route) {
        assert.ok(route.streets.length);
        totals.routed++;
        totals.segments+=route.streets.length;
      } else {
        // Retain this exact pair so a subsequent revision can recheck it.
        // Never start a substitute trip nearer to a disconnected target.
        assert.equal(dispatch.actual.crossing,null);
        totals.unreachable++;
        onGap?.({district:id,from:origin.id,to:lot.id,kind,fromPoint:from,toPoint:point});
        continue;
      }
      // Reobserve the same actual legs at the destination walkway. The
      // requested route from there is calculated independently by the network.
      const prefix=network.walk(from,sidewalk);
      assert.ok(prefix&&prefix.distanceM>0&&prefix.distanceM<route.distanceM);
      const progress=prefix.distanceM/route.distanceM;
      const walk={...prefix,verified:true,progress};
      const approach=await sample({position:street(sidewalk),walk});
      assert.equal(approach.actual.walk.progress,progress);
      assert.ok(approach.plan.route.distanceM>0);
      assert.equal(approach.actual.visits[kind].atDoor,false);
      totals.approaches++;
      const arrival=await sample({position:street(point),walk:{...route,verified:true,progress:1}});
      assert.equal(arrival.actual.walk.distanceM,route.distanceM);
      assert.equal(arrival.actual.visits[kind].atDoor,true);
      assert.equal(arrival.actual.visits[kind].inside,false);
      assert.equal(arrival.actual.crossing,null);
      totals.arrivals++;
      const plan=spec.kind==='housing'?housingFloor(spec,1):serviceFloor(spec,1);
      const crossing={verified:true,door:ref.door,district:id,street:point,entry:plan.entry,floor:1};
      const indoor={scene:'indoor',district:id,door:ref.door,floor:1,point:plan.entry,
        homeId:spec.type==='detached'?ref.homeId:null};
      const enter=await sample({position:indoor,crossing:{...crossing,action:'enter'}});
      assert.equal(enter.actual.crossing.action,'enter');
      assert.equal(enter.actual.visits[kind].inside,true);
      totals.entries++;
      if(unit) {
        const flat=housingFloor(spec,unit.floor).units.find(u=>u.room===unit.room);
        const resident=await sample({position:{...indoor,homeId:ref.homeId,floor:unit.floor,point:flat.entry}});
        assert.equal(resident.actual.visits.home.atAddress,true);
        totals.units++;
      }
      const exit=await sample({position:street(point),crossing:{...crossing,action:'exit'}});
      assert.equal(exit.actual.crossing.action,'exit');
      assert.equal(exit.actual.visits[kind].inside,false);
      totals.exits++;
      const wrong=await sample({position:street(sidewalk),crossing:{...crossing,action:'exit'}});
      assert.equal(wrong.actual.crossing,null);
      totals.rejected++;
    }
    totals.districts++;
  }
  assert.equal(totals.districts,296);
  assert.equal(totals.routed+totals.unreachable,totals.districts*uses.size);
  return {revision:pin.revision,fixture:true,...totals};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const summary=await auditActivity(process.argv[2]);
  console.log(JSON.stringify(summary));
  if(summary.unreachable)process.exitCode=1;
}
