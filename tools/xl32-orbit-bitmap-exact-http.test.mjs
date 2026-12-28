
import test from 'node:test'; import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import sourceApp,{processWorld} from '../development/society/worker.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {readState} from '../development/society/storage.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {waterHullClear,clearWaterAdmissionHull,waterSweepClear} from '../site/city2d-drive-ground.js';
const candidate=process.env.HEAVY_DEPOT_CANDIDATE;
test('signed Worker HTTP: exact static bitmap assets, authorized cache and ordinary title unaffected',async t=>{
 const app=candidate?(await import(pathToFileURL(candidate))).default:sourceApp;
 const env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,5000),b=await guest(env.db,5000),c=await guest(env.db,1000);
 let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b,c])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 // Isolated role fixture only: assign a real existing transport firm and
 // role, including the firm staffing row. No live employment or account write.
 for(const who of [a,b]){assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.firm',8,'$.role',0) WHERE kind='people' AND entity_id=?").run(who.id).changes,1);assert.equal(env.db.prepare("UPDATE society_entities SET body=json_insert(body,'$.staff[#]',?) WHERE kind='firms' AND entity_id='8'").run(who.id).changes,1)}
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1'});
 if(!candidate)env[existingWorld63]=true;
 const origin='https://vehicle-rescue-proof.invalid',endpoint=candidate?'/api/world/world63/society':'/api/world/society';
 const request=()=>crypto.randomUUID();
 async function call(who,body,status=200,suffix=''){
  const r=await app.fetch(new Request(origin+endpoint+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,status,JSON.stringify(data.error)+' command='+body?.op);return data;
 }
 const roleScope=async who=>candidate?(await call(who)).visualReturnScope:world63VisualReturnScope(env.XILE_DB,who.id,(await readState(env.XILE_DB)).state.people[who.id]);

 const expected={"/city2d-orbit.js":"390eb59bf059d5d617aeba8f96f144c969c72940b17a97036760bf2bcbff24cc","/city2d.js":"15a9eae492bba5875b6a71a70951334a06f4ce6dbb904a4000efec3fd9018624","/city2d-perspective.js":"c2a7e1329f054b76831b7a7dc440e35bed1e8268b2f8cf98547eaae466569a8d","/city2d-waypoint.js":"dac9b50ab4e746e4249f590d0e817ff086a344bc5a95b311f43ea93c7d3b76b8","/open-world.html":"74dab9f14f1e49b8b3a6f4b1b3d23c3beb8fd418a1d515410bff903ac888064b"};
 for(const [path,sha] of Object.entries(expected)){const ep=path==='/open-world.html'?'/open-world':'/world63-assets'+path;const r=await app.fetch(new Request(origin+ep,{headers:{origin,'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+a.token}}),env);assert.equal(r.status,200,ep);let bytes=Buffer.from(await r.arrayBuffer());if(bytes[0]===31&&bytes[1]===139)bytes=gunzipSync(bytes);if(path==='/open-world.html'){assert.ok(bytes.toString().includes('orbitBitmap'),ep+' missing cache tag')}else assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,ep);}
 console.log('exact static Worker GET cache assets',Object.keys(expected).length);
 const model=fleet.findIndex(m=>m[4]==='v-bean'),before=await call(a);assert.ok(model>=0);const rented=await call(a,{type:'rentCar',model,city:0,price:quoteCar(model).daily,request:request()});assert.equal(rented.account.deposit,before.account.deposit-quoteCar(model).daily);assert.ok(rented.me.caravan.plate);assert.equal((await call(a)).me.caravan.plate,rented.me.caravan.plate);assert.equal((await call(c)).account.deposit,1000);
});