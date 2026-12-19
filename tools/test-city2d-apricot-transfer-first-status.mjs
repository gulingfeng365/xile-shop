// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot-transfer-first-status.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulate,region} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {apricotShortBus,apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {bindCertifiedBusSchedule} from '../site/city2d-bus-schedule.js';
import {walkingConnectionDistance,verifyBusContinuation} from '../site/city2d-traffic-clock.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const section=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return source.slice(i,j)};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const specs=apricotShortSpecs.filter(s=>/ [57] 路$/.test(s.name));
const [east,south]=specs.map(s=>compilePhysicalBus(world,s));assert.ok(east&&south);
const bound=bindCertifiedBusSchedule(south);
assert.ok(bound&&bound.dwell>0);
const positions=new Map([...east.stations,...south.stations].map(s=>[s.name,{x:s.footX,y:s.footY}]));
const oldCurb={x:east.stations[0].footX,y:east.stations[0].footY},newCurb=positions.get(south.stations[0].name);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
assert.ok(Number.isFinite(walk(oldCurb,newCurb)));
const apricotLocal=apricotShortBus({specs,timer:()=>0});
for(let i=0;i<35&&apricotLocal.services(world).length<4;i++)apricotLocal.pump(world,{...newCurb,maxSteps:320});
const services=apricotLocal.services(world);assert.equal(services.length,4);
const previous=services.find(l=>l.from==='杏花北苑东站'&&l.to==='杏花北苑');
const leg=services.find(l=>l.from==='杏花北苑'&&l.to==='杏花北苑南站');
assert.ok(previous&&leg&&previous.line.route!==leg.line.route);
const phase=(bound.offset%bound.period)+bound.period+bound.extra+bound.dwell+1500;
const scheduled=apricotLocal.nextArrival(world,phase,leg.line.route,leg.from);
assert.ok(Number.isFinite(scheduled)&&scheduled>phase);
const bus=apricotLocal.at(world,scheduled+1,leg.line.route);
assert.equal(bus.atStop,leg.from);assert.equal(bus.nextStop,leg.to);assert.equal(bus.stopped,true);
const proof=verifyBusContinuation({scope:'branch-fixture',index:1,legs:[previous,leg],
 actualAlight:{...oldCurb,name:previous.to},destination:{...positions.get(leg.to),name:leg.to}},
 oldCurb,{currentScope:'branch-fixture',floorPoint:n=>positions.get(n),walk,serves:l=>services.includes(l)});
assert.equal(proof.kind,'transfer');assert.deepEqual([proof.point.x,proof.point.y],[newCurb.x,newCurb.y]);
const no={nextArrival:()=>null};
const busCaption={textContent:''},busHud={hidden:false},busBoard={},busCancel={},federalBoardPrompt={},busLastWalk={};
let announcements=[];
const providers={apricotLocal,qingheBus:no,regionalBus:no,campusFederalValidation:no,xuelinValidation:no,civicValidation:no,
 world,silverRightBus:{key:'not-this-route'},civicFeeder:{key:'other'},apricotBus:{key:'apricot-north-bus:06'},world63OwnerPlay:true,
 society:{trafficTime:()=>phase,boardingIssue:()=>''},canEnterSilver:()=>false,federalHere:()=>null,
 silverTraffic:(key,t=phase)=>apricotLocal.at(world,t,key),busCaption,busHud,busBoard,busCancel,federalBoardPrompt,busLastWalk,
 transportStops:positions,transitPlatformPoint:p=>p,pocketModalOpen:()=>false,walkingSheetOpen:()=>false,
 journeyHud:{hidden:true},journeyStatus:{},document:{hidden:false},canvas:{dataset:{}},tell:t=>announcements.push(t)};
const app=Function(...Object.keys(providers),`
 let autoTrip=null,busWait=null,silverRide=null,x=0,y=0,hits=0,stoppedBus=false;
 const arrivedAtTransitPlatform=p=>p&&Math.hypot(x-p.x,y-p.y)<.15;
 const enterSilverBus=()=>{hits++;throw Error('must not board')};
 const transitGuide={cancel(){}},cancelAutoTrip=()=>{autoTrip=null};
 const matchingBusLine=l=>l.line;const dollar=()=>null;
 const $=dollar;
 `+section('function updateSilverBus(','function matchingBusLine(')
 +section('const silverService={','let autoTrip=null;')
 +section('function updateAutoTrip(){','const tripApproval=')
 +`return {run(leg,point,index){busWait=null;[x,y]=point;autoTrip={state:'approach',leg,index};updateAutoTrip();
 return {state:autoTrip.state,waiting:busWait?.route,board:!busBoard.hidden,caption:busCaption.textContent,hits}}};
 `)(...Object.values(providers));
assert.equal(app.run(leg,[newCurb.x+1,newCurb.y],1).state,'approach');assert.deepEqual(announcements,[]);
const out=app.run(leg,[newCurb.x,newCurb.y],1);
assert.equal(out.state,'wait');assert.equal(out.waiting,leg.line.route);assert.equal(out.board,false);assert.equal(out.hits,0);
assert.match(out.caption,/杏花北苑 等候开往 杏花北苑南站 的杏花北苑 7 路实车 · 预计等候/);
assert.equal(announcements.at(-1),'换乘 · '+out.caption);
app.run(leg,[newCurb.x,newCurb.y],0);assert.equal(announcements.at(-1),'已到 杏花北苑，正在候车。');
console.log(JSON.stringify({first:previous.line.name,next:leg.line.name,nextWindow:scheduled,direction:leg.to,announcement:out.caption}));
