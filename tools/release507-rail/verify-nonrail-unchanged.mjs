// Pass before and after exact extracted public site directories. This compares
// actual catalogs, not the number of source files touched by cache rotation.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const [oldRoot,newRoot]=process.argv.slice(2);
const load=(root,name)=>import(pathToFileURL(root+'/'+name));
const [oldH,newH,oldT,newT]=await Promise.all([load(oldRoot,'city2d-hubs.js'),load(newRoot,'city2d-hubs.js'),load(oldRoot,'city2d-transit.js'),load(newRoot,'city2d-transit.js')]);
const rail=x=>['高铁','普通铁路'].includes(x.mode);
const oldRail=oldH.connections.filter(rail),newRail=newH.connections.filter(rail);
assert.deepEqual(oldH.connections.filter(x=>!rail(x)),newH.connections.filter(x=>!rail(x)));
assert.deepEqual(oldT.lines.filter(x=>!rail(x)),newT.lines.filter(x=>!rail(x)));
assert.deepEqual([...oldT.stops.entries()],[...newT.stops.entries()]);
assert.deepEqual(oldH.terminals,newH.terminals);
assert.equal(oldRail.length,newRail.length);
for(const [i,prev] of oldRail.entries()){
 const next=newRail[i];
 assert.ok(next.seconds>prev.seconds);
 const {seconds:o,...old}=prev,{seconds:n,...modern}=next;
 assert.deepEqual(old,modern);
}
for(const [i,prev] of oldH.railAxes.entries()){
 const next=newH.railAxes[i];assert.equal(next.name,prev.name);assert.equal(next.length,prev.length);
 for(const ratio of [0,.1,.3,.5,.8,1])assert.deepEqual(next.at(next.length*ratio),prev.at(prev.length*ratio));
}
console.log(JSON.stringify({nonRailConnections:oldH.connections.filter(x=>!rail(x)).length,nonRailLines:oldT.lines.filter(x=>!rail(x)).length,stops:oldT.stops.size,railLines:oldRail.length,railAxes:oldH.railAxes.length,checked:true}));
