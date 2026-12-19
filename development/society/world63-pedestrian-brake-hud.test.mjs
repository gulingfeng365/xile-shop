import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {roadVehicleContact,roadVehicleFootprint,createRoadContactEpisodes} from '../../site/city2d-traffic.js';

const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function slice(a,b){const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i);return source.slice(i,j)}
const stop=slice('function stopOnVehicleContact(body){','function manualLakeFooting');
const suffix=slice('    if(performance.now()<contactUntil)','  }else if(nextMarchPoint)');
const old="    if(performance.now()<contactUntil)$('speedometer').textContent+=' · 车辆接触';";
assert.ok(suffix.includes("trafficContact?.kind==='pedestrian'"),'pedestrian-specific suffix');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const make=(code)=>new Function('api',`
 const {roadVehicleContact,createRoadContactEpisodes}=api;
 return (from,to,actors)=>{
  let t=2000,throttle=240,yawRate=.2,brakeUntil=0,contactUntil=0,staticContactUntil=0,trafficContact=null,contactSequence=0;
  const roadContactEpisodes=createRoadContactEpisodes(),performance={now:()=>t},events=[],messages=[];
  const tell=v=>messages.push(v),canvas={dispatchEvent:e=>events.push(e.type)};
  class CustomEvent{constructor(type){this.type=type}}
  const odometer={textContent:''},$=_=>odometer;
  ${stop}
  const hit=roadVehicleContact(actors,from,to);
  if(hit)stopOnVehicleContact(hit);
  function sample(){odometer.textContent='D　'+(throttle===0?'0':'36')+' km/h';${code}return odometer.textContent}
  const immediate=sample();t+=1050;
  return {immediate,after:sample(),hit:hit?.id??null,events,messages,throttle,brakeUntil,yawRate};
 };
 `)({roadVehicleContact,createRoadContactEpisodes});
const current=make(suffix),original=make(old+suffix.slice(suffix.indexOf('\n')));
const p={x:7893648.023384221,y:8349286.329189078,angle:Math.PI-Math.atan(.03),style:'sedan'};
const hull=q=>({...roadVehicleFootprint(q),level:'surface'});
const from=hull(p),to=hull({...p,x:7893644.025183007,y:8349286.449135114});
const foot=(x,y)=>({x,y,kind:'pedestrian',id:'fixture-walker',level:'surface',c:1,s:0,halfLength:7,halfWidth:7});
const same=foot(7893595,8349269);
const lane=(x,y)=>!blocker('street',x,y,world,true)&&['road','zebra'].includes(pedestrianRoadPlace(world.at(x,y),x,y));

test('same-layer swept footpoint shows short existing HUD stop; braking, original event and expiry unchanged',()=>{
 assert.equal(world.at(same.x,same.y).key,241552481);
 assert.ok(lane(same.x,same.y));
 const was=original(from,to,[same]),is=current(from,to,[same]);
 assert.equal(is.hit,same.id);
 assert.equal(is.throttle,0);
 assert.equal(was.immediate,'D　0 km/h · 车辆接触');
 assert.deepEqual(is,{...was,immediate:'D　0 km/h · 遇人刹停'});
 assert.deepEqual(is.events,['xile:local-vehicle-contact']);
 assert.equal(is.after,'D　0 km/h');
 assert.ok(Array.from('遇人刹停').length===Array.from('车辆接触').length);
});

test('closest clear same-layer foot and other layer stay silent; vehicle contact retains original name',t=>{
 let near=null;
 for(let dx=0;dx<=16&&!near;dx++)for(let dy=0;dy<=16&&!near;dy++){
  if(!dx&&!dy)continue;
  for(const [x,y] of [[same.x-dx,same.y-dy],[same.x-dx,same.y+dy]]){
   const q=foot(x,y);
   if(lane(x,y)&&!roadVehicleContact([q],from,to)) {near=q;break}
  }
 }
 assert.ok(near,'a real same-level walkable nearby footpoint');
 for(const synthetic of [near,{...same,level:'underpass'}]){
  const is=current(from,to,[synthetic]);
  assert.deepEqual(is,original(from,to,[synthetic]));
  assert.equal(is.hit,null);assert.equal(is.events.length,0);
  assert.equal(is.immediate,'D　36 km/h');
 }
 const car={...same,kind:'car',id:'fixture-car'};
 assert.equal(current(from,to,[car]).immediate,'D　0 km/h · 车辆接触');
 t.diagnostic(JSON.stringify({hit:[same.x,same.y],clear:[near.x,near.y]}));
});
