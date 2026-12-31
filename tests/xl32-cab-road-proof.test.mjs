import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotCabRoadWorld,proveCabCorridor} from '../site/city2d-cab-road-proof.js';
import {cabLegs} from '../site/city2d-cab-route.js';
import {onRoad} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';
test('R515 map: both surveyed paths pass entire vehicle geometry sweep and actual station walking curb',()=>{
 const w=pilotCabRoadWorld({firms:[],works:[],development:{}});
 const proof=proveCabCorridor(w);assert.equal(proof?.length,2);
 for(const q of proof){assert.ok(q.metres>50);assert.ok(q.maxSpeed<40)}
 console.log(proof);
});
test('a new local road obstacle invalidates actual corridor even between sampled poses',()=>{
 const w=pilotCabRoadWorld({firms:[],works:[],development:{}});
 const path=cabLegs[0].path,i=10,[,x,y]=path[i],[,u,v]=path[i+1];
 const point=[(x+u)/2,(y+v)/2];
 assert.equal(proveCabCorridor(w,(a,b)=>Math.hypot(a-point[0],b-point[1])>=2&&!blocker('street',a,b,w,false),(a,b)=>onRoad(w.at(a,b),a,b)),null);
});
