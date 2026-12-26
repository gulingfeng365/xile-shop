import test from 'node:test';
import assert from 'node:assert/strict';
import {national,localLane} from '../site/city2d-grid.js';
import {roadSignalGround} from '../site/city2d-streets.js';
import {streetReplay} from '../site/city2d-road-view.js';

test('tram crossing reserves the outer arterial lane and keeps the express bar',()=>{
 const bar=(tram,spine)=>roadSignalGround({x:0,y:0,avenue:{tram},network:{spine}},{}).bars[0];
 assert.equal(bar(true,true),bar(true,false)+localLane);
 assert.equal(bar(false,true),109);
 assert.equal(bar(true,false),109)
});
test('Haitang Lupu traffic clears the adjacent arterial through five minutes',{skip:!national},()=>{
 let last;
 for(const frame of streetReplay(6,12))last=frame;
 const s=last.stats;
 assert.deepEqual([s.i,s.j],[8029,1521]);
 assert.ok(s.exit>=190&&s.maxWait<=20,JSON.stringify(s));
 assert.equal(s.red+s.busRed+s.lost+s.stall+s.insideSpawn,0)
});
test('a truck reaching the tram bar clears the previous short block',{skip:!national},()=>{
 const sim=streetReplay(42,2);
 let scene;
 try{
  for(let frame=0;frame<=25*60;frame++)scene=sim.next().value
 }finally{sim.return()}
 const s=scene.stats;
 assert.deepEqual([s.i,s.j],[12080,17766]);
 assert.ok(s.entry>=30&&s.exit>=30&&s.maxWait<=20,JSON.stringify(s));
 assert.equal(s.red+s.busRed+s.stall+s.insideSpawn+s.lost,0)
});
