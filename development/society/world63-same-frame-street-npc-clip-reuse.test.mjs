import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {routineScene} from '../../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {flows,roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap,createRoadClearance,streetCrowdAffectsCar} from '../../site/city2d-traffic.js';
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const tiles=[w.at(7894104,8347136),w.at(7894489,8347136)];
const hull=c=>({...roadVehicleFootprint(c),level:'surface'});
import {createAmbientMotion} from '../../site/city2d-ambient-motion.js';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const motion=295741,key='h11593/9427/-1',p=routineScene(w,tiles,'street',[],437500,{}).find(p=>p.id==='local-9397-11593-1');
const tile=w.at(p.x,p.y),place=pedestrianRoadPlace(tile,p.x,p.y);
const foot={x:p.x,y:p.y,c:1,s:0,halfLength:7,halfWidth:7,id:p.id,kind:'pedestrian',level:'surface',roadPlace:place};
const car=ms=>flows(tile,ms).find(v=>v.route===key&&!v.bus);
const prior=car(motion-25),next=car(motion);
assert.ok(prior&&next);
const fixture=(level='surface',counter={visits:0})=>{
 const keep=createRoadClearance(),move=createAmbientMotion();
 const footprint=v=>{counter.visits++;return {...hull(v),level}};
 return (v,t,feet)=>move(keep([v],[],t,footprint,null,w,feet),t,{world:w,footprint,solid:[],streetFeet:feet})[0];
};


const revised={...w,busGroundRevision:undefined};
function sim(world,frames){
 const resolve=createRoadClearance(),move=createAmbientMotion();
 const buses=[],solids=[];let visits=0;
 const footprint=v=>{visits++;return {...roadVehicleFootprint(v),level:'surface'}};
 const output=[];
 for(const frame of frames){
  const cars=resolve(frame.cars,solids,frame.ms,footprint,null,world,frame.feet);
  const full=move(cars,frame.ms,{world,footprint,solid:solids,streetFeet:frame.feet,busPriority:buses});
  output.push(full);
 }
 return {output,visits};
}
test('only exact stationary inputs reduce calls; new positions, vanished feet and vehicle release match full recalculation',t=>{
 const close=[foot],moved=[{...foot,y:foot.y-45}],frames=[];
 for(let i=0;i<130;i++){
  const ms=motion-25+25*i;
  const cells=[w.at(foot.x-350,foot.y-350),w.at(foot.x,foot.y-350),w.at(foot.x+350,foot.y-350),w.at(foot.x-350,foot.y),w.at(foot.x,foot.y),w.at(foot.x+350,foot.y),w.at(foot.x-350,foot.y+350),w.at(foot.x,foot.y+350),w.at(foot.x+350,foot.y+350)];
  const unique=[...new Map(cells.map(cell=>[cell.key,cell])).values()];
  const cars=unique.flatMap(tile=>flows(tile,ms)).filter(v=>!v.bus&&Math.abs(v.x-foot.x)<650&&Math.abs(v.y-foot.y)<650);
  frames.push({ms,cars,feet:close});
 }
 const still=sim(w,frames),fresh=sim(revised,frames);
 assert.deepEqual(still.output,fresh.output,'cached probes may not move cars differently');
 assert.ok(still.visits<fresh.visits,'expected real workload savings');
 assert.equal(fresh.visits,3049);
 const varied=frames.map((f,i)=>({...f,feet:i>=74&&i<79?moved:i>=96?[]:close}));
 const a=sim(w,varied),b=sim(revised,varied);assert.deepEqual(a.output,b.output);
 const byKey=(vs)=>vs.find(v=>v.route===key);
 const stopped=byKey(a.output[95]),resumed=a.output.slice(96,113).map(byKey).find(v=>v&&stopped&&v.x<stopped.x&&v.brake===false);
 assert.ok(stopped&&resumed,'removal allows motion again');
 assert.ok(a.visits<=b.visits);
 t.diagnostic(JSON.stringify({stationary:{noMemo:fresh.visits,memo:still.visits},changed:{noMemo:b.visits,memo:a.visits},releasedFrom:stopped.x,movedTo:resumed.x}));
});