import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const chunk=source.slice(source.indexOf('async function prepareRegisteredPickup('),source.indexOf('function registeredDepartureAwaitingCurrent(){'));
function harness({readable=true,missing=false,wrong=false,throwPost=false,onlineReady=true,legacy=false,refused=false,oldSession=false}={}){
 const scope='actual-scope',key='registered-car',title={plate:'isolated',purchased:1,model:3,city:0},
 person={cid:'same-cid',generation:2,caravan:title},depot={key,model:3};
 const permit={id:'actual-prepare-once'},claim={scope,cid:person.cid,generation:person.generation,key,pickupId:permit.id,revision:1,pose:{x:8,y:20,angle:0}};
 let car=false,x=10,y=20,seq=14,registeredPickupPending=false,registeredPickupPermit=null,registeredPickupFallback=false,registeredPickupAwaiting=null;
 let posts=0,reads=0,mounts=0,presence=0,ready=readable,absent=missing,wrongScope=wrong,available=onlineReady;
 let fresh=()=>ready?{visualReturnScope:wrongScope?'other':scope,me:{...person,caravan:{...title,vehicleParking:absent?{status:'parked'}:{pickup:permit,status:'parked'}}}}:null;
 const rebuilt={session:{scope,flush:async()=>true,scene:()=> 'street',saved:()=>({scene:'street',point:[x,y],seq}),async holdStreetFoot(){const start=seq,point=[x,y];let held=true;return {seq:start,point,current:()=>held&&seq===start&&x===point[0]&&y===point[1],release:()=>{held=false}}}}},online={refresh:async()=>{presence++;return available}},
 registeredTitle=()=>({key}),reviewedMapIdentityReady=()=>true,canPlanAtFeet=()=>!car,document={hidden:false},clearInput=()=>{},stop=()=>{},output=[],tell=v=>output.push(v);
 const society={visualReturnScope:()=>scope,tradeSnapshot:()=>({me:person}),canDrive:()=>true,sessionRejected:()=>false,
  async compete(c){assert.equal(c.op,'preparePickup');posts++;
   if(legacy)return {error:'当前没有权威步行到门记录，仍可沿用原普通驾驶，正式位置暂不支持持久化'};
   if(refused)return {error:'该车位被其他登记车辆占用'};
   if(posts===1){if(throwPost)throw Error('lost POST');
    return {error:'操作结果未确认，请先刷新记录核对，勿重复提交。'}}
   return {me:{caravan:{vehicleParking:{pickup:permit}}}}
  },async refreshResidents(){reads++;return fresh()}};
 const registeredDepartureClaim=(s,k,z,id)=>s?.visualReturnScope===scope&&s.me.cid===person.cid&&id===permit.id?claim:null;
 const setCar=()=>{mounts++;car=true};
 if(oldSession)delete rebuilt.session.holdStreetFoot;
 const fn=eval(chunk+';prepareRegisteredPickup');
 return {call:()=>fn(depot,0,false,false),count:()=>({posts,reads,mounts}),point:()=>[x,y],presence:()=>presence,held:()=>!!registeredPickupAwaiting,
  ready:()=>{ready=true;wrongScope=false;available=true},present:()=>absent=false,changeFootSeq:()=>seq++,permit:()=>registeredPickupPermit,output};
}
for(const throwPost of [false,true])test('ambiguous prepare '+(throwPost?'throw':'error')+' keeps foot, explicit next click reads same permit, never replays prepare',async()=>{
 const h=harness({throwPost});await h.call();assert.deepEqual(h.point(),[10,20]);assert.equal(h.held(),true);
 assert.deepEqual(h.count(),{posts:1,reads:0,mounts:0});await h.call();
 assert.deepEqual(h.count(),{posts:1,reads:1,mounts:1});assert.equal(h.held(),false);assert.equal(h.permit().id,'actual-prepare-once');
});
test('temporarily unavailable or wrong-scoped original permit cannot mount or cause another POST',async()=>{
 for(const opts of [{readable:false},{wrong:true}]){
  const h=harness(opts);await h.call();await h.call();
  assert.equal(h.held(),true);assert.deepEqual(h.count(),{posts:1,reads:1,mounts:0});assert.equal(h.presence(),1,'no new presence until unknown permit is verified');assert.deepEqual(h.point(),[10,20]);
  h.ready();await h.call();assert.deepEqual(h.count(),{posts:1,reads:2,mounts:1});
 }
});
test('same scoped original read confirms no permit; only another explicit new confirmation can then prepare again',async()=>{
 const h=harness({missing:true});await h.call();await h.call();assert.equal(h.held(),false);
 assert.deepEqual(h.count(),{posts:1,reads:1,mounts:0});h.present();await h.call();assert.deepEqual(h.count(),{posts:2,reads:2,mounts:1});
});
test('preparation before any POST cannot continue with an unknown online position',async()=>{
 const h=harness({onlineReady:false});await h.call();assert.deepEqual(h.count(),{posts:0,reads:0,mounts:0});
 assert.deepEqual(h.point(),[10,20]);
});
test('only the original explicit ordinary legacy-fallback permission can retain that older behavior',async()=>{
 const a=harness({legacy:true});await a.call();assert.deepEqual(a.count(),{posts:1,reads:0,mounts:1});
 const b=harness({refused:true});await b.call();assert.deepEqual(b.count(),{posts:1,reads:0,mounts:0});assert.deepEqual(b.point(),[10,20]);
});

test('a different committed ground sequence cannot reuse an ambiguous permit or automatically issue another prepare',async()=>{
 const h=harness();await h.call();h.changeFootSeq();await h.call();
 assert.equal(h.held(),true);assert.deepEqual(h.count(),{posts:1,reads:0,mounts:0});assert.equal(h.presence(),1);
 assert.deepEqual(h.point(),[10,20]);
});

test('mixed cache: prior session has no exact street hold, new pickup must not submit or mount',async()=>{
 const h=harness({oldSession:true});await h.call();
 assert.deepEqual(h.count(),{posts:0,reads:0,mounts:0});assert.equal(h.presence(),0);assert.deepEqual(h.point(),[10,20]);
});
test('new map host and game pin the paired session reservation cache',()=>{
 const game=readFileSync(new URL('../site/city2d-rebuild-game.js',import.meta.url),'utf8');
 assert.match(source,/city2d-rebuild-game\.js\?v=[^']*pickup-foot-hold-v1/);
 assert.match(game,/city2d-rebuild-session\.js\?v=[^']*pickup-foot-hold-v1/);
});
