import test from 'node:test';
import assert from 'node:assert/strict';
import {createCrossingGuard} from '../../../site/city2d-rebuild-guide.js';
import {createAmbientMotion} from '../../../site/city2d-ambient-motion.js';
import {roadVehicleFootprint,pedestrianVehicleBlocked,stationaryRoadOverlap} from '../../../site/city2d-traffic.js';

const guard=()=>createCrossingGuard();
const tile={rebuild:{crossings:[[-72,-24,144,48],[-24,228,48,144]]}};
const footprint=car=>({...roadVehicleFootprint(car),level:'surface',kind:'car'});
const vehicle=(y,id='v1/3/1')=>({route:id,x:-36,y,d:1,axis:1,angle:Math.PI/2,shape:'sedan'});

test('only the surveyed path grants priority at its own painted crossing, in either direction',()=>{
  const g=guard();
  for(const sign of [-1,1]){
    const path=g.follow([[-156*sign,0],[156*sign,0]]);
    assert.equal(g.priority(path,-121*sign,0,tile),null);
    assert.equal(g.priority(path,-102*sign,26,tile),null);
    assert.equal(g.priority(path,-102*sign,0,{}),null);
    assert.equal(g.priority(path,90*sign,0,tile),null);
    const stripe=g.priority(path,-102*sign,0,tile);
    assert.deepEqual(stripe,{x:0,y:0,c:1,s:0,halfLength:72,halfWidth:24,level:'surface'});
    const turn=g.follow([[0,300-156*sign],[0,300+156*sign]]);
    assert.equal(g.priority(path,-102*sign,0,tile),null);
    assert.deepEqual(g.priority(turn,0,300-102*sign,tile),{...stripe,y:300,c:0,s:1});
    turn.shift();
    assert.equal(g.priority(turn,0,300-102*sign,tile),null);
  }
});

test('a temporary car obstruction preserves the leg, cannot leak to another route or wait forever',()=>{
  const g=guard(),notes=[];
  const path=g.follow([[-156,0],[156,0]]),tell=text=>notes.push(text);
  assert.equal(g.wait(path,-70,0,0,tell),true);
  assert.equal(g.wait(path,-70,0,25000,tell),true);
  assert.equal(notes.length,1);
  assert.equal(g.wait(path,-70,0,30000,tell),false);
  assert.equal(g.wait(path,-62,0,31000,tell),true);
  assert.equal(g.wait([...path],-62,0,31001,tell),false);
  assert.deepEqual(path,[[156,0]]);
});

test('a car clears the crossing, new car waits without overlapping, then drives on after walking',()=>{
  const g=guard(),path=g.follow([[-156,0],[156,0]]);
  const stripe=g.priority(path,-100,0,tile);
  const move=createAmbientMotion(),options={footprint};
  const through=vehicle(0),next=vehicle(-240,'v1/4/1');
  const initial=move([through,next],0,options);
  assert.equal(initial.length,2);
  assert(pedestrianVehicleBlocked(initial.map(footprint),-110,0,110,0));
  options.busPriority=[[stripe]];
  let cars;
  for(let t=100;t<=3000;t+=100){
    cars=move([vehicle(620),vehicle(280,next.route)],t,options);
    assert.equal(cars.length,2);
    assert(!stationaryRoadOverlap(footprint(cars.find(v=>v.route===next.route)),stripe));
  }
  assert(!pedestrianVehicleBlocked(cars.map(footprint),-110,0,110,0));
  assert(cars.some(v=>v.route===next.route&&v.y<0));
  options.busPriority=[];
  for(let t=3100;t<=6000;t+=100)cars=move([vehicle(620),vehicle(280,next.route)],t,options);
  assert(cars.some(v=>v.route===next.route&&v.y>100));
});
