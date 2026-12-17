import assert from 'node:assert/strict';
import test from 'node:test';
import {compileFerryPilot,ferryPilotAt,ferryPilotAccess} from '../site/city2d-ferry-pilot.js';
import {land} from '../site/city2d-nation-data.js';
import {stops,lines} from '../site/city2d-transit.js';
import {nearestMappedShore} from '../site/city2d-ferry-pilot.js';
import {project,inland} from '../site/city2d-nation.js';
import {streetTop} from '../site/city2d-grid.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const box=(x,y,w,h)=>[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]];
const fixture=()=>({
 spec:{id:'ferry-unit-fixture',portIds:['A','B'],course:[[350,300],[1000,300],[1650,300]],hullRadius:90,pace:.24},
 stations:new Map([
  ['A',{name:'A',terminal:[245,300],access:[[245,300],[349,300]]}],
  ['B',{name:'B',terminal:[1755,300],access:[[1755,300],[1651,300]]}]
 ]),
 land:[box(0,0,250,600),box(1750,0,250,600)],
 coversSea:()=>true,isLand:(x,y)=>y>=0&&y<=600&&(x<=250||x>=1750),
 walkable:(x,y)=>Math.abs(y-300)<2&&(x<=349||x>=1651)
});
test('two known piers, continuous hull clearance, stops and shared deterministic pose in a synthetic coast',()=>{
 const input=fixture(),compiled=compileFerryPilot(input);
 assert.equal(compiled.ok,true);
 const atA=ferryPilotAt(0,compiled),moving=ferryPilotAt(11000,compiled);
 const arrival=10000+compiled.duration[0],atB=ferryPilotAt(arrival+1,compiled);
 assert.deepEqual(atA.pier,[349,300]);assert.equal(atA.atPort,'A');
 assert.equal(moving.atPort,null);assert.equal(moving.pier,null);
 assert.equal(atB.atPort,'B');assert.deepEqual(atB.pier,[1651,300]);
 assert.ok(Math.abs(ferryPilotAt(arrival-.001,compiled).x-atB.x)<.1);
 assert.deepEqual(ferryPilotAt(11000,compiled),moving);
 const allowed={voyage:atA,point:[347,300],requestedPort:'A',expectedId:compiled.id,freshFrame:true,worldRunning:true,walkable:input.walkable};
 assert.equal(ferryPilotAccess(allowed),true);
 for(const edit of [{freshFrame:false},{worldRunning:false},{expectedId:'other'},{requestedPort:'B'},{point:[250,300]},{voyage:moving}])
  assert.equal(ferryPilotAccess({...allowed,...edit}),false)
});
test('thin island crossed between control points, near-shore hull, missing water or blocked pier are rejected',()=>{
 const r=fixture();
 assert.equal(compileFerryPilot({...r,land:[...r.land,box(650,298,1,4)]}).code,'course-crosses-coast-or-hull');
 assert.equal(compileFerryPilot({...r,land:[...r.land,box(650,350,80,3)]}).code,'course-crosses-coast-or-hull');
 assert.equal(compileFerryPilot({...r,walkable:(x,y)=>r.walkable(x,y)&&!(x>=290&&x<=292)}).code,'pier-walk-obstructed');
 assert.equal(compileFerryPilot({...r,coversSea:()=>null}).code,'unverified-water');
 assert.equal(compileFerryPilot({...r,stations:new Map()}).code,'missing-walkable-pier');
});
test('current official ferry graph remains planning only: all eight ports lie deep inland',()=>{
 const labels=[...new Set(lines.filter(l=>l.mode==='渡轮').flatMap(l=>l.path))];
 assert.equal(labels.length,8);
 for(const name of labels){
  const s=stops.get(name);assert.ok(s,name);
  const km=project(s.i*840+300,streetTop(s.j)+209);
  assert.equal(inland(...km),true,name);
  assert.ok(nearestMappedShore(km,land)>124,name)
 }
});
