import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {compilePhysicalBus,silverRightRunAt,silverRightNextArrival,silverRightBus} from '../../site/city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const planned=compilePhysicalBus(world,silverRightBus),bus=silverRightRunAt(100,planned,silverRightBus.key);
assert.equal(bus.atStop,'银杏路');assert.equal(bus.nextStop,'大学路');
const foot=streetBusStandingPoint(bus);assert.ok(foot);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const s=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const a=" label(canBoard?leg.line.label+'已停稳开门 · 开往 '+leg.to:\n  society?.boardingIssue()||'在 '+leg.from+' 等候开往 '+leg.to+' 的'+leg.line.label+'实车'+wait);",b=" const drawn=renderedBuses.get(leg.route);\n const observedHalt=world63OwnerPlay&&society?.live()===true&&Number.isFinite(t)&&\n  bus?.stopped===true&&bus.route===leg.route&&bus.atStop===leg.from&&bus.nextStop===leg.to&&!bus.alightOnly&&\n  typeof bus.vehicleId==='string'&&!!bus.vehicleId&&Number.isSafeInteger(bus.cycle)&&bus.groundRevision!=null&&\n  drawn?.stopped===true&&drawn.route===bus.route&&drawn.vehicleId===bus.vehicleId&&drawn.cycle===bus.cycle&&\n  drawn.groundRevision===bus.groundRevision&&drawn.atStop===bus.atStop&&drawn.nextStop===bus.nextStop&&\n  drawn.x===bus.x&&drawn.y===bus.y&&!drawn.alightOnly;\n label(canBoard?leg.line.label+'已停稳开门 · 开往 '+leg.to:\n  society?.boardingIssue()||(observedHalt?'本班车已停站，暂不能上车。':\n   '在 '+leg.from+' 等候开往 '+leg.to+' 的'+leg.line.label+'实车'+wait));";
assert.equal(s.split(b).length,2);
function part(text,start,end){const a=text.indexOf(start),b=text.indexOf(end,a+1);assert.ok(a>=0&&b>a);return text.slice(a,b);}
const guard=part(s,'function canEnterSilver(bus){','function enterSilverBus(){');
function render(src,drawn,roadBodies=[],issue='',t=100){
 const tail=part(src,' busBoard.hidden=!canBoard;busCancel.hidden=false;','\n}\nfunction matchingBusLine');
 const run=new Function('data',`
 const {bus,drawn:observed,foot,roadBodies,issue,time,world,planned,silverRightBus,silverRightNextArrival,visibleStreetBusBoarding,walkable}=data;
 const renderedBuses=new Map(observed?[[observed.route,observed]]:[]),leg={route:bus.route,from:bus.atStop,to:bus.nextStop,line:{label:'银杏 1 路'}};
 const x=foot.x,y=foot.y,document={hidden:false},society={live:()=>true,boardingIssue:()=>issue,trafficTime:()=>time};
 const busWait=leg,silverRide=null,autoTrip=null,car=null,cab=null,cycleRide=null,passage=null,paused=()=>false,indoor=()=>false,inDetention=()=>false;
 const transportStops=new Map(),arrivedAtTransitPlatform=()=>true;
 const world63OwnerPlay=true,apricotBus={key:'other1'},civicFeeder={key:'other2'},getSilverRightRoute=()=>planned;
 const none={nextArrival:()=>null},apricotLocal=none,qingheBus=none,regionalBus=none,campusFederalValidation=none,xuelinValidation=none;
 const busBoard={},busCancel={};let read;const label=x=>{read=x;};
 `+guard+`const canBoard=canEnterSilver(bus); `+tail+` return {read,canBoard,hidden:busBoard.hidden};`);
 return run({bus,drawn,foot,roadBodies,issue,time:t,world,planned,silverRightBus,silverRightNextArrival,visibleStreetBusBoarding,walkable});
}
const blocked={x:(foot.x+bus.doorX)/2,y:(foot.y+bus.doorY)/2,c:1,s:0,halfLength:8,halfWidth:8,level:'surface'};
test('original right-door gate refuses a real stopped Silver 1 with its curb blocked, but the label no longer says still approaching',()=>{
 const old=render(s.replace(b,a),bus,[blocked]),now=render(s,bus,[blocked]);
 assert.match(old.read,/等候开往/);
 assert.equal(now.read,'本班车已停站，暂不能上车。');
 assert.equal(old.hidden,true);assert.equal(now.hidden,true);
 assert.equal(now.canBoard,false);
});
test('clear exact door, wrong frame, and existing signed-session problem keep their original priority',()=>{
 const good=render(s,bus);
 assert.equal(good.canBoard,true);assert.equal(good.hidden,false);
 assert.match(good.read,/已停稳开门/);
 for(const f of [null,{...bus,cycle:bus.cycle+1},{...bus,nextStop:'其他站'}, {...bus,x:bus.x+12}])
  assert.match(render(s,f,[blocked]).read,/等候开往/);
 assert.equal(render(s,bus,[blocked],'世界时钟待核对').read,'世界时钟待核对');
 assert.match(render(s,bus,[blocked],'',null).read,/等候开往/);
});