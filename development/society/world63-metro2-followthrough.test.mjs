import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {metro2Cycle,metro2Gate,metro2Run,metro2Sample} from '../../site/city2d-corridors.js';
import {metroFollowthroughMemory,metroFollowthroughKey} from '../../site/city2d-rail-resume.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const city=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function section(a,b){
 const i=city.indexOf(a),j=city.indexOf(b,i+1);
 assert.ok(i>=0&&j>i,a);return city.slice(i,j);
}
const update=section('function updateMetro2(){','function openTransportDesk()');
const arrives=section('  arrive({i,j,name,x:homeX,y:homeY,door},mode){','\n});');
const validRide=a=>{
 if(!Number.isSafeInteger(a.depart)||a.until-a.depart!==metro2Run)return false;
 const b=metro2Sample(a.depart);
 return b?.id===a.id&&b.from===a.from&&b.to===a.to&&b.depart===a.depart&&b.until===a.until;
};
function store(){
 const map=new Map();
 return {map,reload:()=>metroFollowthroughMemory({validRide,
  storage:()=>({getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k),setItem:(k,v)=>map.set(k,v)})})};
}
const params=d=>({scope:d.visualReturnScope,me:d.me,ready:true});

test('formal signed room boarding plus real account switch: only the exact still-active service resumes its private walking plan',async()=>{
 const env=sandbox(),a=await guest(env.db),b=await guest(env.db),base=Math.floor(1802480000000/metro2Cycle)*metro2Cycle;
 const clock={worldMs:base+25000,rate:0,paused:true,revision:1};
 const origin='https://metro-reload-fixture.invalid',api='/api/world/world63/society';
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 for(const actor of [a,b])
  env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(actor.id,JSON.stringify(newBlankPlayer()));
 const owner=world63OwnerEntry([]);
 const req=(actor,path='',body)=>owner.fetch(new Request(origin+api+path,{method:body?'POST':'GET',
  headers:{'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+actor.token,origin,'content-type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const get=async actor=>{const res=await req(actor);assert.equal(res.status,200);return res.json()};
 const unit=metro2Sample(clock.worldMs);
 const dest={name:'市政厅旁入口',x:7894155,y:8350045};
 try{
  assert.equal((await initializePausedNationalWorld(env,{worldMs:clock.worldMs,revision:1})).ok,true);
  Object.assign(clock,{rate:50,paused:false,revision:2});
  for(const actor of [a,b]){
   assert.equal((await req(actor,'/presence',{room:'metro-0:1',x:metro2Gate.x,y:metro2Gate.y,vehicle:false})).status,200);
   assert.equal((await req(actor,'',{type:'metro2',op:'board',from:unit.from,to:unit.to,service:unit.id,request:crypto.randomUUID()})).status,200);
  }
  const aView=await get(a),bView=await get(b);
  assert.notEqual(aView.visualReturnScope,bView.visualReturnScope);
  assert.deepEqual(aView.me.metro2Journey,bView.me.metro2Journey,'same service makes role separation indispensable');
  const tab=store(),plan={state:'metro-riding',metro:true,scope:aView.visualReturnScope,
   from:unit.from,to:unit.to,service:unit.id,destination:dest,longEgress:false};
  assert.equal(tab.reload().remember(plan,params(aView)),true);
  assert.equal(tab.reload().restore({ready:false}),null);
  assert.equal(tab.map.size,1);
  assert.deepEqual(tab.reload().restore(params(await get(a))),plan);
  assert.equal(tab.reload().restore(params(await get(b))),null);
  assert.equal(tab.map.size,0);assert.equal(tab.reload().restore(params(aView)),null);
  assert.equal(tab.reload().remember(plan,params(aView)),true);
  assert.equal(tab.reload().restore({...params(aView),me:{...aView.me,generation:2}}),null);
  assert.equal(tab.reload().remember(plan,params(aView)),true);
  assert.equal(tab.reload().restore({...params(aView),me:{...aView.me,metro2Journey:{...aView.me.metro2Journey,id:'wrong'}}}),null);
  assert.equal(tab.reload().remember(plan,params(aView)),true);
  Object.assign(clock,{worldMs:unit.until,revision:3});
  const paid=env.db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
  assert.equal((await req(a,'',{type:'metro2',op:'arrive',service:unit.id,request:crypto.randomUUID()})).status,200);
  const landed=await get(a);
  assert.equal(landed.me.metro2History.id,unit.id);
  assert.equal(landed.me.metro2Journey,undefined);
  assert.equal(tab.reload().restore(params(landed)),null,'history cannot create a new station position or plan');
  assert.equal(tab.map.has(metroFollowthroughKey),false);
  assert.equal((await req(a,'',{type:'metro2',op:'arrive',service:unit.id,request:crypto.randomUUID()})).status,409);
  assert.deepEqual(env.db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),paid);
  assert.equal((await get(b)).me.metro2Journey.id,unit.id);
 }finally{env.db.close()}
});

function client(q){
 return new Function('q',`
 const world63OwnerPlay=true,metroFollowthrough=q.memo,document={hidden:false},metro2Busy=false;
 const legacyRailClose={},metro2Board={},metro2Stops=[q.auth.from,q.auth.to];
 const metro2SampleAtMotion=()=>null,inDetention=()=>false,near=()=>null;
 const cab=false,car=false,cycleRide=false,silverRide=false,coastRide=false,roadTrip=false;
 const width=840,originY=j=>j*720,canvas={dataset:{}},street={stop10:[1,1]},book={visited:[]};
 const world={at:()=>({key:10,stops:{'metro-10':[1,2]}})};
 const events=[],room={exit:[420,499]};
 let passage,autoTrip=null,metro,locationId='street',floor=1,bridgeRide,trail,throttle,x,y;
 const setWaypoint=()=>{},saveBook=()=>{},destinations=()=>{},refresh=()=>{},tell=()=>{},cancelAutoTrip=()=>{throw Error('should not cancel')};
 const inMetro=()=>locationId.startsWith('metro-'),subway=()=>{locationId='metro-10'};
 const metroStreetGate=()=>({id:'metro-10',x:7894135,y:8350045});
 const society={tradeSnapshot:()=>q.view,trafficTime:()=>5,visualReturnScope:()=>q.scope,sessionRejected:()=>q.rejected,
  visualReturnPending:()=>q.pending};
 const openTransit={legacyRailChoice:()=>null,resumeMetro2:(a,g)=>{events.push(['resume-current',a.id,g]);if(q.rejectRide)return false;passage=true;return true}};
 const metroIndoorWalk=p=>{events.push(['walk-A',p.x,p.y]);return true};
 const map={${arrives}};
 ${update}
 return {tick:updateMetro2,finish:()=>map.arrive({i:0,j:0,name:q.auth.to},'地铁'),
  result:()=>({autoTrip,events,locationId})};
 `)(q);
}
test('cold controller attaches the private plan only after existing resume succeeds, then follows the original A exit',()=>{
 const a=metro2Sample(25000),auth={id:a.id,from:a.from,to:a.to,depart:a.depart,until:a.until,generation:4};
 const scope='a'.repeat(64),view={visualReturnScope:scope,me:{generation:4,metro2Journey:auth}};
 const plan={metro:true,state:'metro-riding',scope,from:a.from,to:a.to,service:a.id,destination:{name:'市政厅广场',x:7894155,y:8350045}};
 const tab=store();
 assert.equal(tab.reload().remember(plan,params(view)),true);
 const session={scope,auth,view,memo:tab.reload(),pending:false,rejectRide:true};
 const cold=client(session);cold.tick();assert.equal(cold.result().autoTrip,null);
 session.rejectRide=false;cold.tick();assert.equal(cold.result().autoTrip.service,a.id);
 session.view={visualReturnScope:scope,me:{generation:4,metro2History:{id:a.id,to:a.to}}};
 cold.finish();
 assert.equal(cold.result().locationId,'metro-10');
 assert.equal(cold.result().autoTrip.state,'metro-exit');
 assert.deepEqual(cold.result().events.at(-1),['walk-A',420,499]);
 assert.equal(tab.map.size,0);
 assert.equal(tab.reload().remember(plan,params(view)),true);
 const changed={scope,auth,view,memo:tab.reload(),pending:false};
 const retainedPage=client(changed);retainedPage.tick();
 assert.equal(retainedPage.result().autoTrip.service,a.id);
 changed.scope='b'.repeat(64);changed.view={...session.view,visualReturnScope:changed.scope};
 retainedPage.finish();
 assert.notEqual(retainedPage.result().events.at(-1)?.[0],'walk-A');
 retainedPage.tick();
 assert.equal(retainedPage.result().autoTrip,null);
 assert.equal(tab.map.size,0);
 const reloadedAgain=client({...session,memo:tab.reload()});reloadedAgain.tick();
 assert.deepEqual(reloadedAgain.result(),{autoTrip:null,events:[],locationId:'street'});
});
