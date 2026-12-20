import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {models} from '../site/city2d-vehicles.js';
import {
 sampleNpcStreetMobility,npcStreetCarLook,npcCarFootprint,civilianStreetShapes,npcCarOverlaps
} from '../site/city2d-npc-street-mobility.js';
import {nearbyCarjackTarget,isProtectedStreetVehicle} from '../site/city2d-street-actions.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('street cars vary model, color and livery from a stable seed without flicker',()=>{
 const tiles=Array.from({length:18},(_,i)=>({key:'t-'+i,x:(i%6)*840,y:Math.floor(i/6)*720,dy:0,boxes:[],trees:[]}));
 const first=sampleNpcStreetMobility({tiles,crowd:[],ms:1200});
 const again=sampleNpcStreetMobility({tiles,crowd:[],ms:1200});
 const later=sampleNpcStreetMobility({tiles,crowd:[],ms:1216});
 assert.ok(first.cars.length>=8, 'expected several street cars across tiles');
 const shapes=new Set(first.cars.map(car=>car.shape));
 const colors=new Set(first.cars.map(car=>car.color));
 assert.ok(shapes.size>=3, 'street cars should not all share one body: '+[...shapes]);
 assert.ok(colors.size>=3, 'street cars should not all share one paint: '+[...colors]);
 assert.ok([...shapes].some(shape=>['compact','sedan','suv','wagon','van','truck'].includes(shape)||String(shape).startsWith('v-')));
 for(const car of first.cars){
  const twin=again.cars.find(other=>other.id===car.id);
  const next=later.cars.find(other=>other.id===car.id);
  assert.ok(twin);
  assert.equal(twin.shape,car.shape);
  assert.equal(twin.color,car.color);
  assert.equal(twin.livery,car.livery);
  if(next){
   assert.equal(next.shape,car.shape);
   assert.equal(next.color,car.color);
   assert.equal(next.livery,car.livery);
  }
  const spec=models[car.shape]||models.sedan;
  assert.equal(car.halfLength,spec[0]);
  assert.equal(car.halfWidth,spec[1]);
  assert.deepEqual(npcCarFootprint(car.shape),{halfLength:spec[0],halfWidth:spec[1]});
 }
 const lookA=npcStreetCarLook('look:npc-car-t-1:t-1',105);
 const lookB=npcStreetCarLook('look:npc-car-t-1:t-1',105);
 assert.deepEqual(lookA,lookB);
 assert.ok(civilianStreetShapes(126).includes('compact'));
 assert.ok(civilianStreetShapes(126).includes('suv'));
 assert.ok(civilianStreetShapes(126).includes('van'));
});

test('varied street-car footprints keep overlap checks accurate',()=>{
 const sedan={x:0,y:0,heading:0,shape:'sedan',...npcCarFootprint('sedan')};
 const compact={x:90,y:0,heading:0,shape:'compact',...npcCarFootprint('compact')};
 const van={x:90,y:0,heading:0,shape:'van',...npcCarFootprint('van')};
 assert.equal(npcCarOverlaps(sedan,compact),false);
 assert.equal(npcCarOverlaps(sedan,van),true);
 const tile={key:'overlap-1',x:0,y:0,dy:0,boxes:[],trees:[]};
 const sample=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms:0});
 assert.equal(sample.cars.length,1);
 const car=sample.cars[0];
 const neighbor={x:car.x+car.halfLength+50,y:car.y,heading:0,halfLength:43,halfWidth:18};
 assert.equal(npcCarOverlaps(car,neighbor),false);
});

test('players can carjack parked and driving NPC street cars without taking buses, depot cars, or their own vehicle',()=>{
 const tile={key:'jack-1',x:0,y:0,dy:0,boxes:[],trees:[]};
 let parked=null,driving=null;
 for(let ms=0;ms<=28000;ms+=400){
  const sample=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms});
  const car=sample.cars[0];
  if(!car)continue;
  if(car.selfParked&&!parked)parked=car;
  if(!car.selfParked&&sample.stats.carDrive)driving=car;
 }
 assert.ok(parked,'expected a parked NPC street car');
 assert.ok(driving,'expected a driving NPC street car');
 assert.equal(nearbyCarjackTarget([{...parked,npcOwned:true,selfParked:true}],parked.x+10,parked.y)?.id,parked.id);
 assert.equal(nearbyCarjackTarget([{...driving,npcOwned:true,selfParked:false,dx:40,dy:0}],driving.x+8,driving.y)?.id,driving.id);
 assert.equal(nearbyCarjackTarget([{x:10,y:10,bus:true,selfParked:false}],12,10),null);
 assert.equal(nearbyCarjackTarget([{x:10,y:10,depotKey:'depot-1',selfParked:true}],12,10),null);
 assert.equal(nearbyCarjackTarget([{x:10,y:10,selfParked:true,ownVehicle:true}],12,10),null);
 assert.equal(nearbyCarjackTarget([{x:10,y:10,special:true,shape:'v-patrol'}],12,10),null);
 assert.equal(isProtectedStreetVehicle({bus:true}),true);
 assert.equal(isProtectedStreetVehicle({npcOwned:true,selfParked:true}),false);

 const stolen=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms:0,stolen:[parked.id]});
 assert.equal(stolen.cars.length,0);
 assert.ok(stolen.people.some(person=>person.travel==='站在人行道'));
 const stillThere=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms:0});
 assert.equal(stillThere.cars.length,1);
});

test('regular street cars are not labeled 私家车 in street UI or NPC travel text',()=>{
 const js=read('site/city2d.js');
 const mobility=read('site/city2d-npc-street-mobility.js');
 assert.doesNotMatch(js,/fillText\('私家车'/);
 assert.doesNotMatch(mobility,/私家车/);
 assert.match(mobility,/走向车辆/);
 assert.match(mobility,/离开车辆/);
 assert.match(js,/board\.textContent=jack\?'抢车':'上车'/);
 assert.match(js,/stolenNpcCars/);
 assert.match(read('site/city2d-transit.js'),/btn\(modes,'私家车',carsPage\)/);
});
