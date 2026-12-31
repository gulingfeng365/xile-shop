
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import sourceApp,{processWorld} from '../development/society/worker.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {readState} from '../development/society/storage.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {waterHullClear,clearWaterAdmissionHull,waterSweepClear} from '../site/city2d-drive-ground.js';
const candidate=process.env.VEHICLE_RESCUE_PULL_CANDIDATE;
test('signed Worker HTTP: actual registered flatbed pulls stranded car onto mapped dry shore',async t=>{
 const app=candidate?(await import(pathToFileURL(candidate))).default:sourceApp;
 const env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,1000),b=await guest(env.db,5000),c=await guest(env.db,1000);
 let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b,c])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 // Isolated role fixture only: assign a real existing transport firm and
 // role, including the firm staffing row. No live employment or account write.
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.firm',8,'$.role',0) WHERE kind='people' AND entity_id=?").run(b.id).changes,1);
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_insert(body,'$.staff[#]',?) WHERE kind='firms' AND entity_id='8'").run(b.id).changes,1);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',WORLD63_HIGHWAY_TOLL:'authorized-v1'});
 if(!candidate)env[existingWorld63]=true;
 const origin='https://vehicle-rescue-proof.invalid',endpoint=candidate?'/api/world/world63/society':'/api/world/society';
 const request=()=>crypto.randomUUID();
 async function call(who,body,status=200,suffix=''){
  const r=await app.fetch(new Request(origin+endpoint+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,status,JSON.stringify(data.error)+' command='+body?.op);return data;
 }
 const roleScope=async who=>candidate?(await call(who)).visualReturnScope:world63VisualReturnScope(env.XILE_DB,who.id,(await readState(env.XILE_DB)).state.people[who.id]);
 const model=fleet.findIndex(m=>m[4]==='v-bean'),tow=fleet.findIndex(m=>m[4]==='v-tow');
 const rent=async(who,m)=>call(who,{type:'rentCar',model:m,city:0,price:quoteCar(m).daily,request:request()});
 const rented=await rent(a,model),truck=await rent(b,tow),scope=await roleScope(a),towScope=await roleScope(b),otherScope=await roleScope(c);
 assert.ok(scope&&towScope&&otherScope);
 const car=rented.me.caravan,x=7843920+420,y=8347520+343,angle=Math.PI/2;
 const entry={x,y:y-119-models['v-bean'][0]-2,angle},to={...entry,y:entry.y+4};
 const presence=(who,pos,style,vehicle=true,status=200)=>call(who,{room:'street',...pos,vehicle,style,driving:true},status,'/presence');
 const incident=(op,revision,more={})=>({type:'vehicleWater',op,revision,plate:car.plate,purchased:car.purchased,scope,request:request(),...more});
 await presence(a,entry,'v-bean');
 let q=(await call(a,incident('enter',0,{from:entry,to}))).me.caravan.waterIncident;
 await presence(a,to,'v-bean');
 while(q.stage==='wading'){now+=300;motion+=10000;q=(await call(a,incident('step',q.revision,{to:{...q.pose,y:q.pose.y+20}}))).me.caravan.waterIncident;await presence(a,q.pose,'v-bean')}
 assert.equal(q.stage,'stalled');
 await presence(a,entry,'v-bean',false); // on-foot fixture; not browser movement evidence
 q=(await call(a,incident('requestRescue',q.revision))).me.caravan.waterIncident;
 const startCar=(await readState(env.XILE_DB)).state.people[a.id].caravan;
 let board=(await call(b)).vehicleRescueBoard;
 assert.equal(board.length,1);assert.equal((await call(c)).vehicleRescueBoard.length,0);
 const world=expand(region(simulate(0)),0,()=>{}),dim=models['v-tow'];
 const valid=p=>waterHullClear(world,dim,p.x,p.y,p.angle)&&clearWaterAdmissionHull(world,dim,p.x,p.y,p.angle);
 let poses;
 for(let dy=130;dy<230&&!poses;dy+=5){const seq=[{x,y:entry.y-dy,angle},{x,y:entry.y-dy+10,angle},{x,y:entry.y-dy+20,angle}];if(seq.every(valid)&&Math.hypot(seq[2].x-startCar.waterIncident.pose.x,seq[2].y-startCar.waterIncident.pose.y)>=dim[0]+models['v-bean'][0]+10&&waterSweepClear(world,dim,seq[0],seq[2])&&Array.from({length:61},(_,i)=>({...seq[2],y:seq[2].y-i})).every(valid))poses=seq}
 assert.ok(poses);const [start,step,arrive]=poses;
 const dispatch=(op,scope=towScope)=>({type:'vehicleWater',op,scope,request:request(),plate:car.plate,purchased:car.purchased,revision:board[0].revision});
 await call(c,dispatch('claimRescue',otherScope),409);
 await presence(b,start,'v-tow');
 await call(b,dispatch('claimRescue','wrong-scope'),409);
 let got=await call(b,dispatch('claimRescue'));board=got.vehicleRescueBoard;assert.equal(board[0].stage,'claimed');
 let owner=await call(a);assert.equal(owner.me.caravan.waterIncident.dispatch.stage,'claimed');assert.equal(owner.me.caravan.waterIncident.dispatch.responder,undefined);
 await call(b,dispatch('rescueCheckpoint'),409);
 now+=300;motion+=10000;await new Promise(r=>setTimeout(r,180));
 await presence(b,step,'v-tow');got=await call(b,dispatch('rescueCheckpoint'));board=got.vehicleRescueBoard;assert.equal(board[0].stage,'enroute');
 now+=300;motion+=10000;await new Promise(r=>setTimeout(r,180));
 await presence(b,arrive,'v-tow');got=await call(b,dispatch('arriveRescue'));board=got.vehicleRescueBoard;assert.equal(board[0].stage,'arrived');
 owner=await call(a); assert.equal(owner.me.caravan.waterIncident.dispatch.stage,'arrived');assert.equal(owner.me.caravan.waterIncident.stage,'rescue-requested');
 assert.equal(owner.me.caravan.condition,startCar.condition);assert.deepEqual(owner.me.caravan.waterIncident.pose,startCar.waterIncident.pose);
 assert.equal(owner.account.deposit,rented.account.deposit);assert.equal(got.account.deposit,truck.account.deposit);
 await call(b,dispatch('arriveRescue'),409);
 now+=300;motion+=10000;await new Promise(r=>setTimeout(r,180));await presence(b,arrive,'v-tow');
 got=await call(b,dispatch('hookRescue'));board=got.vehicleRescueBoard;assert.equal(board[0].stage,'pulling');
 assert.deepEqual((await call(a)).me.caravan.waterIncident.pose,startCar.waterIncident.pose);
 await call(b,dispatch('pullRescue'),409);
 let spot=arrive,last=startCar.waterIncident.pose.y,pulls=0;
 while(board[0].stage==='pulling'&&pulls<8){now+=300;motion+=10000;await new Promise(r=>setTimeout(r,180));spot={...spot,y:spot.y-10};await presence(b,spot,'v-tow');got=await call(b,dispatch('pullRescue'));board=got.vehicleRescueBoard;assert.ok(board[0].pose.y<last);last=board[0].pose.y;pulls++}
 assert.ok(pulls>1);assert.equal(board[0].stage,'shore-recovered');
 const recovered=await call(a),position=recovered.me.caravan.waterIncident.pose;
 assert.ok(waterHullClear(world,models['v-bean'],position.x,position.y,position.angle));assert.equal(recovered.me.caravan.condition,startCar.condition);
 assert.equal(recovered.account.deposit,rented.account.deposit);assert.equal(got.account.deposit,truck.account.deposit);
 assert.ok(recovered.me.caravan.waterIncident.shoreRecoveredAt!=null);
 await call(b,dispatch('releaseRescue'));
 const fresh=await call(a);assert.deepEqual(fresh.me.caravan.waterIncident.pose,position);assert.equal(fresh.me.caravan.waterIncident.shoreRecoveredAt,recovered.me.caravan.waterIncident.shoreRecoveredAt);
 assert.equal((await call(a)).me.caravan.waterIncident.dispatch,undefined);
 assert.equal((await call(c)).account.deposit,1000);
});
