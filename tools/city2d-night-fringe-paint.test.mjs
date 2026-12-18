import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {camera} from '../site/city2d-orbit.js';
import {createStreetLightSpill,installStreetLights,streetLightPoints} from '../site/city2d-streets.js';
import {screenLift} from '../site/city2d-projection.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('  if(!indoor()&&nightMix>0){');
const end=source.indexOf('      if(yawAngle){',start);
assert.ok(start>=0&&end>start,'production night-paint loop changed');
const draw=new Function('ctx','cam','w','h','nightMix','world63OwnerPlay','world','blocks',
 'officialStreetLightSpill','streetLightPoints','screenLift','column','row','width','originY','across','deep',
 'const indoor=()=>false,yawAngle=0;\n'+source.slice(start,end)+'\n}\n}');
const width=840,w=360,h=160,originY=j=>j*720,row=y=>Math.floor(y/720),column=x=>Math.floor(x/width);
const tiles=[0,1].map((i)=>({x:i*width,y:0,dy:160,key:i+1,boxes:[],avenue:{tram:false}}));
for(const tile of tiles)installStreetLights(tile);
const {x,y,reach}=tiles[1].streetLights.find(p=>p.x===63);
const expected=[x+tiles[1].x,y,reach];
const world={top:0,readStreetLightGeometry(i,j){return !j?tiles[i]:undefined}};
function paint(playerX,spill,owner){
 const cam=camera(0,playerX,y,w,h,1,w/2-playerX,h/2-y,true);
 const blocks=tiles.slice(column(cam.left),column(cam.right)+1);
 const out=[];
 const ctx={save(){},fillRect(){},createRadialGradient(x,y,inner,_,__,r){
  const light={circle:[x,y,r],inner,stops:[]};out.push(light);
  return {addColorStop(...stop){light.stops.push(stop)}}
 }};
 draw(ctx,cam,w,h,1,owner,world,blocks,spill,streetLightPoints,screenLift,column,row,width,originY,2,1);
 return {out,cam};
}
const lamps=(items,target)=>items.filter(({circle})=>circle.every((v,i)=>v===target[i]));

test('the real night paint pass keeps the fringe pool on two stationary frames and avoids a duplicate across the seam',()=>{
 const spill=createStreetLightSpill();
 const old=paint(640,spill,false);
 const first=paint(640,spill,true),second=paint(640,spill,true);
 const point=[810,y];
 assert.equal(lamps(old.out,expected).length,0);
 assert.ok(first.cam.left<point[0]&&first.cam.right>point[0]);
 for(const shot of [first,second]){
  const extras=lamps(shot.out,expected); assert.equal(extras.length,1);
  const [visible]=extras;
  const distance=Math.hypot(point[0]-visible.circle[0],point[1]-visible.circle[1]);
  assert.ok(distance>visible.inner&&distance<visible.circle[2],'an on-screen point lies in the nonzero gradient before the seam');
  assert.equal(visible.stops[0][1],'#ffdb7594');
  assert.deepEqual(shot.out.filter(p=>p!==visible),old.out,'existing declared gradients stay byte-equivalent');
 }
 const after=paint(661,spill,true),basic=paint(661,spill,false);
 assert.equal(lamps(after.out,expected).length,1);
 assert.deepEqual(after.out,basic.out,'original in-view pass takes over without a duplicate or lost gradient');
});
