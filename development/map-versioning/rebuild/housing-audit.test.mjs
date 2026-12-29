// CITY_NATIONAL=1 node development/map-versioning/rebuild/housing-audit.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {mapFormat,newBuildingId} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {housingDesign} from './housing-design.mjs';
import {fitProfiles,pairSettlement} from './housing-match.mjs';
import {inspectDwelling} from './housing-spaces.mjs';
import {walkHome} from './housing-walk.mjs';

const demand=(grade,householdSize,households=1,remaining=households)=>
  ({grade,householdSize,households,remaining});

test('scarce mixed-design stock can require moving an earlier planning match',()=>{
  const stock=Array(24).fill(0);
  stock[7]=stock[8]=1;
  const mix=[demand(0,4),demand(1,1)];
  const {matrix,surplus}=fitProfiles(mix,stock);
  assert.equal(matrix[3][7],1);
  assert.equal(matrix[4][8],1);
  assert.ok(surplus.every(n=>n===0));
  assert.throws(()=>fitProfiles([demand(1,2,2)],stock),/adequate/);
  assert.throws(()=>fitProfiles([demand(2,1,2)],stock),/adequate/);
  assert.throws(()=>fitProfiles([...mix,mix[0]],stock),/demand/);
});

const building=(config={})=>housingDesign({type:'lowrise',levels:2,perFloor:2,grade:2,householdSize:3,...config});
const make=(spec,rural=false)=>{
  const district='YD-CHECK-01-D01',kind=rural?'village':'town';
  const id='YD-CHECK-01/'+kind+'/0001',door=newBuildingId(id,1);
  const place={id,kind,name:'测试',highWater:1,blocks:[[410,540,3,3,0,[0],[],1]]};
  const shard={format:mapFormat,district,city:'test',state:'test',specs:[spec],legacy:[],places:[place]};
  const settlement={districtId:district,kind,id,population:spec.householdSize};
  const plan={settlement,mix:[demand(spec.grade,spec.householdSize)],households:1,targetUnits:1};
  return {door,shard,place,plan,view:openDistrict(shard),proof:inspectDwelling(spec)};
};

test('all door-room keys are unique through reserve capacity, retained surplus and mixed grades',()=>{
  const {door,shard,place,plan,proof}=make(building());
  plan.mix=[demand(1,2,1,2),demand(2,3)];
  plan.households=2;plan.targetUnits=3;plan.settlement.population=5;
  const pairs=[];
  const result=pairSettlement(shard,place,plan,[proof],(b,u,home,role,grade,size,order)=>{
    assert.equal(door,b.door);
    pairs.push([home,role,grade,size,order]);
  });
  assert.deepEqual(result,{buildings:1,units:4,households:2,people:5,reserves:1,retainedSurplus:1,upgrades:1});
  assert.deepEqual(pairs,[
    [door+'#101','projected',2,3,1],[door+'#102','projected',1,2,1],
    [door+'#201','reserve',1,2,2],[door+'#202','retainedSurplus',null,null,null]
  ]);
  place.blocks.push(place.blocks[0]);
  assert.throws(()=>pairSettlement(shard,place,plan,[proof]),/serial/);
});

test('a duplex has one address, two reachable storeys and six different physical beds',()=>{
  const spec=building({type:'detached',perFloor:1,householdSize:4,bedsPerUnit:6});
  const {view,door,proof}=make(spec,true),flat=proof.units[0];
  assert.equal(proof.units.length,1);
  assert.equal(flat.beds,6);
  assert.deepEqual(flat.bedside.map(a=>a.level),[1,1,1,2,2,2]);
  assert.ok(flat.walkableM2>0&&flat.walkableM2<spec.walkableM2);
  assert.ok(flat.freeM2>flat.walkableM2&&flat.freeM2<spec.freeM2);
  const home=door+'#101',trip=walkHome(view,{door,flat,home,members:6});
  assert.equal(trip.beds,6);
  assert.equal(trip.changes,2);
  assert.throws(()=>walkHome(view,{door,flat,home:door+'#201',members:1}),/demand/);
  assert.throws(()=>walkHome(view,{door,flat,home,members:7}),/demand/);
});

test('no corridor or other household can provide the private area or bed needed for a match',()=>{
  const spec=building(),{view,door,proof}=make(spec),flat=proof.units.at(-1);
  const {privateAreas}=proof;
  assert.ok(privateAreas.walkableM2<spec.walkableM2);
  assert.ok(Math.abs(privateAreas.usableM2-spec.usableM2)<1e-7);
  assert.equal(walkHome(view,{door,flat,home:door+'#202',members:3}).changes,2);
  for(const mutate of [
    p=>p.fixtures.find(t=>t.kind==='bed').unit='102',
    p=>p.rooms[0].unit='102',
    p=>p.units[1].room='101',
    p=>p.walls.push([0,0,2,2])
  ]){
    assert.throws(()=>inspectDwelling(spec,(s,n)=>{
      const p=housingFloor(s,n);
      if(n===1)mutate(p);
      return p;
    }));
  }
  assert.throws(()=>inspectDwelling({...spec,unitM2:spec.grossM2/spec.units}),/private/);
});

test('a tower permits only issued slots and keeps the sky garden out of private totals',()=>{
  const spec=building({type:'tower',levels:32,perFloor:4});
  const {proof,door,view}=make(spec);
  assert.equal(proof.units[0].room,'401');
  assert.equal(proof.units.at(-1).room,'3004');
  assert.equal(proof.units.length,84);
  for(const t of proof.units)assert.ok(spec.slotMasks[t.floor-1]&(1<<(t.slot-1)));
  const flat=proof.units.at(-1);
  assert.equal(walkHome(view,{door,flat,home:door+'#'+flat.room,members:3}).changes,2);
});

const sealed=process.env.REVISE_ROOT;
test('preserve all static beds on the original 1,890 market and 5,746 additional candidate floors',
  {skip:!sealed},async()=>{
    const {readFileSync}=await import('node:fs'),{gunzipSync}=await import('node:zlib');
    const {createHash}=await import('node:crypto');
    const {readArtifact}=await import('./artifact.mjs');
    const {generate}=await import('../../../site/city2d-build-model.js');
    const {apartment}=await import('../../../site/city2d-atlas.js');
    const {residentialGeometryProofSha}=await import('../../society/world63-residential-unit-registration.mjs');
    const read=file=>readFileSync(new URL('../../society/'+file,import.meta.url),'utf8');
    const candidate=readArtifact(sealed),old=new Map(),seen=new Set();
    for(const {id} of candidate.manifest.districts){
      const shard=candidate.district(id);
      for(const [door,index] of shard.legacy){
        const spec=shard.specs[index];
        if(spec.kind!=='housing')continue;
        assert(!old.has(door));
        old.set(door,{spec,id});
      }
    }
    const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
    function verify(door,floor,layoutSha){
      const key=door+':'+floor;
      assert(!seen.has(key));
      seen.add(key);
      const original=generate(key);
      if(layoutSha)assert.equal(digest(JSON.stringify(original)),layoutSha);
      const beds=original.items.filter(q=>q.kind==='bed'&&!q.stored);
      const next=housingFloor(old.get(door).spec,floor),room=floor+'01';
      assert.equal(next.units.filter(u=>u.room===room).length,1);
      assert.ok(beds.length>0&&next.fixtures.filter(q=>q.kind==='bed'&&q.unit===room).length>=beds.length);
    }
    for(const {listings} of JSON.parse(read('housing-supply/housing-supply-catalogue.json')).cities)
      for(const [unit,key,floor] of listings){
        const door='road-'+key;
        assert.equal(apartment(unit).id,door);
        verify(door,floor);
      }
    assert.equal(seen.size,1890);
    const raw=gunzipSync(Buffer.from(read('residential-registration/evidence/geometry-candidates.json.gz.b64'),'base64'));
    assert.equal(digest(raw),residentialGeometryProofSha);
    for(const [door,,,district,floor,,,,layoutSha] of JSON.parse(raw).rows){
      assert.equal(old.get(door).id,district);
      verify(door,floor,layoutSha);
    }
    assert.equal(seen.size,1890+5746);
  });
