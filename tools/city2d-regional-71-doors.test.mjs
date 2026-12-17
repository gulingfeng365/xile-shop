import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {region,simulate} from '../site/city2d-region.js';import {expand} from '../site/city2d-roam.js';import {streetStops,blocker} from '../site/city2d-geometry.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';import {federalAvenueBus} from '../site/city2d-federal-bus.js';import {stops} from '../site/city2d-transit.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';
import {roadVehicleFootprint,visibleStreetBusBoarding,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {readFileSync} from 'node:fs';
import {regionalFirstRelease,regionalSeparatedRelease,regionalCityBuses,registerRegionalStops} from '../site/city2d-regional-bus.js';
assert.equal(process.env.CITY_NATIONAL,'1');
test('all 71 regional release entries preserve both real boarding points through planning/active/invalidated cache states',()=>{
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const a=source.indexOf('const regionalInitial=regionalFirstRelease('),z=source.indexOf('const regionalBus=',a);
assert.ok(a>=0&&z>a);
const transportStops=new Map(stops);
const result=vm.runInNewContext(source.slice(a,z)+'\n;[regionalOpening,regionalPending]',{
 regionalFirstRelease,regionalSeparatedRelease,federalAvenueBus,northeastCivicBusSpecs,southwestCityBusSpecs,southCityBusSpecs,
 westCityBusSpecs,regionalGapCityBusSpecs,transportStops
});
const [primary,pending]=result;
assert.equal(primary.length,71);
assert.equal(pending.length,1);
assert.equal(pending[0].name,'松溪湖畔 5 路');
registerRegionalStops(transportStops,primary);
let ok=0,points=0,cross=0,off=0,probes=0,failed=[];
for(let n=0;n<primary.length;n+=8){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,w,true);
 let constructed=0;
 const reg=regionalCityBuses({specs:primary,make:op=>{constructed++;return interlinedCityBus({...op,now:()=>0})}});
 const branch=results=>{
  if(results===true)return;
  throw Error(results);
 };
 for(const spec of primary.slice(n,n+8)){
  let check='init';
  try{
   ++probes;
   const bounds=spec.bounds,p={x:(bounds.west+bounds.east)/2,y:(bounds.north+bounds.south)/2},from={x:p.x,y:p.y};
   reg.state(w,0,0);
    reg.planningServices(w,{from,to:p,accessUnits:Math.min(12000,Math.max(8500,bounds.east-bounds.west,bounds.south-bounds.north))});
   for(let k=0;k<2000&&reg.planningPending(w);k++)reg.pumpPlanning(w);
   check='off-camera proof';
   // Planning may validly shortlist another route higher: across regions the
   // exact local adapter fallback is assessed separately below.
   const announced=reg.planningServices(w,{from,to:p,accessUnits:12000}).some(q=>q.line.route===spec.key);
   const a=reg.platform(w,spec.stops[0].name,spec.key);
   if(announced){
    branch(a!==null&&a!==undefined||'announced without proof point');off++;
    branch(reg.at(w,0,spec.key)===null||'off-camera spawned');
   }
   const warmConstructed=constructed;
   check='active route';
   const q=a??p;
   let state=reg.state(w,q.x,q.y);
   for(let k=0;k<2000&&state==='validating';k++){
    reg.pump(w,{x:q.x,y:q.y,budgetMs:10,maxSteps:512});
    state=reg.state(w,q.x,q.y)
   }
   branch(state==='operating'||'state '+state);
   const legs=reg.services(w).filter(l=>l.line.route===spec.key);
   branch(legs.length===2||'wrong physical local route');
   if(announced){branch(constructed===warmConstructed||'rebuilt already-proved local adapter');cross++}
   for(const leg of legs){
    check='gate '+leg.from;
    const stop=transportStops.get(leg.from),bar=reg.platform(w,leg.from,spec.key);
    branch(!!stop&&!!bar&&walkable(bar.x,bar.y)||'missing searchable boarding side');
    const when=reg.nextArrival(w,200,spec.key,leg.from);
    const pose=reg.at(w,when+1,spec.key),body={...roadVehicleFootprint(pose),kind:'bus',route:pose.route};
    branch(pose.atStop===leg.from&&pose.nextStop===leg.to||'wrong direction');
    branch(visibleStreetBusBoarding(pose,pose,bar.x,bar.y,{walkable,bodies:[body]})||'not physically boardable');
    const sign={x:pose.footX,y:pose.footY};
    if(Math.hypot(sign.x-bar.x,sign.y-bar.y)>.01)branch(pedestrianVehicleBlocked([body],bar.x,bar.y,sign.x,sign.y)||'bad mismatch');
    ++points;
   }
   ++ok;
  }catch(e){failed.push({name:spec.name,check,reason:e.message});}
 }
 const verified=primary[Math.min(n+7,primary.length-1)].stops[0].name;
 w.busGroundRevision=()=>1;
 assert.equal(reg.platform(w,verified),null,'geometry edit invalidates the previously ready entry');
}
assert.deepEqual(failed,[]);
assert.deepEqual({ok,points,cross,off,probes},{ok:71,points:142,cross:71,off:71,probes:71});
});

