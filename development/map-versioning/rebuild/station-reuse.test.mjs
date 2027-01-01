// CITY_NATIONAL=1 node --test development/map-versioning/rebuild/station-reuse.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat,newBuildingId} from '../../../site/city2d-map-contract.js';
import {createStreetNetwork} from '../../../site/city2d-rebuild-streets.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {metroLine} from './metro-plan.mjs';
import {stationSpanM,surveyStationReuse} from './station-reuse.mjs';

const pin={...mapFormat,revision:'test-reuse',manifestDigest:'f'.repeat(64)};
const fixtureContext={pin,world:{at:()=>null},water:()=>null};
const original='xlr-local-old',alternate='xlr-local-keep';

function fixture({rural=false,reverse=false,far=false}={}){
  const district='TEST',place={id:'TEST/town/1',name:'居民区',blocks:[],highWater:0};
  const hamlet={id:'TEST/village/1',name:'村落',blocks:[],highWater:0};
  const size={frontage:288,depth:192,levels:1,grossM2:96,usableM2:74,freeM2:65,walkableM2:52};
  const retail=type=>({...size,kind:'service',use:'retail',type,capacity:{amount:30,unit:'people'}});
  const shard={format:mapFormat,district,city:'City',state:'State',places:rural?[hamlet,place]:[place],
    specs:[{...size,kind:'housing',use:'residential',type:'detached',units:1,people:2},retail('shop'),retail('shop')],
    legacy:[]};
  const ids=[];
  for(let i=1;i<=55;i++){
    const p=rural&&i<3?hamlet:place;
    const key=++p.highWater;
    p.blocks.push([i,30,1,1,0,[i===26?1:i===54?2:0],[],key]);
    ids[i]=newBuildingId(p.id,key);
  }
  const view=openDistrict(shard);
  function gate(i,id){
    const {point}=view.locate(ids[i]);
    return {id,name:id,plotId:ids[i],point,shaft:[point[0],point[1]+54]};
  }
  const short=metroLine(original,'原线',district,[gate(2,'first'),gate(25,'last')]);
  const stops=[gate(3,'near'),gate(far?53:33,'distant')];
  const long=metroLine(alternate,'保留线',district,reverse?stops.toReversed():stops);
  const request=(kind,p,line,i,j)=>({kind,settlement:p.id,line,sourceDoor:ids[i],targetDoor:ids[j]});
  shard.metro={lines:[short,long],regional:[request(rural?'rural':'local',rural?hamlet:place,original,1,26),
    request('local',place,alternate,3,54)]};
  const route=(line,i)=>[line.id,...line.stations.map(s=>s.id),ids[i]];
  shard.shopping=rural?{routes:[route(long,54)],doors:[[ids[3],0]]}:
    {routes:[route(short,26),route(long,54)],doors:[[ids[1],0],[ids[2],0],[ids[3],1]]};
  const proof=[{district,place:rural?hamlet.id:place.id,rail:[1,2].map(i=>[ids[i],rural?-1:0]),transfers:[]}];
  return {shard,short,long,ids,proof,run:settings=>surveyStationReuse(shard,{...fixtureContext,proof,...settings})};
}

test('an existing line works in reverse for every local home, including the actual return departure',()=>{
  const {shard,run,short,long,ids}=fixture({reverse:true});
  const snapshot=structuredClone(shard);
  assert.ok(stationSpanM(short)<1000&&stationSpanM(long)>1000);
  const {rows}=run({runHost:true});
  assert.deepEqual(run({cache:false}).rows,rows);
  assert.equal(rows.length,1);
  const [r]=rows,[q]=r.options;
  assert.equal(r.homes,2);assert.equal(r.units,2);assert.equal(r.reason,null);
  assert.deepEqual([q.line,q.entryId,q.exitId,q.targetDoor],[alternate,'near','distant',ids[26]]);
  assert.ok(q.maxEntryM>=18&&q.maxEntryM<=800&&q.maxExitM>=18&&q.maxExitM<=800);
  assert.ok(q.oldHeadwayMs>0&&q.headwayMs>0&&q.maxTimeDeltaMs>=q.meanTimeDeltaMs);
  assert.ok(Math.abs(q.meanWalkM-q.oldMeanWalkM-q.meanWalkDeltaM)<.002);
  assert.deepEqual(shard,snapshot);
});

test('rural coverage requires all dwellings and a genuine equivalent store, with no new entrance',()=>{
  const {shard,run,ids,proof}=fixture({rural:true,far:true});
  const [row]=run().rows;
  assert.equal(row.kind,'rural');
  assert.equal(row.homes,2);
  assert.equal(row.options[0].targetDoor,ids[54]);
  assert.equal(row.options[0].originalShop,false);
  shard.specs[2].type='bookshop';
  assert.equal(run().rows[0].options.length,0);
  shard.specs[2].type='lodging';
  assert.equal(run({sameTypeOnly:false}).rows[0].options.length,0);
  proof[0].rail.pop();
  assert.throws(()=>run(),/previous assignment/);
});

test('eligibility is explicit, independent trials never self-reference, and transfer demands are protected',()=>{
  const {run,proof,long}=fixture();
  assert.equal(run({retained:[]}).rows[0].options.length,0);
  assert.throws(()=>run({closed:[original],retained:[original]}),/ambiguous status/);
  const trials=run({closed:[original,alternate],individually:true,proof:null}).rows;
  assert.equal(trials.length,2);
  assert.ok(trials.every(r=>r.options.every(q=>r.line!==q.line)));
  proof[0].transfers.push(['extension','store',['xlm-other',original]]);
  assert.equal(run().rows[0].reason,'protected-transfer');
  proof[0].transfers=[];
  long.stations[0].exits=[{id:'another-lift'}];
  assert.equal(run().rows[0].options.length,0);
});

test('one inaccessible door, uncovered water, or an over-budget lift prevents a common journey',()=>{
  const {shard,run,ids,proof,long}=fixture();
  assert.equal(run({water:()=>true}).rows[0].options.length,0);
  shard.shopping.doors.push([ids[46],0]);proof[0].rail.push([ids[46],0]);
  assert.equal(run().rows[0].reason,'no-common-entry');
  shard.shopping.doors.pop();proof[0].rail.pop();
  long.stations[0].depthM=798;
  assert.equal(run().rows[0].options.length,0);
});

test('cached and ordinary crossing searches agree and invalidation drops the offline snapshot',()=>{
  const {shard,ids}=fixture(),view=openDistrict(shard);
  let open=true;
  const network=n=>createStreetNetwork({...view,groundClear:()=>open,neighbourCacheSize:n});
  const fresh=network(0),memo=network(256);
  const home=view.locate(ids[5]).point,shop=view.locate(ids[26]).point;
  const node=fresh.anchors(home)[0].node;
  assert.deepEqual(memo.walk(home,shop),fresh.walk(home,shop));
  assert.ok([...memo.neighbours(node)].length>0);
  open=false;
  assert.equal([...fresh.neighbours(node)].length,0);
  memo.invalidate();
  assert.equal([...memo.neighbours(node)].length,0);
});

test('an incomplete local directory cannot shrink the original service demand',()=>{
  const {shard,run}=fixture();
  shard.shopping.doors.splice(1,1);
  assert.throws(()=>run(),/omitted dwelling/);
});
