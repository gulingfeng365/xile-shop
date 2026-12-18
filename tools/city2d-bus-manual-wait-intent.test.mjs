import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function cut(start,end,at=0){
 const a=code.indexOf(start,at),b=code.indexOf(end,a);
 assert.ok(a>=0&&b>a);return code.slice(a,b)
}
const inspection=cut('function openStreetInspection(', '\nfunction localRoadBody(');
const wait=cut(' wait(leg){','\n};',code.indexOf('const silverService='));
const aboard=cut('function canEnterSilver(', '\n// Android can suspend');

const run=new Function('selection', `
 const x=7900000,y=8365000,world={},world63OwnerPlay=true,document={hidden:false},scope='a'.repeat(64);
 const station='杏花北苑',east='杏花北苑东站',civic='喜乐市政厅';
 const line5={route:'city-physical-bus:0:9403:11617:9407:11617',label:'杏花北苑 5 路',mode:'公交'};
 const feeder={route:'city-physical-bus:apricot-civic-feeder',label:'杏花北苑社区接驳',mode:'公交'};
 const oldLeg={from:station,to:east,line:line5},oldTrip={leg:oldLeg,state:'wait',destination:{name:east}},picked=
  selection==='same'?{...oldLeg}:{from:station,to:civic,line:feeder};
 let autoTrip=oldTrip,busWait=null,silverRide=null,car=null,cab=null,cycleRide=null,passage=null;
 let stillHere=true,notice='';
 const paused=()=>false,indoor=()=>false,inDetention=()=>false,stop=()=>{},clearInput=()=>{},
  rememberStreetView=()=>{},setWaypoint=()=>{},closePerspective=()=>{},tell=text=>{notice=text};
 const transportStops=new Map([[station,{name:station}],[civic,{name:civic}]]);
 const transitPlatformPoint=()=>({x,y}),walkable=()=>true,roadBodies=[];
 const arrivedAtTransitPlatform=stop=>stillHere&&stop?.name===station;
 const matchingBusLine=q=>q.line,updateSilverBus=()=>{},busHud={},busLastWalk={};
 const society={roadClockPaused:()=>false,trafficTime:()=>1,live:()=>true,boardingIssue:()=>'',visualReturnScope:()=>scope,sessionRejected:()=>false};
 const busSeatScope=()=> 'same',visibleStreetBusBoarding=()=>true,renderedBuses=new Map();
 const apricotBus={key:'other'},silverRightBus={key:'other'},canvas={dataset:{autoTrip:'wait'}};
 const transitGuide={cancel(){}},colors=[],paintNames=[];
 const nodes=new Map(),$=id=>{
  if(!nodes.has(id))nodes.set(id,{removeAttribute(){},replaceChildren(...v){this.children=v}});
  return nodes.get(id)
 };
 const modal={close(){},showModal(){}},button=(name,click)=>({name,click});
 const silverTraffic=key=>({route:key,atStop:station,nextStop:key===feeder.route?civic:east});
 ${inspection}${aboard}const silverService={${wait},services:()=>[picked]};
 if(!silverService.wait(oldLeg))throw new Error('initial setup');
 openStreetInspection({bus:true,atStop:station,route:picked.line.route});
 if(selection==='reject')stillHere=false;
 $('rides').children[0].click();
 const afterWait={intent:busWait?.to,boardPlanStillSame:busWait?.planned===oldLeg,autoStillSame:autoTrip===oldTrip,
  track:canvas.dataset.autoTrip,notice};
 const boarded=selection==='reject'?false:enterSilverBus();
 return {afterWait,boarded,sameRide:silverRide?.to,sameAutoRide:autoTrip?.state,destination:autoTrip?.destination?.name};
 `);

test('after a successful manual change only the new community service owns the ride',()=>{
 const s=run('changed');
 assert.equal(s.afterWait.intent,'喜乐市政厅');
 assert.equal(s.afterWait.autoStillSame,false);
 assert.equal(s.afterWait.track,undefined);
 assert.equal(s.boarded,true);
 assert.equal(s.sameRide,'喜乐市政厅');
 assert.equal(s.destination,undefined);
});
test('explicit same-route selection retains the exact original leg and automatic destination',()=>{
 const s=run('same');
 assert.equal(s.afterWait.boardPlanStillSame,true);
 assert.equal(s.afterWait.autoStillSame,true);
 assert.equal(s.boarded,true);
 assert.equal(s.sameRide,'杏花北苑东站');
 assert.equal(s.sameAutoRide,'ride');
});
test('if the manual request is rejected at the platform the previous plan is untouched',()=>{
 const s=run('reject');
 assert.equal(s.afterWait.intent,'杏花北苑东站');
 assert.equal(s.afterWait.autoStillSame,true);
 assert.equal(s.afterWait.boardPlanStillSame,true);
 assert.match(s.afterWait.notice,/请走到本站候车点/);
});
