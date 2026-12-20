import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleNpcStreetMobility} from '../site/city2d-npc-street-mobility.js';
import {vehiclePersonOverlap} from '../site/city2d-vehicle-impact.js';

const tiles=[-2,-1,0,1,2].map(i=>({key:'block'+i,x:0,y:720*i,dy:0,boxes:[]}));
const bus={x:420,y:330,stopped:false,atStop:null,nextStop:'市政厅',c:0,s:1,halfLength:54,halfWidth:16};
const stop={...bus,stopped:true,atStop:'市政厅',footX:380,footY:330,doorX:404,doorY:330};
function survey(vehicle,extra={}){
 const samples=[];
 for(let ms=0;ms<24000;ms+=400){
  const {people}=sampleNpcStreetMobility({tiles,ms,buses:[vehicle],...extra});
  samples.push(...people.filter(p=>p.npcMobility==='transit'));
 }
 return samples;
}
test('moving bus cannot generate riders in its hull across five blocks',()=>{
 const riders=survey(bus);
 assert.equal(riders.filter(p=>vehiclePersonOverlap(bus,p)).length,0);
 assert.equal(riders.length,0);
});
test('a closed layover or missing curb cannot open boarding',()=>{
 for(const b of [{...stop,atStop:null},{...stop,footY:undefined},{...stop,stopped:false},{...stop,doors:0}])
  assert.equal(survey(b).length,0);
});
test('vertical bus uses the door and only the block owning its curb',()=>{
 const riders=survey({...stop,y:380,footY:380,doorY:380});
 assert.deepEqual([...new Set(riders.map(p=>p.id))],['npc-ride-block0']);
 assert.ok(riders.some(p=>p.travel==='上车'));
 assert.ok(riders.some(p=>p.travel==='下车'));
 assert.ok(riders.every(p=>p.x>=380&&p.x<=404&&p.y>=380));
});
test('approaching buses leave the waiting rider at the surveyed point throughout the cycle',()=>{
 const waitingStops=[{x:380,y:330}];
 for(const y of [100,190,300]){
  const riders=survey({...bus,y},{waitingStops});
  assert.equal(riders.length,60);
  assert.ok(riders.every(p=>p.travel==='候车'&&p.x===380&&p.y===330));
 }
});
