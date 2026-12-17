import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {installation,instruction,overLine} from '../site/city2d-junction.js';
import {apricotBusAt,compileApricotBus} from '../site/city2d-physical-bus.js';

// Test the approach against the actual production signal and vehicle path.
// A fixed departure shift can never compensate for a loop whose period drifts
// around the entire lamp cycle. No runtime timing or admission is changed.
test('the official 杏花北苑6 timetable cannot be made to obey this junction by shifting one departure phase',()=>{
 const w=region(simulate(0));
 w.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(w,0,()=>{});
 const node=installation(w.at(9404*width,originY(11617)));
 assert.equal(node.key,'7899360-8364080');
 assert.equal(node.signal,true);
 const bus=compileApricotBus(w);
 assert.ok(bus);
 let prior,first;
 for(let t=0;t<bus.cycleMs;t+=20){
  const pose={...apricotBusAt(t,bus),at:t*50};
  const crossing=prior&&overLine(node,prior,pose);
  if(crossing?.dir===1){first=crossing;break}
  prior=pose;
 }
 assert.ok(first);
 const base=first.at/50;
 const lampPeriod=10000;
 // Verify the measured live signal's longest green run, including the wrap.
 const phases=Array.from({length:lampPeriod*2},(_,i)=>instruction(node,i*50).lights[first.axis]);
 assert.deepEqual(phases.slice(0,lampPeriod),phases.slice(lampPeriod));
 let green=0,longestGreen=0;
 for(const phase of phases){green=phase===2?green+1:0;longestGreen=Math.max(longestGreen,green)}
 assert.equal(longestGreen,4010);
 const times=Array.from({length:24},(_,i)=>base+i*bus.cycleMs);
 const residues=times.map(v=>v%lampPeriod).sort((a,b)=>a-b);
 const gaps=residues.map((v,i)=>(residues[i+1]??residues[0]+lampPeriod)-v);
 // A fixed departure shift rotates all residues by the same amount. For
 // them all to fit in one green band, the complement gap must be >= 5990 ms.
 assert.ok(Math.max(...gaps)<500);
 assert.ok(Math.max(...gaps)<lampPeriod-longestGreen-2);
 const lights=times.map(t=>instruction(node,Math.round(t*50)).lights[first.axis]);
 assert.ok(lights.includes(0)&&lights.includes(2));
 console.log(JSON.stringify({junction:node.key,loopMs:bus.cycleMs,crossingMs:base,largestGapMs:Math.max(...gaps),red:lights.filter(x=>x===0).length,amber:lights.filter(x=>x===1).length,green:lights.filter(x=>x===2).length}));
});
