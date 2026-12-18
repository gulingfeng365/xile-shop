import assert from 'node:assert/strict';
import test from 'node:test';
import {coreX,coreY,national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {compilePhysicalBus,silverRightBus} from '../site/city2d-physical-bus.js';
import {planVerifiedPublicTrip,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';

test('choosing the operating Silver bus can save a real but modest amount of walking',{skip:!national},()=>{
 const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
 const route=compilePhysicalBus(world,silverRightBus);assert.ok(route);
 const [from,end]=route.stations.map(s=>({name:s.name,x:s.footX,y:s.footY}));
 const [x,y,name]=streetStops.shop,destination={x,y,name};
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable:(x,y)=>!blocker('street',x,y,world,true)});
 const direct=walk(from,destination),egress=walk(end,destination);
 const servicePenalty=90+Math.hypot(from.x-end.x,from.y-end.y)*.08;
 assert.ok(egress<direct&&egress+servicePenalty>direct);
 const line={mode:'公交',route:route.key,name:route.name};
 const leg={line,from:from.name,to:end.name},reverse={line,from:end.name,to:from.name};
 const options={from,destination,services:[leg,reverse],floorPoint:n=>[from,end].find(s=>s.name===n),
  modes:new Set(['公交']),verifiedWalking:walk,verifiedLongWalking:()=>null,verifiedLongAccess:true,maxBoardings:3};
 const plan=planVerifiedPublicTrip(options);
 assert.equal(plan.kind,'bus');
 assert.deepEqual(plan.legs,[leg]);
 assert.equal(planVerifiedPublicTrip({...options,modes:new Set(['步行'])}).kind,'walk');
 assert.equal(planVerifiedPublicTrip({...options,modes:new Set(['公交','地铁'])}).kind,'walk');
 assert.equal(planVerifiedPublicTrip({...options,services:[]}).kind,'walk');
 const preventEgress=(a,b)=>a===end&&b===destination?null:walk(a,b);
 assert.equal(planVerifiedPublicTrip({...options,verifiedWalking:preventEgress}).kind,'walk');
 const close={...from,x:from.x+10};
 assert.equal(planVerifiedPublicTrip({...options,destination:close}).kind,'walk','no savings gives no ride');
});

test('the preference counts the first approach, transfer and last walk and refuses ties',()=>{
 const origin={x:0,y:0},destination={x:200,y:90};
 const stops={A:{x:0,y:60},B:{x:100,y:60},C:{x:100,y:30},D:{x:200,y:0}};
 const leg=(from,to,route)=>({from,to,line:{mode:'公交',route}});
 const routes=[leg('A','B','one'),leg('C','D','two')];
 function plan(egress,services=routes){
  const walk=(a,b)=>a===origin&&b===destination?250:
   a===origin&&b===stops.A?60:a===stops.B&&b===stops.C?30:a===stops.D&&b===destination?egress:null;
  return planVerifiedPublicTrip({from:origin,destination,services,floorPoint:n=>stops[n],verifiedWalking:walk,modes:new Set(['公交'])});
 }
 const saved=plan(159);
 assert.equal(saved.kind,'bus');assert.deepEqual(saved.legs,routes);
 assert.equal(plan(160).kind,'walk');assert.equal(plan(161).kind,'walk');
 assert.equal(plan(159,[leg('A','A','one'),routes[1]]).kind,'walk');
 assert.equal(plan(159,[{...routes[0],line:{mode:'公交'}},routes[1]]).kind,'walk');
});
