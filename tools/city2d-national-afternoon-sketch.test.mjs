import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {capitals}=await import('../site/city2d-cities.js');
const {passers,visitor,visitorAt}=await import('../site/city2d-footfall.js');
const {delayAt,second}=await import('../site/city2d-routine.js');
const {blocker,streetBench}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const fresh=()=>expand(region(simulate(0)),0,()=>{});
const map=fresh();
const at=(city,world=map)=>{
 const {i,j,id,name}=address(city,0),tile=world.at(i*width,originY(j));
 return {tile,door:tile.stops[id],stop:tile.stops['stop'+tile.key],name,bench:streetBench(tile)}
};
const frames=(tile,t,notes={})=>{
 const list=[];passers(tile,t*second,notes,delayAt,list);return list
};
const afternoonFirst=430,afternoonEnd=670;
const existingArtist=(tile,t)=>frames(tile,t).find(p=>p.sketchOuting);
test('actual municipal frontage to a physical bench to the same-side stop, without a second loop',()=>{
 let positions=0,stationary=0,tightest=Infinity;
 for(const [city] of capitals.entries()){
  const {tile,door,bench,stop,name}=at(city);
  const track=[],activity=[],ticks=[];
  let id;
  for(let t=afternoonFirst;t<afternoonEnd;t+=.25){
   const scene=frames(tile,t),active=scene.filter(p=>p.sketchOuting);
   assert.ok(active.length<=1,name);
   const p=active[0];
   if(!p)continue;
   id??=p.id;assert.equal(p.id,id);assert.equal(visitor(p.id).job,'画师');
   assert.equal(p.sketchOuting,bench.id);
   assert.equal(p.room,'street');
   assert.equal(pedestrianRoadPlace(tile,p.x,p.y),null);
   assert.equal(blocker('street',p.x,p.y,map,true),undefined);
   if(track.length)assert.ok(Math.hypot(track.at(-1)[0]-p.x,track.at(-1)[1]-p.y)<8);
   track.push([p.x,p.y]);positions++;
   if(activity.at(-1)!==p.activity){activity.push(p.activity);ticks.push(t)}
   for(const other of scene)if(other!==p)tightest=Math.min(tightest,Math.hypot(p.x-other.x,p.y-other.y));
   if(p.activity==='在长椅旁画街景'){
    assert.equal(p.step,0);
    assert.equal(p.hobby,0,'use the existing rendered drawing prop');
    assert.ok(Math.hypot(p.x-(tile.x+bench.u),p.y-(tile.y+bench.front))<19);stationary++;
   }else assert.equal(p.hobby,undefined,'drawing ends after departing the bench');
   if(t%4===0)assert.deepEqual(visitorAt(tile,p,t*second,undefined,0),p);
  }
  assert.deepEqual(activity,['带画夹去街角','在长椅旁画街景','收好画夹走向站牌'],name);
  assert.ok(ticks[2]-ticks[1]>=22,'one sustained stop');
  assert.ok(Math.hypot(track[0][0]-door[0],track[0][1]-door[1])<8,'start at the actual hall entrance');
  assert.ok(Math.hypot(track.at(-1)[0]-stop[0],track.at(-1)[1]-stop[1])<23,'leave by the actual stop, not back to the hall');
  for(const t of [245,815,1100])assert.equal(existingArtist(tile,t),undefined,'no noon, evening or night replay');
 }
 assert.ok(tightest>=10);
 console.log('National afternoon',capitals.length,'eligible sites, positions',positions,'sketch frames',stationary,'closest',tightest);
});
test('a removed bench cancels the outing, and room/clock lookup is deterministic after reload',()=>{
 const {tile}=at(0),rebuilt=at(0,fresh()).tile;
 const unbuilt={...tile,omitted:{...tile.omitted,bench:true}};
 let found=false;
 for(let t=450;t<520;t+=.5){
  assert.equal(existingArtist(unbuilt,t),undefined);
  const a=existingArtist(tile,t),b=existingArtist(rebuilt,t);
  assert.deepEqual(a,b);
  if(!a||a.activity!=='在长椅旁画街景'||found)continue;
  found=true;
  const notes={[a.id]:{delay:6*second,until:(t+6)*second,end:(t+30)*second,label:'驻足聊天'}};
  const q=frames(tile,t+3,notes).find(v=>v.id===a.id);
  assert.equal(q.activity,'驻足聊天');
  assert.deepEqual([q.x,q.y],[a.x,a.y]);
 }
 assert.ok(found);
});
