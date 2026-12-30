import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {historicNativePreflightAuthority,nativeProjection,nativeHistoricStoredOrigin,nativeHistoricExit} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
const root=process.env.XILE_SIGNED_MAP_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url)),read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true}),lot=await view.locate('district-0-4',pin);
const raw=expand(region(simulate(0)),0,()=>{});
const oldNative=nativeProjection(view).streets(raw);
const nowNative=nativeProjection(view,{historicNativePreflight:historicNativePreflightAuthority}).streets(raw);
const door=[8274124,8549388],id='road-989373584',box=[8274021,8549178,206,187];
const origin=[8274124,8549272],d=view.districtAt(...origin),district=await view.district(d,pin);
assert(streetGround(district,oldNative).clear(origin,door,8));
assert(!streetGround(district,nowNative).clear(origin,door,8));
assert(nativeHistoricStoredOrigin(nowNative.at(...origin),origin));
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),base='https://isolated-historic-native.invalid',user='isolated-historic-native-foot';
test('old legitimate public street point stays exact across new shell, adjacent actual owner exits, cold reads, and no reentry',async t=>{
 const {db,d1,set}=database(t);set(user);
 const env={XILE_DB:d1},clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const redirects=new Map([[lot.district,[null,null,null,lot.id,null,[]]]]);
 // Seed through the actual old ordinary owner, where the original building
 // point was open public ground. Every later openActor is a cold new host.
 function owner(original,seed=false){
  const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects});
  const openActor=async(e,c)=>{const a=await open(e,c);return !seed||a.record?a:{...a,initialDoor:lot.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:origin[0],y:origin[1]}}}};
  return createOwnerScene({view,original,openActor});
 }
 async function send(original,body=null,seed=false){
  const res=await owner(original,seed)(new Request(base+'/scene/pose',{method:body?'POST':'GET',headers:{
   'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:base},...(body?{body:JSON.stringify(body)}:{})}),env,{user,action:'pose',pin,bundleDigest,releaseDigest});
  return {status:res.status,body:await res.json()};
 }
 const row=()=>db.prepare('SELECT seq,state_json FROM world63_map_journeys_v1').get();
 const initial=await send(oldNative,null,true);assert.equal(initial.status,200,JSON.stringify(initial));assert.deepEqual(initial.body.pose.point,origin);
 const before=row(),afterSwitch=await send(nowNative);assert.equal(afterSwitch.status,200,JSON.stringify(afterSwitch));
 assert.deepEqual(afterSwitch.body.pose.point,origin);assert.equal(row().seq,before.seq);assert.equal(row().state_json,before.state_json);
 let last=afterSwitch.body.pose,steps=0;
 // Refuse actual attempted movement towards the new blocked north wall:
 // keep saved coordinates unchanged, do not automatically move to a door.
 clock.motionMs+=1000;clock.worldMs+=1500;
 const denied=await send(nowNative,{pin,action:'move',seq:last.seq,points:[[origin[0],origin[1]-4]]});
 assert.equal(denied.body.ok,false,JSON.stringify(denied));assert.equal(row().seq,last.seq);
 while(last.point[1]<door[1]){
  const next=[last.point[0],Math.min(door[1],last.point[1]+4)];clock.motionMs+=1000;clock.worldMs+=1500;
  const got=await send(nowNative,{pin,action:'move',seq:last.seq,points:[next],acceptPrefix:true});
  assert.equal(got.status,200,JSON.stringify({last,next,got}));assert.deepEqual(got.body.pose.point,next);
  assert.equal(got.body.pose.seq,last.seq+1);last=got.body.pose;steps++;
  if(steps===5||steps===15||last.point[1]===door[1]){
   const cold=await send(nowNative);assert.deepEqual(cold.body.pose,last);assert.equal(row().seq,last.seq);
  }
 }
 assert.equal(steps,29);assert.deepEqual(last.point,door);assert(!nativeHistoricExit(nowNative.at(...door),door,[door[0],door[1]-20]));
 // Walking from the original doorway back into the facade is not admitted
 // by the historic-street exception. Original room rights remain absent.
 clock.motionMs+=1000;clock.worldMs+=1500;
 const wrong=await send(nowNative,{pin,action:'move',seq:last.seq,points:[[door[0],door[1]-40]]});
 assert.equal(wrong.body.ok,false,JSON.stringify(wrong));assert.equal(row().seq,last.seq);
 const wrongDoor=await send(nowNative,{pin,action:'enter',seq:last.seq,door:id});assert(wrongDoor.status===409||wrongDoor.body.ok===false);
 const final=await send(nowNative);assert.deepEqual(final.body.pose,last);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_formal_motion_heads').get().n,0);
 console.log(JSON.stringify({steps,old:origin,final:last.point,seq:last.seq,oldId:id,rightsCreated:0}));
});
