import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,originY,width,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {express,rail,avenues} from '../../site/city2d-corridors.js';
import {arterialHalf,spines} from '../../site/city2d-network.js';
import {flows,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {stops} from '../../site/city2d-transit.js';

test('the known real grade-separated express crossing has traffic but no observed physical transit door',t=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const q=avenues.find(q=>q.city===0&&!q.tram);
 const j=spines.find(q2=>q2.city===0&&q2.i>=q.left&&q2.i<q.left+72&&q.j>=q2.top&&q.j<q2.top+60);
 const tile=w.at(j.i*width,originY(q.j));
 assert.ok(tile.avenue&&!tile.avenue.tram&&tile.network.tunnel);
 const picks=Array.from({length:320},(_,i)=>flows(tile,i*250)).flat();
 const near=picks.find(v=>Math.abs(v.x-tile.x-420)<80&&Math.abs(v.y-tile.y-rail.mid)<110);
 assert.ok(near);
 assert.ok(picks.every(v=>v.axis===0&&!v.bus&&!streetBusAccess(v)));
 const publicStops=[...stops.values()].filter(p=>p.i===j.i&&p.j===q.j);
 assert.deepEqual(publicStops,[]);
 const at=[tile.x+420,tile.y+rail.mid];
 assert.ok(Math.abs(at[0]-tile.x-420)<arterialHalf&&Math.abs(at[1]-tile.y-rail.mid)<express.half);
 assert.equal(visibleStreetBusBoarding(near,near,...at,{walkable:(x,y)=>!blocker('street',x,y,w,true)}),false);
 t.diagnostic(JSON.stringify({tile:tile.key,grid:[j.i,q.j],lane:[near.route,near.x,near.y],counts:picks.length,baseCatalogueStops:publicStops.length}));
});