import test from 'node:test';
import assert from 'node:assert/strict';
import {throughTrip} from '../site/city2d-through-service.js';
import {createPathBudget} from '../site/city2d-path-budget.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';

const origin={x:100,y:280}, door={x:5100,y:280};
function plan(pairs,walk){
 const byKey=new Map(), services=[], stops=new Map();
 for(const [i,[start,end]] of pairs.entries()){
  const names=['A'+i,'B'+i,'C'+i,'B'+i,'A'+i];
  stops.set(names[0],start);
  stops.set(names[2],end);
  const legs=names.slice(1).map((to,j)=>({from:names[j],to,key:i+'-'+j}));
  const entry={legs};
  for(const {from,to,key} of legs.slice(0,2)){
   byKey.set(key,entry);
   services.push({from,to,line:{mode:'公交',route:key}});
  }
 }
 return throughTrip({byKey},services,origin,door,name=>{
  const x=stops.get(name);
  return x==null?null:{x,y:280,i:Math.floor(x/840),j:0};
 },s=>({x:s.x,y:s.y}),walk);
}

test('shared approach leaves probes for a reachable exit after blocked exits',()=>{
 const budget=createPathBudget({maxProbes:7000,now:()=>0});
 const pairs=Array.from({length:10},(_,i)=>[500,5000-i*10]);
 pairs.push([500,5500]);
 const trip=plan(pairs,(a,b)=>walkingConnectionDistance(a,b,{
  width:8400,budget,walkable:x=>x<4750||x>5050
 }));
 assert.equal(trip?.to,'C10');
 assert.equal(trip.walkingDistance,800);
 assert.deepEqual(trip.legs.map(l=>l.line.route),['10-0','10-1']);
 assert.equal(budget.exhausted(),false);
});

test('skip exits for unreachable approaches and retry on the next request',()=>{
 let checks=0;
 const pairs=[[500,5500],[500,5600]];
 assert.equal(plan(pairs,(a,b)=>{checks++;assert.equal(a,origin);return null}),null);
 assert.equal(checks,1);
 assert.equal(plan(pairs,(a,b)=>Math.abs(a.x-b.x))?.to,'C0');
});

test('same exit is checked once, shorter verified journey wins',()=>{
 let exits=0;
 const result=plan([[300,5300],[400,5300]],(a,b)=>{
  if(b===door)exits++;
  return b.x===300?900:Math.abs(a.x-b.x);
 });
 assert.equal(result.to,'C1');
 assert.equal(result.walkingDistance,500);
 assert.equal(exits,1);
});

test('zero walks are valid and an unverified exit never grants a ride',()=>{
 assert.equal(plan([[100,5100]],()=>0)?.walkingDistance,0);
 for(const invalid of [null,NaN,Infinity,-1]){
  assert.equal(plan([[100,5100]],(a,b)=>b===door?invalid:0),null);
 }
});

test('a longer lower bound does not consume the remaining budget',()=>{
 const calls=[];
 const result=plan([[1600,3700],[1700,3600]],(a,b)=>{
  calls.push([a.x,b.x]);
  return Math.abs(b.x-a.x);
 });
 assert.equal(result?.to,'C0');
 assert.deepEqual(calls,[[100,1600],[3700,5100]]);
});

test('a detour on one side cannot cover an impossible shortcut on the other',()=>{
 // Each walk spans 400 units. Their sum can look valid even if one is short.
 for(const [approach,exit] of [[370,480],[480,370]]){
  const trip=plan([[500,5500]],(a,b)=>a===origin?approach:exit);
  assert.equal(trip,null);
 }
 assert.equal(plan([[500,5500]],()=>400)?.walkingDistance,800);
});
