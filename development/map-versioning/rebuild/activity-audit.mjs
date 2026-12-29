// CITY_NATIONAL=1 node development/map-versioning/rebuild/activity-audit.mjs <bundle>
// Synthetic, authorized test observations at actual candidate doors. Output
// only coverage counts. No real people or population database are used.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readArtifact} from './artifact.mjs';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {housingFloor,housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {createRebuildActivity} from '../../../site/city2d-rebuild-activity.js';
import {routeMetres,unitId} from '../../../site/city2d-map-contract.js';

const uses=new Map([['residential','home'],['office','work'],['education','school'],['retail','shop']]);
function examples(shard) {
  const candidates=new Map();
  // Search compact codes before expanding blocks in very large districts.
  for(const place of shard.places)for(const r of place.blocks)for(const row of [r[5],r[6]])for(const code of row) {
    const spec=shard.specs[code<0?shard.legacy[-code-1][1]:code],kind=uses.get(spec.use);
    if(!kind||candidates.has(kind))continue;
    const block=readBlock(shard,place,r),lot=block.lots.find(l=>l.spec===spec);
    let homeId=null,unit=null;
    if(kind==='home'){
      for(let floor=spec.levels;floor>0&&!unit;floor--)unit=housingSlots(spec,floor).at(-1);
      homeId=unit.room===null?lot.id:unitId(lot.id,unit.room);
    }
    const ref={district:shard.district,door:lot.id,homeId,floor:unit?.floor??1};
    candidates.set(kind,{lot,block,unit,ref});
    if(candidates.size===uses.size)return candidates;
  }
  throw Error('missing activity address type');
}
const leg=(a,b)=>({points:[a,b],distanceM:routeMetres([a,b]),streets:[]});
const street=point=>({scene:'street',point});

export async function auditActivity(root) {
  const artifact=readArtifact(root),{pin}=artifact;
  const totals={districts:0,approaches:0,arrivals:0,entries:0,exits:0,units:0,rejected:0};
  const q={uid:'local-test',cid:'test-person',generation:1,epochId:'fixture',epochAt:1,worldMs:2,worldVersion:1};
  for(const {id} of artifact.manifest.districts) {
    const shard=artifact.district(id),district=openDistrict(shard),cases=examples(shard);
    const addresses=Object.fromEntries([...cases].map(([kind,v])=>[kind,v.ref]));
    let target,actual,block;
    const activity=createRebuildActivity({
      pin:()=>pin,authorize:()=>true,
      readPerson:()=>({...q,pin,verified:true,addresses,plan:{target,progress:1},actual}),
      locate:(d,door)=>d===id?district.locate(door):null,
      // A half-step on a private approach with no street crossings. The rest
      // of the transport graph is checked by the navigation and transit tests.
      route:leg,clear:(a,b)=>blockClear(block,a,b)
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
      block=row.block;
      const {lot,ref,unit}=row,{spec,point,sidewalk}=lot;
      const mid=point.map((n,i)=>(n+sidewalk[i])/2);
      const walk={...leg(sidewalk,mid),verified:true,progress:.5};
      const approach=await sample({position:street(mid),walk});
      assert.equal(approach.actual.walk.progress,.5);
      assert.equal(approach.actual.walk.distanceM+approach.plan.route.distanceM,routeMetres([sidewalk,point]));
      assert.equal(approach.actual.visits[kind].atDoor,false);
      totals.approaches++;
      const arrival=await sample({position:street(point),walk:{...leg(sidewalk,point),verified:true,progress:1}});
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
      const wrong=await sample({position:street(mid),crossing:{...crossing,action:'exit'}});
      assert.equal(wrong.actual.crossing,null);
      totals.rejected++;
    }
    totals.districts++;
  }
  assert.equal(totals.districts,296);
  return {revision:pin.revision,fixture:true,...totals};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(await auditActivity(process.argv[2])));
