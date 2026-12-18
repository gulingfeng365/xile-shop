import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker,streetBench,reachableStreetBench,streetBenchPosture}=await import('../site/city2d-geometry.js');
const {pedestrianVehicleBlocked}=await import('../site/city2d-traffic.js');
const world=expand(region(simulate(0)),0,()=>{});
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const extract=(start,end)=>{
 const i=source.indexOf(start),j=source.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,start);return source.slice(i,j);
};
const actions=extract('const benchPosture=streetBenchPosture();','let roadBodies=[]');
const quickActions=extract("const stickEl=$('stick'),quick=$('quick');",'let leverChoice=');
const make=Function('world','streetBench','reachableStreetBench','streetBenchPosture','pedestrianVehicleBlocked','blocker','options',`
 let x=7844015,y=8347164,scope='a'.repeat(64),path=[],autoTrip=false,waypoint=null,busWait=null;
 let nearbyPerson=null,modal=false,roadBodies=[];
 const mapEntryPainted=true,world63OwnerPlay=true;
 const drawingLandscape=false,car=false,cycleRide=null,cab=null,passage=null,bridgeRide=null,trainRide=null,
  silverRide=null,coastRide=null,sports={active:()=>false},inDetention=()=>false,indoor=()=>false;
 const society={sessionRejected:()=>!scope,live:()=>!!scope,visualReturnScope:()=>scope,street:()=>null};
 const armory={held:()=>false};
 const messages=[],tell=s=>messages.push(s);
 const walkable=(u,v)=>!blocker('street',u,v,world,true),jumpHeight=()=>0;
 const near=()=>options.door?'sample-existing-door':null,marketHere=()=>false,nearbyAssembly=()=>false;
 const paused=()=>modal;let activeAction=0;
 const nodes={action:{disabled:!options.door,dataset:{}},incident:{hidden:true,dataset:{}},quick:{title:'互动（E）',textContent:''}};
 const $=k=>nodes[k]??(nodes[k]={dataset:{},textContent:''}),stickPointer=null;
 const release=()=>{},streetInspectionAction=()=>{};
 function interact(){activeAction++;}
 ${actions}
 ${quickActions}
 pad();
 const current=()=>({position:[x,y],seated:benchPosture.active(scope,x,y,true),text:quick.textContent,
  disabled:quick.disabled,messages:messages.slice(),activeAction,route:path.length});
 return {current,pad,press:()=>{if(!quick.disabled)quick.onclick()},
  move:(u,v)=>{x=u;y=v;},path:v=>{path=v},scope:s=>{scope=s},paused:v=>{modal=v},
  person:p=>{nearbyPerson=p},obstacle:body=>{roadBodies=[body]}};
`);
const setup=(opts={})=>make(world,streetBench,reachableStreetBench,streetBenchPosture,pedestrianVehicleBlocked,blocker,opts);

test('real Silver Ginkgo street bench has a direct existing-quick-button sit and rise without moving the character',()=>{
 const x=7844015,y=8347164;
 assert.equal(streetBench(world.at(x,y)).id,'street-bench:1');
 const p=setup();
 assert.equal(p.current().text,'坐下');
 assert.equal(p.current().disabled,false);
 p.press();p.pad();
 assert.equal(p.current().seated,'street-bench:1');
 assert.equal(p.current().text,'起身');
 assert.deepEqual(p.current().position,[x,y]);
 p.press();p.pad();
 assert.equal(p.current().seated,null);
 assert.equal(p.current().text,'坐下');
 assert.deepEqual(p.current().position,[x,y]);
 assert.equal(p.current().activeAction,0);
});
test('same control never sits after movement, lost authority, route start or a competing interaction',()=>{
 for(const change of [
  p=>p.move(7844015,8347190),p=>p.scope(null),p=>p.scope('b'.repeat(64)),
  p=>p.path([[7844015,8347190]]),p=>p.paused(true),p=>p.person({name:'邻居'}),
  p=>p.obstacle({x:7844015,y:8347160,c:1,s:0,halfLength:12,halfWidth:12,kind:'car',level:'surface'})
 ]){
  const p=setup();change(p);p.press();assert.equal(p.current().seated,null);assert.deepEqual(p.current().messages,[]);
 }
 const door=setup({door:true});assert.equal(door.current().text,'互动');door.press();
 assert.equal(door.current().activeAction,1);assert.equal(door.current().seated,null);
});
