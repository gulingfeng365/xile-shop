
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
test('signed Worker HTTP: actual heavy registered titles, new verified depot and durable heavy haul',async t=>{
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

 const model=fleet.findIndex(m=>m[4]==='v-tow'),tow=model;
 const rent=async(who,m,city=0)=>call(who,{type:'rentCar',model:m,city,price:quoteCar(m).daily,request:request()});
 const rented=await rent(a,model),truck=await rent(b,tow),towScope=await roleScope(b);
 const world=expand(region(simulate(0)),0,()=>{}),dim=models['v-tow'],victimModel=models['v-tow'];
 const choice=chooseRegisteredDepotBay(world,{city:0,model});assert.ok(choice.ok);assert.equal(choice.pickup.key,'depot:0:heavy-freight-apron');
 const p=choice.pickup,angle=p.heading,ux=Math.round(Math.cos(angle)),uy=Math.round(Math.sin(angle)),target={x:p.x,y:p.y,angle};
 const valid=(pose,m)=>waterHullClear(world,m,pose.x,pose.y,pose.angle)&&clearWaterAdmissionHull(world,m,pose.x,pose.y,pose.angle);
 let route;for(const sign of [1,-1])for(let gap=130;gap<=270&&!route;gap+=10){
  if(gap<dim[0]+victimModel[0]+8)continue;
  const startCar={...target,x:target.x-sign*ux*40,y:target.y-sign*uy*40};
  const startTow={...startCar,x:startCar.x+sign*ux*gap,y:startCar.y+sign*uy*gap};
  if(Array.from({length:41},(_,i)=>({v:{...startCar,x:startCar.x+sign*ux*i,y:startCar.y+sign*uy*i},t:{...startTow,x:startTow.x+sign*ux*i,y:startTow.y+sign*uy*i}})).every(({v,t})=>valid(v,victimModel)&&valid(t,dim)))route={startCar,startTow,sign};
 }
 assert.ok(route);const {startCar,startTow,sign}=route,car=rented.me.caravan;
 // Explicit disposable fixture: already recovered roadside car near its newly
 // verified depot. A complete lake-to-garage browser journey is not claimed.
 const incident={stage:'rescue-requested',revision:4,entry:startCar,pose:startCar,shoreRecoveredAt:now}; 
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.condition',78,'$.caravan.waterIncident',json(?)) WHERE kind='people' AND entity_id=?").run(JSON.stringify(incident),a.id).changes,1);
 let board=(await call(b)).vehicleRescueBoard;assert.equal(board.length,1);
 assert.equal((await call(c)).vehicleRescueBoard.length,0);
 const presence=(who,pos,style,vehicle=true,status=200)=>call(who,{room:'street',...pos,vehicle,style,driving:true},status,'/presence');
 const dispatch=op=>({type:'vehicleWater',op,scope:towScope,request:request(),plate:car.plate,purchased:car.purchased,revision:board[0].revision});
 let spot=startTow;
 async function fresh(pos=spot){now+=300;motion+=10000;await new Promise(r=>setTimeout(r,180));await presence(b,pos,'v-tow');spot=pos}
 const go=async op=>{const r=await call(b,dispatch(op));board=r.vehicleRescueBoard;return r};
 await fresh();await go('claimRescue');await fresh();await go('arriveRescue');await fresh();await go('beginHaul');
 assert.equal(board[0].depot.key,choice.pickup.key);assert.equal(board[0].stage,'hauling');
 await call(b,dispatch('unloadDepot'),409);
 await call(b,dispatch('haulCheckpoint'),409);
 for(let n=0;n<4;n++){await fresh({...spot,x:spot.x+sign*ux*10,y:spot.y+sign*uy*10});await go('haulCheckpoint')}
 assert.deepEqual(board[0].pose,target);
 await fresh();await go('unloadDepot');assert.equal(board.length,0);
 let owner=await call(a);assert.deepEqual(owner.me.caravan.waterIncident.pose,target);
 assert.ok(owner.me.caravan.waterIncident.depotRecoveredAt!=null);assert.equal(owner.me.caravan.condition,78);
 assert.equal(owner.account.deposit,rented.account.deposit);assert.equal((await call(b)).account.deposit,truck.account.deposit);
 assert.equal((await call(c)).account.deposit,1000);
 const expected={"/city2d-orbit.js":"390eb59bf059d5d617aeba8f96f144c969c72940b17a97036760bf2bcbff24cc","/city2d.js":"9f83a2475555a5619e679be903fea3335a6ab30a520e5c30e10ab3b16aca81d3","/city2d-perspective.js":"c2a7e1329f054b76831b7a7dc440e35bed1e8268b2f8cf98547eaae466569a8d","/city2d-waypoint.js":"dac9b50ab4e746e4249f590d0e817ff086a344bc5a95b311f43ea93c7d3b76b8","/open-world.html":"63fa8e72ea315c47c6345069f45b5159c3ce43442160e6155491bf6741506787"};for(const [path,sha] of Object.entries(expected)){const ep=path==='/open-world.html'?'/open-world':'/world63-assets'+path;const r=await app.fetch(new Request(origin+ep,{headers:{origin,'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+a.token}}),env);assert.equal(r.status,200,ep);let bytes=Buffer.from(await r.arrayBuffer());if(bytes[0]===31&&bytes[1]===139)bytes=gunzipSync(bytes);const text=bytes.toString();if(path==='/open-world.html'){assert.ok(text.includes('orbitBitmap'),ep+' missing cache tag')}else assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,ep);}
 console.log('exact static Worker GET cache assets',Object.keys(expected).length);
 const stored=(await readState(env.XILE_DB)).state.people[a.id].caravan;
 assert.deepEqual(stored.waterIncident.pose,target);assert.equal(stored.condition,78);

});
