import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {indexStreet} from '../site/three-walk/street-grid.js';
import {lots,obstacles} from '../site/three-walk/lots.js';
import {world,home,places,mesh,colliders} from '../site/three-walk/geometry.js';
import {createInterior} from '../site/three-walk/interiors.js';
import {createDrive} from '../site/three-walk/drive.js';

const window={};
runInNewContext(readFileSync(new URL('../site/explore-waypoint.js',import.meta.url),'utf8'),{window});
const planner=window.XileWaypoints;
const all=[...obstacles,...colliders];
const free=indexStreet(world,all,mesh);
planner.configure({bounds:world,walkable:free});
const area=(world.right-world.left)*(world.north-world.south);
assert.equal(area,2*66*60);
assert.equal(world.arenaEdge,15);
assert.equal(new Set(lots.map(x=>x.id)).size,32);
assert.equal(lots.filter(x=>x.kind==='tower').length,6);
const streetPlaces=places.filter(place=>!place.south);
const southPlaces=places.filter(place=>place.south);
assert.equal(streetPlaces.length,17);
assert.equal(southPlaces.length,lots.length);
assert.equal(places.length,49);
assert.ok(free(home.x,home.z));
for(const b of [...streetPlaces,...southPlaces]){
  const goal={x:b.doorX,z:b.front+(b.south?1.35:-1.35)};
  assert.ok(free(goal.x,goal.z),'blocked landing '+b.name);
  const path=planner.pathfind(home,goal,free);
  assert.ok(path.length>=2,'missing route '+b.name);
  assert.equal(path.at(-1).x,goal.x);assert.equal(path.at(-1).z,goal.z);
  for(let i=1;i<path.length;i++){
    const a=path[i-1],dx=path[i].x-a.x,dz=path[i].z-a.z;
    const n=Math.ceil(Math.hypot(dx,dz)/.05);
    for(let j=0;j<=n;j++)assert.ok(free(a.x+j*dx/n,a.z+j*dz/n),'path clips obstacle '+b.name);
  }
}
const drive=createDrive({colliders:all}),pose={x:1.43,z:6.95,a:Math.PI};
assert.equal(drive.toggle(pose,free),'in');
for(let i=0;i<190;i++)drive.update(pose,.08,1,0,false);
assert.ok(pose.z< -71&&pose.z> -75);
assert.equal(drive.blocked(),'end');
assert.equal(drive.toggle(pose,free),'out');
assert.ok(free(pose.x,pose.z));

let spaces=0,portals=0,flats=0;
for(const lot of lots)for(let floor=1;floor<=lot.floors;floor++){
  for(let unit=0;unit<=(lot.kind==='tower'&&floor>1?2:0);unit++){
    const room=createInterior(lot,floor,unit), {spawn,exits,canWalk}=room;
    const id=[lot.id,floor,unit].join('/');
    assert.ok(canWalk(spawn.x,spawn.z),id+' spawn');
    const queue=[[0,0]],seen=new Set(['0,0']),visited=new Set();
    for(const e of exits)assert.ok(canWalk(e.x,e.z),id+' '+e.action);
    while(queue.length){
      const [u,v]=queue.pop(),x=spawn.x+u*.11,z=spawn.z+v*.11;
      for(const e of exits)if(Math.hypot(e.x-x,e.z-z)<.13)visited.add(e);
      for(const [i,j] of [[u+1,v],[u-1,v],[u,v+1],[u,v-1]]){
        const k=i+','+j;
        if(!seen.has(k)&&canWalk(spawn.x+i*.11,spawn.z+j*.11)){queue.push([i,j]);seen.add(k);}
      }
    }
    assert.equal(visited.size,exits.length,id+' unreachable');
    assert.ok(seen.size>80);
    if(unit)flats++;
    spaces++;portals+=exits.length;
    room.dispose();
  }
}
assert.deepEqual([spaces,portals,flats],[363,589,194]);
console.log({area,doors:places.length,spaces,portals,flats,drivenTo:pose.z});
