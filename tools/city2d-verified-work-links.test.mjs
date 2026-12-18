import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {identity,locate,routinePhase,day}=await import('../site/city2d-routine.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const world=expand(region(simulate(0)),0,()=>{});
const time=seconds=>day-28_800_000+seconds*1000;
const residents=[61,170,173,221].map(i=>identity('civic-'+i));
const groups=[[14,1],[250,2],[254,2],[17,1]];
const company=[];
for(const p of residents){
 company[p.firm]??={open:true,crew:[]};company[p.firm].crew[p.slot]={index:p.index};
}
const air=(map,p)=>blocker('street',p.x,p.y,map,true)?'blocked':
 pedestrianRoadPlace(map.at(p.x,p.y),p.x,p.y);
for(const [i,p] of residents.entries())test('verified frontage '+p.id+' keeps arrival and uses no unsigned vehicle road',()=>{
 let prev=false,oldRun=0,oldRoad=0,checked=0;
 for(let t=0;t<86400;t+=5){
  // The unrostered shape is today's unchanged ordinary fallback, not a new route.
  const at=time(t),h=locate(world,p,at,[]),v=locate(world,p,at,company);
  const stage=routinePhase(p,at).index;
  if(stage!==0){assert.deepEqual(v,h);continue}
  assert.equal(v.activity,h.activity);assert.equal(v.entrance,h.entrance);assert.deepEqual(v.door,h.door);
  assert.notEqual(air(world,v),'road');assert.notEqual(air(world,v),'blocked');
  const crossing=air(world,h)==='road';oldRun+=Number(crossing&&!prev);oldRoad+=Number(crossing);
  prev=crossing;checked++;
 }
 assert.deepEqual([oldRoad,oldRun],groups[i]);
 assert.equal(checked,630);
});
test('a modified door, blocked threshold and closed or mismatched roster keep the original path',()=>{
 const p=residents[1],home=[7012087.5,7838988],homeId='road-907134681';
 const tile=world.at(...home),[x,y]=home,hull=[x-tile.x-4,y-tile.y-4,8,8,'bollard'];
 for(const changed of [{...tile,stops:{...tile.stops,[homeId]:[x+1,y]}},{...tile,boxes:[...tile.boxes,hull]}]){
  const map={...world,at(x,y){const t=world.at(x,y);return t.key===tile.key?changed:t}};
  for(const t of [15100,16250,17750])assert.deepEqual(locate(map,p,time(t),company),locate(map,p,time(t),[]));
 }
 for(const t of [15100,16250,17750]){
  const noRoster=[...company],notMe=[...company];
  noRoster[p.firm]={open:true,crew:[]};
  notMe[p.firm]={open:true,crew:[{index:173}]};
  assert.deepEqual(locate(world,p,time(t),noRoster),locate(world,p,time(t),notMe));
  const shut=[...company],closed=[...company];
  shut[p.firm]={open:false,crew:company[p.firm].crew};
  closed[p.firm]={open:false,crew:[]};
  assert.deepEqual(locate(world,p,time(t),shut),locate(world,p,time(t),closed));
 }
});
