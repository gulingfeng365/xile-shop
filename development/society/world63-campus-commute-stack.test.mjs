import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {create,view} from './model.mjs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,locate,routineScene} from '../../site/city2d-routine.js';
import {stations} from '../../site/city2d-corridors.js';
import {schools} from '../../site/city2d-schools.js';

const midnight=16*3_600_000,stamp=s=>midnight+s*1000;
const schedules=[
 [61,27720,120],[78,30120,120],[88,61150,3200],
 [135,30900,90],[138,32700,90],[154,69690,120],[159,71850,120],[170,27600,90],[173,30120,90]
];
const pose=q=>q&&[q.id,q.room,q.x,q.y,q.activity,q.destination,q.entrance,q.door,q.step];
const digest=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');

test('the first school visit does not change previously certified human-flow snapshots on the same world clock',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const state=create(midnight),world=expand(region(simulate(0)),0,()=>{});
 state.npcs[181].students={self:{school:54,mastery:40,diplomas:[]}};
 // Match the two existing direct-home and visit choices used in the
 // verified R107 profiles, not a synthetic substitute for those residents.
 for(const i of [0,28])state.npcs[i].plan={visit:'home'};
 for(const i of [154,159])state.npcs[i].plan={visit:'visit'};
 const crew=view(state,'guest',[0,1,2,3]).firms,rows=[];
 for(const [i,at,margin] of schedules){
  const p=identity('civic-'+i);
  for(let t=at-margin;t<=at+90;t+=4)rows.push([t,i,pose(locate(world,p,stamp(t),crew))]);
 }
 for(const [i,t] of [[0,30475],[5,30500],[28,28495],[31,28510],[51,28525]])
  rows.push([t,i,pose(locate(world,identity('civic-'+i),stamp(t),crew))]);
 const stop=stations.find(q=>q.name==='松溪花园'&&q.city===2),tile=world.at(stop.i*width,originY(stop.j));
 for(const t of [25200,25800,28800,32400,57600,61200,64800,66690,68400])
  rows.push([t,routineScene(world,[tile],'street',crew,stamp(t)).map(pose)]);
 assert.ok(rows.length>1000);
 // Exact R107 surveyed-commute source, replayed standalone (without the
 // campus patch), produces this digest on the same R108 market and map data.
 assert.equal(digest(rows),'b98d2e02862301fad94a89aac3dd34e8efddf6ea0ed1ea49feb9b717fff800c0');
 const campus=schools[54],schoolTile=world.at(campus.i*width,originY(campus.j));
 const sameTick=stamp(16*3600);
 const schoolPeople=routineScene(world,[schoolTile],campus.id+':1',crew,sameTick);
 assert.equal(schoolPeople.filter(r=>r.id==='civic-181').length,1);
 assert.ok(!routineScene(world,[tile],'street',crew,sameTick).some(r=>r.id==='civic-181'));
 console.log(JSON.stringify({scheduleSamples:rows.length,unaffectedDigest:digest(rows)}));
});
