import test from 'node:test';
import assert from 'node:assert/strict';
import {readMunicipalRoadGround,municipalRoadHosts,municipalRoadGroundFromCapturedWorks} from './world63-municipal-road-ground.mjs';
import {sandbox} from './preview.mjs';
import {act,advance,create} from './model.mjs';
import {writeState} from './storage.mjs';
import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {options} from '../../site/city2d-works.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {coreX,coreY,streetTop,blockKey} from '../../site/city2d-grid.js';
const make=()=>expand(region(simulate(0)),0,()=>{});
const spot={room:'street',x:coreX+160,y:coreY+200},scope={uid:'test',cid:'test-role',generation:1};
const req='national-initial-world.formal.v1';
async function setup(t){
 const env=sandbox(),s=create(0);t.after(()=>env.db.close());
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',req,'initial-national-world',0,1,0);
 let v=0,previous;
 const save=async()=>{await env.XILE_DB.batch(writeState(env.XILE_DB,s,++v,previous));};
 const key=(t=s.now)=>({worldVersion:v,epoch:req+':0',worldMs:t,motionMs:t,revision:2});
 return {env,s,save,key};
}
test('real municipal order → normalized SQLite → private dual-block map; old snapshot cannot cross a rebuild',async t=>{
 const {env,s,save,key}=await setup(t);await save();
 const hosts=municipalRoadHosts(env.XILE_DB,(_scope,roads,current)=>{
  const w=make();w.syncWorks(roads.records);return {w,current,roads};
 });
 const first=await hosts(scope);assert.ok(first);const {i,j,key:tileKey}=options(first.w,spot.x,spot.y,0).find(b=>b.road==='walk');
 const road=(h,open)=>{
  for(const d of [0,1]){
   const tile=h.w.at(i*840,streetTop(j+d)),x=tile.x+420,y=tile.y+tile.dy+280+(d?-150:150);
   assert.equal(onRoad(tile,x,y),open);
   if(!open)assert.notEqual(pedestrianRoadPlace(tile,x,y),'road');
  }
 };
 road(first,true);assert.ok(await first.current(key()));
 const form={type:'works',op:'apply',i,j,kind:'walk',slot:4,revision:0};
 assert.equal(act(s,'local-tester',form,null,spot),-90);await save();
 const pending=await hosts(scope);road(pending,true);
 const order=s.works[tileKey+'-4'];
 assert.equal(await pending.current(key(order.until)),false,'a due date does not commit construction');
 assert.equal(await first.current(key()),false);
 advance(s,order.until);await save();const building=await hosts(scope);road(building,true);
 const before=key();advance(s,order.until);await save();const closed=await hosts(scope);road(closed,false);
 assert.ok(await closed.current(key()));assert.equal(await building.current(key()),false);
 assert.equal(await readMunicipalRoadGround(env.XILE_DB,before),null);
 assert.equal(closed.roads.records[tileKey+'-4'].phase,'done');
 assert.deepEqual(Object.keys(closed.roads.records[tileKey+'-4']).sort(),['i','j','key','kind','phase','slot']);
 // A new request keeps the closed street closed until committed completion.
 act(s,'local-tester',{...form,revision:1,kind:'road'},null,spot);await save();const restoring=await hosts(scope);
 road(restoring,false);advance(s,s.works[tileKey+'-4'].until+1200000);await save();
 const reopened=await hosts(scope);road(reopened,true);
 assert.ok(await reopened.current(key()));assert.notEqual(closed.roads.signature,reopened.roads.signature);
 assert.equal(await hosts(scope),reopened,'unrelated unchanged topology does not rebuild');
});
test('absent and invalid partitions, epoch mismatch, overlap, duplicates and wrong versions are distinguished',async t=>{
 const {env,s,save,key}=await setup(t);await save();const read=()=>readMunicipalRoadGround(env.XILE_DB,key());
 assert.equal((await read()).signature,'[]');
 const wrong={...key(),epoch:'other'};assert.equal(await readMunicipalRoadGround(env.XILE_DB,wrong),null);
 for(const bad of [null,[],{'danger-4':{slot:0,key:44}}]){
  s.works=bad;await save();assert.equal(await read(),null);
 }
 const r={i:100,j:239,slot:4,phase:'done',kind:'walk',number:5,key:blockKey(100,239)};
 const id=r.key+'-4',other={...r,j:240,number:6,key:blockKey(100,240)};
 for(const o of [{...r,phase:'invalid'},{...r,phase:'requested',until:0},{...r,key:r.key+1},{...r,slot:'4'}]){
  s.works={[id]:o};await save();assert.equal(await read(),null);
 }
 s.works={[id]:r,[other.key+'-4']:other};await save();assert.equal(await read(),null);
 s.works={[id]:r};await save();assert.ok(await read());
 const badKey={...key(),worldVersion:999};assert.equal(await readMunicipalRoadGround(env.XILE_DB,badKey),null);
});

test('captured road object projects the exact same version as the foot without a racing second D1 read',async t=>{
 const {env,s,save,key}=await setup(t);await save();
 const row=()=>({...env.db.prepare("SELECT version,json_extract(body,'$.now') processed,json_extract(body,'$.works') works FROM society_world WHERE singleton=1").get(),epoch:key().epoch});
 const before=row(),empty=municipalRoadGroundFromCapturedWorks(before);
 assert.deepEqual(empty,await readMunicipalRoadGround(env.XILE_DB,key()));
 const r={i:100,j:239,slot:4,phase:'done',kind:'walk',number:5,key:blockKey(100,239)};
 s.works={[r.key+'-4']:r};await save();
 const later=row(),projected=municipalRoadGroundFromCapturedWorks(later);
 assert.deepEqual(projected,await readMunicipalRoadGround(env.XILE_DB,key()));
 assert.deepEqual(municipalRoadGroundFromCapturedWorks(before),empty,'captured old version cannot import new road state');
 assert.notEqual(empty.signature,projected.signature);
 for(const works of ['null','[]','broken',JSON.stringify({'bad-4':r}),JSON.stringify({[r.key+'-4']:{...r,phase:'building',until:0}})])
  assert.equal(municipalRoadGroundFromCapturedWorks({...later,works}),null);
});
