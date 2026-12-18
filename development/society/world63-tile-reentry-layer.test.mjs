// Diagnostic: actual R134 draw initialization/admission statements with
// two authored tiles and NPC identities. Vehicle poses here are fixtures.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {outsideCrowd} from '../../site/city2d-crowd.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const s=globalThis.reentryMain??readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
test('same real tile and pedestrian ID on re-entry rebuilds collision bodies without the previous grade',()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const at=i=>world.at(i*840,originY(11583));
 const A=at(9405),B=at(9406);
 assert.equal(A.key,241281712);assert.equal(B.key,241281713);assert.equal(A.network.tunnel,true);
 const neighbors=[A,B].map(q=>outsideCrowd(q,30000,9));assert.ok(neighbors.every(q=>q.length));
 const [a,b]=neighbors.map(p=>p[0]);
 assert.notEqual(a.id,b.id);
 assert.equal(outsideCrowd(A,30100,9).find(p=>p.id===a.id).id,a.id);
 const reset=s.split('\n').find(l=>l.trim()==='roadBodies=[];visibleRoadScenes=[];roadWalkers=[];');
 const ground=s.split('\n').find(l=>l.includes("roadWalkers.push({x:u,y:v")&&l.includes('id:p.id'));
 const bodyFn=s.slice(s.indexOf('function localRoadBody(v){'),s.indexOf('function driverBody(',s.indexOf('function localRoadBody(v){')));
 const inTunnel=s.slice(s.indexOf('function inTunnel('),s.indexOf('function clearRoad(',s.indexOf('function inTunnel(')));
 const realAdd=s.slice(s.indexOf('  const addRoadBody=(v,ambient=false)=>{'),s.indexOf('  const room=roomKey(),observed=',s.indexOf('  const addRoadBody=(v,ambient=false)=>{')));
 assert.ok(reset&&ground&&realAdd&&inTunnel&&bodyFn);
 const execute=compileFunction([
  'let roadBodies=[],roadWalkers=[],visibleRoadScenes=[];',
  'const world63OwnerPlay=true,indoor=()=>false,rail={mid:360},express={half:224},arterialHalf=144;',
  inTunnel,bodyFn,'return ({x,y,p,body})=>{',reset,realAdd,
  'if(body)addRoadBody(body,true); const [u,v]=[p.x,p.y];',ground,
  'return {roadBodies,roadWalkers,visibleRoadScenes};',
  '}'
 ].join('\n'),['world','roadVehicleFootprint'])(world,roadVehicleFootprint);
 const lower={x:A.x+420,y:A.y+280,angle:Math.PI/2,style:'sedan',route:'fixture-lower-lane'};
 const first=execute({x:lower.x,y:lower.y,p:a,body:lower});
 assert.deepEqual(first.roadBodies.map(v=>[v.route,v.level]),[[lower.route,'underpass']]);
 const hidden=execute({x:b.x,y:b.y,p:b});
 assert.deepEqual(hidden.roadBodies,[]);assert.deepEqual(hidden.roadWalkers.map(v=>[v.id,v.level]),[[b.id,'surface']]);
 const upper={...lower,angle:0,route:'fixture-surface'};
 const last=execute({x:upper.x,y:upper.y,p:a,body:upper});
 assert.deepEqual(last.roadBodies.map(v=>[v.route,v.level]),[[upper.route,'surface']]);
 assert.deepEqual(last.roadWalkers.map(v=>[v.id,v.level]),[[a.id,'surface']]);
 console.log('map tile owners / stable NPC IDs',A.key,a.id,B.key,b.id);
});
