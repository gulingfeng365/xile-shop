// node --experimental-vm-modules --test tools/r134-metro2-silver-entry.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),mods=new Map();
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(read(n),{identifier:n}));return mods.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {region,simulate,width:w,originY}=await load('city2d-region.js');
const {expand}=await load('city2d-roam.js');
const {blocker}=await load('city2d-geometry.js');
const {walkingConnectionDistance,verifyBusConnector}=await load('city2d-traffic-clock.js');
const {silverRightBus,compilePhysicalBus,silverRightRunAt}=await load('city2d-physical-bus.js');
const {placeBlock}=await load('city2d-grid.js');
const {streetBusStandingPoint}=await load('city2d-traffic.js');
const {metro2Stops,metro2AutoJourney,installSilverMetro2Entrance,metro2SampleAtMotion}=await load('city2d-corridors.js');
const src=read('city2d.js');
assert.match(src,/const r134MetroSilverTransferPilot=false/);
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const entry=part(src,'const r134MetroSilverTransferPilot=','function sampleAutomaticTrip');
const busContinuation=part(src,'function updateAutoTrip(){','const tripApproval=');
test('isolated product Metro-exit entry walks to the real bus stop without boarding; off keeps original final walking',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const clear=(x,y)=>!blocker('street',x,y,world,true);
 const entry0=installSilverMetro2Entrance(world,{name:metro2Stops[0]},clear);assert.ok(entry0);
 const [ci,cj]=placeBlock(0,60,4),hallTile=world.at(ci*w,originY(cj)),hall=hallTile.stops['metro-'+hallTile.key];
 const gateA={x:entry0[0],y:entry0[1]},gateB={x:hall[0],y:hall[1]};
 assert.deepEqual(gateB,{x:7894120,y:8350068});
 const geometry=compilePhysicalBus(world,silverRightBus);assert.ok(geometry);
 const bus=streetBusStandingPoint(silverRightRunAt(1000,geometry));
 const endCurb=streetBusStandingPoint(silverRightRunAt(9000+geometry.legs[0].travel+.01,geometry));
 const busGoal={name:'大学路站牌',x:endCurb.x,y:endCurb.y};
 const leg={from:'银杏路',to:'大学路',line:{route:silverRightBus.key,name:'银杏 1 路',label:'银杏路公交',mode:'公交'}};
 const receipt=metro2SampleAtMotion(10000);
 assert.equal(receipt.from,'喜乐市政厅');
 const env={metro2Stops,metro2AutoJourney,silverRightBus,verifyBusConnector,geometry,bus,endCurb,busGoal,leg,gateA,gateB,
  walkingStationDistance:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable:clear}),receipt};
 function setup(on){
  const program=entry.replace('r134MetroSilverTransferPilot=false','r134MetroSilverTransferPilot='+Boolean(on));
  return new Function('env',`
   const {metro2Stops,metro2AutoJourney,silverRightBus,verifyBusConnector,geometry,bus,endCurb,busGoal,leg,gateA,gateB,walkingStationDistance,receipt}=env;
   const document={hidden:false},paused=()=>false;
   const metroStreetGate=n=>n===metro2Stops[0]?gateA:n===metro2Stops[1]?gateB:null;
   const getSilverRightRoute=()=>geometry,transportStops=new Map([[leg.from,{name:leg.from}],[leg.to,{name:leg.to}]]);
   let served=true,inside=true,blockedWalk=false,history={id:receipt.id,to:receipt.to},x=0,y=0,cancels=0;
   const logs=[],walks=[],waits=[],canvas={dataset:{}};
   const walkingSheetOpen=()=>false,arrivedAtTransitPlatform=(station,mode)=>!inside&&station?.name===leg.from&&mode==='公交'&&Math.hypot(x-bus.x,y-bus.y)<.15;
   const transitGuide={cancel(){}};
   const silverService={services:()=>served?[leg]:[],serves:a=>served&&a===leg,
    wait(l){waits.push(l);return served&&l===leg}};
   const transitPlatformPoint=(station,mode)=>mode==='公交'?(station?.name===leg.from?bus:station?.name===leg.to?endCurb:null):null;
   const society={visualReturnScope:()=> 'same',tradeSnapshot:()=>({me:{metro2History:history}})},metro={name:receipt.to};
   const canPlanAtFeet=()=>!inside,inMetro=()=>inside,near=()=> 'exit',path=[];
   const journeyHud={hidden:true},journeyStatus={textContent:''};
   const interact=()=>{inside=false;x=gateA.x;y=gateA.y};
   const tell=t=>logs.push(t), startAutoWalk=(p,withCurb)=>{walks.push([p,withCurb]);return !blockedWalk};
   let autoTrip;
   const cancelAutoTrip=()=>{cancels++;autoTrip=null};
   `+program+busContinuation+`
   return {walks,logs,waits,tick(point){if(point){x=point.x;y=point.y}updateAutoTrip();return autoTrip},set:(p)=>{if(p.history)history=p.history;if(p.blockedWalk)blockedWalk=true;if(p.offline)served=false},
    plan:(destination=busGoal,modes=new Set(['公交','地铁']))=>metroSilverTransferPlan(gateB,destination,modes),
    run(destination=busGoal,transfer=leg,scope='same'){
     autoTrip={state:'metro-exit',metro:true,from:receipt.from,to:receipt.to,service:receipt.id,scope,
      destination,silverBusTransfer:transfer};updateAutomaticMetro(autoTrip);return {autoTrip,cancels}
    }
   };
  `)(env);
 }
 const dev=setup(true);
 const proposal=dev.plan();
 assert.equal(proposal?.silverBusTransfer,leg);
 assert.equal(dev.plan(busGoal,new Set(['地铁'])),null);
 assert.equal(dev.plan({...busGoal,name:'其他地点'}),null);
 assert.equal(dev.plan({...busGoal,x:busGoal.x+1}),null,'same label but a different point cannot enable the transfer');
 assert.equal(dev.plan({...busGoal,name:'大学路（附近）'}),null);
 const handoff=dev.run();
 assert.equal(handoff.autoTrip.state,'approach');assert.equal(handoff.autoTrip.leg,leg);assert.equal(handoff.autoTrip.scope,'same');
 assert.ok(!handoff.autoTrip.metro);
 assert.deepEqual(dev.walks,[[{...bus,name:'银杏路',exactFootPoint:true},true]]);
 assert.equal(dev.tick().state,'approach');assert.deepEqual(dev.waits,[],'no waiting callback triggers at the metro exit');
 assert.equal(dev.tick(bus).state,'wait');assert.deepEqual(dev.waits,[leg],'original live bus wait callback is entered only at the verified curb');
 const bad=setup(true);bad.set({history:{id:'not same',to:receipt.to}});
 assert.equal(bad.run().autoTrip.state,'metro-exit');assert.equal(bad.walks.length,0);
 const mismatched=setup(true);
 assert.equal(mismatched.run({...busGoal,y:busGoal.y+1}).autoTrip,null);assert.equal(mismatched.walks.length,0);
 const stale=setup(true);stale.set({offline:true});
 assert.equal(stale.run().autoTrip,null);assert.equal(stale.walks.length,0);
 const failed=setup(true);failed.set({blockedWalk:true});
 assert.equal(failed.run().autoTrip,null);assert.equal(failed.walks.length,1);
 const off=setup(false);
 const ordinaryDestination={name:'原终点',x:gateA.x,y:gateA.y};
 assert.equal(off.plan(),null);
 assert.equal(off.run(ordinaryDestination).autoTrip.state,'last');
 assert.deepEqual(off.walks,[[ordinaryDestination,undefined]]);
 assert.match(src,/if\(curb&&Math\.hypot\(x-curb\.x,y-curb\.y\)<\.15&&arrivedAtTransitPlatform\(station,'公交'\)&&silverService\.wait\(autoTrip\.leg\)\)/);
 assert.match(src,/if\(canBoard&&autoTrip\?\.state==='wait'&&autoTrip\.leg===leg\.planned\)/);
});
