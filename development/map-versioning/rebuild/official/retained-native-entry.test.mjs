import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync} from 'node:fs';import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {streetRow} from '../../../../site/city2d-grid.js';
import {blockClear} from '../../../../site/city2d-rebuild-physics.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {projectEntry as candidate} from './entry-point.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {liveActor} from './actor.mjs';
import {database} from './isolated.mjs';
const root=fileURLToPath(new URL('../rail-map/',import.meta.url)),read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true}),original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const area='YD-XL-XLC-YX',district=await view.district(area,pin),ground=streetGround(district,original);
const start='xlb-yd-xl-xlc-dispersed-0002-4',startLot=await view.locate(start,pin);assert(startLot&&startLot.district===area);
const redirects=new Map([[area,[area,'银杏区','喜乐城',start,[],[['喜乐城',7892220,8337320]]]]]);
const clear=[7847020,8340360],blocked=[7846990,8340330],measured=(await view.locate('shop',pin)).point;
const query=(f,p,opts={},native=original)=>f({row:{room:'street',generation:1,x:p[0],y:p[1],vehicle:0,...opts},view,original:native,claim:null,birth:null,redirects});
const info=p=>ground.lookup(Math.floor(p[0]/840),streetRow(p[1]));
test('retained real native street foot is not reassigned to a door',async()=>{
 assert.equal(info(clear).changed,false);assert(info(clear).tile);assert.equal(ground.clear(clear,clear,8),true);
 assert.equal(district.at(...clear),null);
 const b=await query(candidate,clear);
 assert.equal(b.initialDoor,start);assert.equal(b.migration.ok,true);assert.deepEqual([b.migration.pose.x,b.migration.pose.y],clear);
 assert.deepEqual(b.migration.pose.mapManifestDigest,pin.manifestDigest);
 const motion=await query(candidate,measured,{room:'shop:1',mx:clear[0],my:clear[1],since:2,seen:1});
 assert.deepEqual([motion.migration.pose.x,motion.migration.pose.y],clear);
});
test('native terrain, unavailable tile and occupied/vehicle historical foot retain old guards',async()=>{
 assert.equal(info(blocked).changed,false);assert(info(blocked).tile);assert.equal(ground.clear(blocked,blocked,8),false);
 assert.equal((await query(candidate,blocked)).migration,undefined);
 assert.equal((await query(candidate,clear,{},null)).migration,undefined);
 for(const flags of [{vehicle:1},{occupied:1}]){
  const opts={...flags,mx:clear[0],my:clear[1],since:2,seen:1};
  assert.equal((await query(candidate,clear,opts)).migration,undefined);
 }
});
test('current measured legal old point and normal indoor route unchanged',async()=>{
 assert(info(measured).changed&&blockClear(district.at(...measured),measured)&&ground.clear(measured,measured,8));
 const b=await query(candidate,measured);assert(b.migration?.ok);assert.deepEqual([b.migration.pose.x,b.migration.pose.y],measured);
 const opts={room:'shop:1'};const inside=await query(candidate,measured,opts);assert(inside.migration?.ok);assert.equal(inside.migration.pose.locationId,'shop');assert.equal(inside.migration.pose.scene,'indoor');
});

test('real owner first old-native admission and cold refresh retain only legitimate original position',async t=>{
 const owner=liveActor;
  const user='isolated-native-historical-foot',releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated.invalid';
  const point=clear,districtId=area;
  const {db,d1,set}=database(t);set(user);
  db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(user,'street',...point,0,1);
  const originalPerson=()=>db.prepare('SELECT body,revision FROM society_entities WHERE entity_id=?').get(user);
  const identity=originalPerson();
  const tick={motionMs:80000,worldMs:5000000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:1};
  const redirects=new Map([[districtId,[districtId,'银杏区','喜乐城',start,[],[['喜乐城',7892220,8337320]]]]]);
  const env={XILE_DB:d1};
  const open=()=>owner({view,original,redirects,activeRelease:()=>releaseDigest,readClock:()=>({...tick}),onJourneyHold:reason=>assert.fail(reason)});
  const send=async body=>{const handler=createOwnerScene({view,original,openActor:open()});
    const r=await handler(new Request(origin+'/pose',{headers:{Origin:origin,'Content-Type':'application/json','If-Match':'"'+pin.manifestDigest+'"'},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{user,action:'pose',pin,bundleDigest,releaseDigest});
    const payload=await r.json();assert.equal(r.status,200,JSON.stringify(payload));return payload;};
  const first=await send(),rows=()=>db.prepare('SELECT revision,seq,state_json FROM world63_map_journeys_v1').all();
  assert(first.ok);assert.equal(rows().length,1);assert.deepEqual(originalPerson(),identity);
  const checkpoint=rows(),again=await send();assert.equal(again.scope,first.scope);assert.deepEqual(again.pose,first.pose);assert.deepEqual(rows(),checkpoint);

  assert.deepEqual(first.pose.point,point);assert.equal(first.pose.scene,'street');assert.equal(first.pose.seq,1);
  const district=await view.district(districtId,pin),ground=streetGround(district,original);
  const next=[[8,0],[-8,0],[0,8],[0,-8]].map(([x,y])=>[point[0]+x,point[1]+y]).find(v=>ground.clear(point,v,8));assert(next);
  tick.motionMs+=1000;tick.worldMs+=50000;
  const moved=await send({pin,action:'move',seq:first.pose.seq,points:[next],acceptPrefix:true});
  assert(moved.ok);assert.deepEqual(moved.pose.point,next);assert.equal(rows()[0].seq,checkpoint[0].seq+1);
  const recovered=await send();assert.deepEqual(recovered.pose,moved.pose);assert.deepEqual(originalPerson(),identity);
});
