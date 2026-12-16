import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import worker,{processWorld} from './worker.mjs';
import {capture,junctionAt,issue,trafficAction} from './traffic.mjs';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {instruction} from '../../site/city2d-junction.js';
import {junctionTraffic} from '../../site/city2d-traffic.js';
import {attendance} from './attendance.mjs';
import {presence} from './presence.mjs';

const node=junctionAt(coreX+160,coreY+200);
const time=3700000;
function point(dir,along,at){
 const d=dir>1?-1:1;
 const [x,y]=dir%2?[-36,along]:[along,36];
 return {x:node.x+x*d,y:node.y+y*d,angle:dir*Math.PI/2,style:'sedan',paint:1,at}
}
const hit=(dir=0,at=time)=>capture(point(dir,-144,at),point(dir,-116,at+10000));
test('approach bars, direction and shared clock are identical on both axes',()=>{
 for(let d=0;d<4;d++){
  const at=3800000+d%2*250000;
  const event=hit(d,at);
  assert.equal(event.dir,d);
  const p={history:[]},s={now:at+10000};
  assert.equal(issue(s,p,event).fine,60);
  assert.equal(issue(s,p,event),undefined);
  assert.equal(p.tickets.length,1);
  assert.equal(capture(point(d,-172,at),point(d,-133,at+10000)),undefined);
  assert.equal(capture(point(d,-124,at),point(d,-98,at+10000)),undefined);
  assert.equal(capture(point(d,-117,at),point(d,-140,at+10000)),undefined);
  assert.equal(capture(point(d,-155,at),point(d,-110,at+110000)).dir,d);
  assert.equal(capture(point(d,-155,at),point(d,-110,at+151000)),undefined)
 }
});
test('no charge on green, transitional light, opposing lane, repeal or impossible jump',()=>{
 const p={history:[]},s={now:3900000};
 assert.equal(issue(s,p,hit(0,3500000)),undefined);
 assert.equal(issue(s,p,hit(0,3610000)),undefined);
 assert.equal(issue({...s,statutes:{redLight:{enabled:false}}},p,hit()),undefined);
 assert.equal(issue({...s,statutes:{redLight:{enabled:true,at:3850000}}},p,hit()),undefined);
 const from=point(0,-140,time),to=point(0,-100,time+10000);
 assert.equal(capture({...from,y:from.y-72},{...to,y:to.y-72}),undefined);
 assert.equal(capture(from,{...to,x:to.x+400}),undefined);
 assert.equal(capture(from,{...to,angle:Math.PI}),undefined);
 assert.equal(p.tickets,undefined)
});
test('an officer on foot can hold, clear, release and hand the junction back',()=>{
 const s={now:time,firms:[{sector:1}]},a={op:'南北放行'},spot={...node,room:'street'};
 const p={firm:0,work:{elapsed:0}},check=assert.ok;
 const post=id=>trafficAction(s,id,p,a,spot,check);
 assert.throws(()=>trafficAction(s,'a',{...p,work:null},a,spot,check));
 assert.throws(()=>trafficAction(s,'a',p,a,{...spot,x:node.x+500},check));
 post('a');
 assert.throws(()=>post('b'));
 const phases=t=>instruction(node,time+t,s.trafficOrders).lights;
 assert.deepEqual(phases(0),[0,0]);
 assert.deepEqual(phases(115000),[0,2]);
 assert.deepEqual(phases(1499000),[0,0]);
 assert.deepEqual(phases(1500001),instruction(node,time+1500001).lights);
 attendance(p.work,s.firms[0],spot,time+110000);
 assert.equal(p.work.offSite,false);
 s.now+=120000;a.op='恢复自动';post('a');
 assert.equal(p.work.post,undefined)
});
test('vehicles keep their places at a hold and move forward in order on green',()=>{
 const apply=junctionTraffic();
 const lane=x=>({route:String(x),axis:0,d:1,x:node.x+x,y:node.y+36,angle:0});
 const rules=lights=>new Map([[node.key,{node,lights,mode:'全向停止'}]]);
 let cars=apply([lane(-183),lane(-337),lane(22)],rules([0,0]),0);
 assert.equal(cars.length,3);
 assert.equal(cars.filter(c=>c.brake).length,2);
 cars=apply([],rules([0,0]),100);
 assert.equal(cars.length,2);
 const [first,second]=cars.map(c=>c.x);
 cars=apply([],rules([2,0]),300);
 assert.ok(cars[0].x>first&&cars[1].x>second&&cars[0].x-cars[1].x>=149);
 for(let i=1;i<=100;i++)cars=apply([],rules([2,0]),300+200*i);
 assert.equal(cars.length,0)
});
test('server samples issue only to driver, frozen account rolls back, payment and request replay conserve funds',async()=>{
 const env=sandbox(),{id,token}=await guest(env.db),other=await guest(env.db);
 let now=time;
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs:now,rate:50})};
 const call=(body,path='')=>worker.fetch(new Request('https://example.test/api/world/society'+path,{method:'POST',headers:{origin:'https://example.test','content-type':'application/json',cookie:'trial_id='+token},body:JSON.stringify(body)}),env);
 const sample=along=>call({...point(0,along,now),room:'street',vehicle:true,driving:true},'/presence');
 const start=await processWorld(env,id);
 assert.equal((await call({type:'camera',event:hit(),request:crypto.randomUUID()})).status,403);
 assert.equal((await sample(-153)).status,200);
 now+=10000;
 const {ticket}=await (await sample(-105)).json();
 assert.equal(ticket.fine,60);
 assert.equal((await processWorld(env,other.id)).me.tickets,undefined);
 const command={type:'traffic',op:'pay',ticket:ticket.id,request:crypto.randomUUID()};
 await assert.rejects(processWorld(env,other.id,command));
 const freeze=v=>env.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(v,id);
 freeze(1);
 assert.equal((await call(command)).status,409);
 const before=await processWorld(env,id);
 assert.equal(before.treasury,start.treasury);assert.ok(!before.me.tickets[0].paid);
 freeze(0);
 const result=await Promise.all([call(command),call(command)]);
 assert.deepEqual(result.map(r=>r.status),[200,200]);
 assert.equal((await call({...command,request:crypto.randomUUID()})).status,409);
 const paid=await processWorld(env,id);
 assert.equal(paid.treasury-start.treasury,60);
 assert.equal(paid.account.deposit,1940);
 assert.equal(paid.ledger.length,1)
});

test('presence persists a driver sample and captures a crossing after a delayed heartbeat',async()=>{
 const env=sandbox(),{id}=await guest(env.db),events=[];
 const sample=(along,at,stamp)=>presence(env.XILE_DB,id,
  {...point(0,along,at),room:'street',vehicle:true,driving:true},stamp,at,
  event=>{events.push(event);return event});
 await sample(-144,time,1000);
 const saved=await env.XILE_DB.prepare("SELECT json_extract(detail,'$.drive') AS drive FROM society_outfits WHERE actor=?")
  .bind(id).first();
 assert.equal(JSON.parse(saved.drive).x,node.x-144);
 const result=await sample(-105,time+110000,3200);
 assert.equal(events.length,1);
 assert.equal(events[0].dir,0);
 assert.equal(events[0].x,node.x-128);
 assert.equal(result.ticket.to,time+110000);
});

import {progressDrivers,settleDrivers} from './traffic.mjs';
import {vanPosition} from '../../site/city2d-junction.js';
import {shiftMs,address,towns} from '../../site/city2d-jobs.js';
import {national,streetTop} from '../../site/city2d-grid.js';
test('real freight staff wait on red or incur a personal citation, including on sparse updates',()=>{
 const run={index:0,node,style:'van',paint:1,arrive:time,rush:true};
 const setup=()=>({treasury:300,now:time,tick:1,npcs:[{funds:10}],couriers:[{...run}]});
 const s=setup(),sparse=setup(),calm=setup(),legal=setup();
 legal.statutes={redLight:{enabled:false}};
 calm.couriers[0].rush=false;
 progressDrivers(s,time);
 progressDrivers(calm,time);
 assert.equal(vanPosition(calm.couriers[0],time+50000).brake,true);
 assert.equal(vanPosition(s.couriers[0],time+60000).x,node.x-128);
 progressDrivers(s,time+80000);
 for(const world of [s,sparse,calm,legal])progressDrivers(world,time+2000000);
 assert.deepEqual(s.npcs,sparse.npcs);
 assert.equal(calm.npcs[0].tickets,undefined);
 assert.equal(legal.npcs[0].tickets,undefined);
 assert.equal(s.npcs[0].tickets.length,1);
 settleDrivers(s);
 assert.equal(s.treasury,300);
 s.npcs[0].funds+=100;
 settleDrivers(s);settleDrivers(s);
 assert.equal(s.npcs[0].funds,50);
 assert.equal(s.treasury,360);
 assert.equal(s.npcs[0].tickets[0].paid,shiftMs)
});
test('traffic officers have at least one ordinary intersection in each administrative quarter',{skip:!national},()=>{
 for(const [city,name] of towns.entries()){
  const {i,j}=address(city,1);
  const d=[0,1,-1];
  assert.ok(d.some(a=>d.some(b=>junctionAt((i+a)*840+420,streetTop(j+b)+280))),name)
 }
});

import {installation,cameraAt,crossing,overLine} from '../../site/city2d-junction.js';
import {express,rail,avenues,corridor} from '../../site/city2d-corridors.js';
test('each approach has a stable lens, but an unlit or grade-separated junction cannot issue a red ticket',()=>{
 const base={x:840,y:720,dy:160};
 for(const part of [{rural:true},{place:{promenade:true}},{network:{closed:1}},{avenue:{tram:false},network:{tunnel:true,spine:{}}}]){
  const tile={...base,...part},at=installation(tile);
  const ids=[0,1,2,3].map(d=>cameraAt(at,d).id);
  assert.equal(new Set(ids).size,4);
  assert.equal(crossing(tile),undefined)
 }
 assert.equal(installation({...base,lake:true}),undefined);
 for(const route of avenues){
  for(let n=0;n<72;n++){
   const tile={...base,x:(route.left+n)*840,y:streetTop(route.j),avenue:corridor(route.left+n,route.j)};
   const node=crossing(tile);
   for(const lane of tile.avenue.tram?[rail.inner,rail.outer]:express.lanes){
    for(const d of [-1,1]){
     const y=node.y+lane*d;
     const left={x:node.x-125*d,y,at:10},right={x:node.x-91*d,y,at:30};
     const hit=overLine(node,left,right);
     assert.equal(hit.x,node.x-109*d);
     assert.equal(cameraAt(node,hit.dir).dir,d>0?0:2)
    }
   }
   assert.equal(overLine(node,{x:node.x-125,y:node.y+4,at:10},{x:node.x-91,y:node.y+4,at:30}),undefined)
  }
 }
});
test('camera capture survives storage, and is identical for the officer and driver',()=>{
 const p={history:[]},s={now:time+10000,people:{officer:{}},
  trafficOrders:[{...node,actor:'officer',at:time-120000,until:time+250000,mode:'南北放行'}]};
 const result=issue(s,p,hit());
 const stored=JSON.parse(JSON.stringify(result.frame));
 assert.equal(stored.camera,cameraAt(node,0).id);
 assert.equal(stored.vehicles[0].x,node.x-128);
 assert.deepEqual(stored.lights,[0,2]);
 assert.deepEqual(stored,JSON.parse(JSON.stringify(s.people.officer.cameraBook[0].frame)))
});
