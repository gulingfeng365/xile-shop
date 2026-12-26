// Server-side campus map and learner movement; source geometry and deterministic step owner.
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {campusIndoorRoute} from "./world63-academic-service-campus-places.mjs";
import {pilotSceneAdvance,pilotScenePath,stepMs} from './world63-occupation-pilot-scene.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {schooling} from './qualifications.mjs';
import {identity,locate} from '../../site/city2d-routine.js';
import {blocker} from '../../site/city2d-geometry.js';
import {schools,tracks} from '../../site/city2d-schools.js';
import {districtSites,develop,settleSites,developmentEntrance} from '../../site/city2d-development.js';
import {expand} from '../../site/city2d-roam.js';
import {simulate,region} from '../../site/city2d-region.js';


function ensure(x,msg='campus route invariant'){if(!x)throw Error(msg)}
const assert={ok:ensure,equal:(a,b)=>ensure(a===b),deepEqual:(a,b)=>ensure(JSON.stringify(a)===JSON.stringify(b))};
export const students=[
 ['kindergarten',null,5,'local-8349-10845-0','local-8351-10846-23'],
 ['primary',38,8,'local-8344-10865-0','local-8343-10864-22'],
 ['secondary',39,13,'local-8356-10865-0','local-8355-10864-19'],
 ['secondary',44,16,'local-8344-10877-0','local-8343-10876-19'],
 ['vocational',44,17,'local-8344-10877-0','local-8343-10876-19'],
 ['research',51,25,'local-8356-10889-0','local-8355-10888-21']
];
const city=2,sector=5,slotStart=Date.UTC(2026,11,25,1,0),morning=slotStart-7200000;
const passed=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
const check=(ok,reason)=>assert.ok(ok,reason);
export function campusMap(){
 const map=expand(region(simulate(0)),0,()=>{});
 return map;
}
export function preparePreschoolMap(map){
 const p=districtSites.find(q=>q.city===city&&q.phase==='vacant');
 const cityModel={now:morning,firms:[{city,sector:9,open:true,stock:1,cash:0,name:'合成演练营造社'}]};
 const [fee]=develop(cityModel,{id:p.id,kind:3},developmentEntrance(p.id),check);
 assert.equal(fee,-320);assert.equal(cityModel.firms[0].cash,320);assert.equal(cityModel.firms[0].stock,0);
 assert.ok(settleSites(cityModel,morning+1800000));
 map.syncSites(cityModel.development);return p;
}
export function courseFor([kind,index]){
 const campus=schools[index]??districtSites.find(q=>q.city===city&&q.phase==='vacant');
 return {kind,city,plotId:campus.id,schoolIndex:index,preschoolApproved:kind==='kindergarten',
  major:kind==='research'?7:kind==='vocational'?tracks[campus.track].subjects[0]:undefined};
}
export function route(map,workplaces,course,site,id,role,others,body){
 const home=passed(readLocalResidentEvidence({city,localId:id}));
 assert.equal(home.mapIdentity.student,role==='student');
 const rest=locate(map,identity(id),home.routineProof.sampleWorldMs,[],{},false);
 assert.equal(rest.room,home.home.room);
 const gate=workplaces.workplaceSpace(map,site.plotId,1);
 const landing={room:gate.room,position:gate.landing};
 const positions=others.map(v=>({room:v.room,position:v.position}));
 const indoors=campusIndoorRoute(map,workplaces,course,landing,role,positions);
 assert.ok(indoors?.length);
 const from=[rest.x,rest.y];
 const legs=[pilotScenePath(map,home.home.room,city,from,[420,490]),
  pilotScenePath(map,'street',city,home.home.door,site.entrance)];
 assert.ok(legs.every(Boolean));
 let frames=[];let worldMs=morning+(role==='staff'?2100000:3600000),motionMs=worldMs-morning;
 let v={localId:id,city,room:home.home.room,position:from,seq:0,walked:0,waitMs:0,visitedRooms:[home.home.room],crossedDoors:0};
 function travel(segments){
  assert.ok(segments.every(Boolean));
  assert.equal(v.room,segments[0].room);assert.deepEqual(v.position,segments[0].pts[0]);
  v={...v,segments,phase:'work-interior',segment:0,cursor:0};
  for(let n=0;n<150&&v.phase!=='arrived';n++){
   v=pilotSceneAdvance(map,v,positions,{worldMs,motionMs}); frames.push({worldMs,motionMs,room:v.room,position:v.position.slice(),seq:v.seq,phase:v.phase,walked:v.walked,crossedDoors:v.crossedDoors});
   worldMs+=stepMs;motionMs+=stepMs;
  }
  assert.equal(v.phase,'arrived');
 }
 if(role==='student'&&site.major!=null){
  const desk=gate.stations.find(s=>s.key==='student');
  travel([...legs,workplaces.workplaceRoute(map,{plotId:site.plotId,floor:1,from:landing,target:desk.id,others:positions})]);
  assert.deepEqual(v.position,desk.position);
  schooling({now:worldMs},body,{op:'attend',person:'self'},{room:v.room,x:v.position[0],y:v.position[1]},check);
  // Continue from the actual seat, not a second artificial landing.
  const stairs=workplaces.workplaceRoute(map,{plotId:site.plotId,floor:1,from:v,target:'stairs',others:positions});
  travel([stairs,indoors[1]]);
 }else travel([...legs,...indoors]);
 assert.ok(worldMs<slotStart);assert.equal(v.crossedDoors,site.floor+1);
 assert.deepEqual(v.position,site[role].position);assert.equal(v.room,site.room);
 assert.ok(!blocker(v.room,...v.position,map,true));
 return {v,arrivedAt:worldMs,home,frames};
}


export {city,sector,slotStart,morning};

