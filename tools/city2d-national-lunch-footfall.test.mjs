import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {capitals}=await import('../site/city2d-cities.js');
const {passers,visitor,visitorAt}=await import('../site/city2d-footfall.js');
const {delayAt,second}=await import('../site/city2d-routine.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const map=expand(region(simulate(0)),0,()=>{});
const samples=(tile,t,notes={})=>{
 const list=[];passers(tile,t*second,notes,delayAt,list);return list
};
const fixtures=capitals.map((_,city)=>{
 const {i,j,id}=address(city,6);
 const tile=map.at(i*width,originY(j));
 return {city,id,tile,pid:'walk-'+city+'-'+i+'-'+j+'-0',shop:tile.lots.find(q=>q.plotId===id)};
});

test('an existing stable visitor walks a single real midday errand and return where the map proves both entrances',()=>{
 const completed=[];
 let tested=0,closest=Infinity;
 for(const {city,id,tile,pid,shop} of fixtures){
  const cases=[],times=[],expected=visitor(pid);
  let prior,current;
  const point=tile.stops[id],stop=tile.stops['stop'+tile.key];
  assert.equal(samples(tile,0).some(p=>p.lunchVisit),false,'not visible at breakfast');
  for(let t=243;t<400;t+=.25){
   const all=samples(tile,t),visitors=all.filter(p=>p.lunchVisit);
   assert.ok(visitors.length<=1,'no newly invented crowd slots');
   assert.equal(new Set(all.map(p=>p.id)).size,all.length);
   const p=visitors[0];
   if(!p)continue;
   assert.equal(p.id,pid);assert.equal(p.job,expected.job);
   assert.equal(p.lunchVisit,shop.plotId);
   assert.equal(p.room,'street');
   assert.equal(p.entrance,'street');
   assert.equal(blocker('street',p.x,p.y,map,true),undefined,city+' '+p.activity);
   assert.equal(pedestrianRoadPlace(tile,p.x,p.y),null,'footfall never crosses an unmarked roadway');
   for(const q of all)if(q!==p)closest=Math.min(closest,Math.hypot(p.x-q.x,p.y-q.y));
   if(prior)assert.ok(Math.hypot(p.x-prior.x,p.y-prior.y)<=8,'physical movement between frames');
   if(current!==p.activity){current=p.activity;cases.push(p.activity);times.push(t);}
   assert.deepEqual(visitorAt(tile,p,t*second,undefined,0),p,'same actor via independent ID lookup');
   if(p.activity==='在面包房门前等午餐')assert.deepEqual([p.x,p.y],point.slice(0,2));
   if(p.activity==='在站牌旁等人')assert.ok(Math.hypot(p.x-stop[0],p.y-stop[1])<20);
   prior=p;tested++;
  }
  if(cases.length){
   assert.deepEqual(cases,['在站牌旁等人','去面包房买午餐','在面包房门前等午餐','步行回站牌','在站牌旁等人']);
   assert.ok(times[3]-times[2]>20,'wait is meaningful in game time');
   assert.equal(samples(tile,900).some(p=>p.lunchVisit),false,'no second round trip');
   completed.push(city);
  }
 }
 assert.ok([0,1,2].every(c=>completed.includes(c)));
 assert.ok(completed.length>=30,'do not silently disable the feature throughout the country');
 assert.ok(closest>=10,closest.toFixed(2)+' is too close to another visitor');
 console.log('National lunch coverage',completed.length,'cities out of',fixtures.length,', samples',tested,', closest',closest.toFixed(2));
});

test('closed bakeries have no lunch visits; the same still-existing visitor can receive ordinary social delay',()=>{
 const {tile,pid,shop}=fixtures[0];
 const baseline=Array.from({length:130},(_,k)=>[257+k*.5,samples(tile,257+k*.5)]).find(([,all])=>
  all.some(p=>p.id===pid&&p.activity==='去面包房买午餐'));
 assert.ok(baseline);
 const [t,all]=baseline,p=all.find(p=>p.id===pid);
 const notes={[pid]:{delay:6*second,until:(t+6)*second,end:(t+30)*second,label:'驻足聊天'}};
 const frozen=samples(tile,t+3,notes).find(q=>q.id===p.id);
 assert.equal(frozen.activity,'驻足聊天');assert.equal(frozen.step,0);assert.deepEqual([frozen.x,frozen.y],[p.x,p.y]);
 const original=shop.closed;shop.closed=true;
 try{
  const closed=samples(tile,t).find(q=>q.id===p.id);
  assert.equal(closed,undefined);
 }finally{shop.closed=original}
});
