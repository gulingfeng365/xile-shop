import test from 'node:test';
import assert from 'node:assert/strict';
import {clearDriveHull,driveSurface,driveSurfaceSpeed,sweptDriveGround,vehicleDoor} from '../site/city2d-drive-ground.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coreI,coreJ} from '../site/city2d-grid.js';
import {models} from '../site/city2d-vehicles.js';
import {onRoad} from '../site/city2d-streets.js';
const t={key:'test',x:0,y:0,dy:0,trees:[],boxes:[[645,160,85,90],[333,150,22,16],[630,439,12,52]]};
const w={top:0,w:840,h:720,at:(x,y)=>x>=0&&x<840&&y>=0&&y<720?t:null};
test('car can cross actual low curb to walkable shoulder and grass, at a lower speed',()=>{
 assert.equal(driveSurface(t,440,280),'paved');
 assert.equal(driveSurface(t,238,174),'sidewalk');
 assert.equal(driveSurface(t,250,125),'green');
 for(const y of [280,250,220,195,174,125])assert.ok(clearDriveHull(w,[58,24],235,y,-Math.PI/2),y);
 assert.ok(driveSurfaceSpeed('paved')>driveSurfaceSpeed('sidewalk'));
 assert.ok(driveSurfaceSpeed('sidewalk')>driveSurfaceSpeed('green'));
});
test('outer wall, tree trunk, bollard and lake surface still block the ground footprint',()=>{
 for(const [x,y] of [[685,216],[344,160],[638,464],[47,19]])assert.equal(clearDriveHull(w,[52,22],x,y,0),false,[x,y]);
 const lake={...t,lake:true,water:[280,519,40,30]};
 const pondWorld={...w,at:(x,y)=>w.at(x,y)?lake:null};
 assert.equal(driveSurface(lake,280,519),null);
 assert.equal(clearDriveHull(pondWorld,[52,22],280,519,0),false);
 assert.equal(driveSurface({...t,lake:true},440,280),'paved');
 assert.equal(driveSurface({...t,avenue:{tram:true}},300,360),null);
});
test('no vehicle is summoned; only a reachable vehicle door and existing clear pose work',()=>{
 const p={x:200,y:175,heading:0},conditions={walkable:()=>true,clear:()=>true};
 assert.equal(vehicleDoor(null,200,210,conditions),null);
 assert.equal(vehicleDoor(p,350,210,conditions),null);
 assert.equal(vehicleDoor(p,200,210,{...conditions,clear:()=>false}),null);
 assert.equal(vehicleDoor(p,220,246,{...conditions,walkable:(u,v)=>v>220}),null);
 assert.deepEqual(vehicleDoor(p,220,210,conditions),p);
});

test('the full oriented hull catches a narrow post between the old probe points',()=>{
 const block={...t,boxes:[[225,276,6,8]]};
 const props={...w,at:(x,y)=>w.at(x,y)?block:null};
 assert.equal(clearDriveHull(props,[45,20],200,280,0),false);
 assert.equal(clearDriveHull(props,[45,20],170,280,0),true);
 assert.equal(clearDriveHull(props,[45,20],200,230,Math.PI/8),true);
});

const national=process.env.CITY_NATIONAL==='1';
const realWorld=national?expand(region(simulate(0)),0,()=>{}):null;
const compact=models.compact;
const sedan=models.sedan;

function driveLine(world,model,x,y,heading,distance,step=2){
 const surfaces=[];
 const passable=(u,v,a)=>clearDriveHull(world,model,u,v,a);
 assert.equal(passable(x,y,heading),true,`start blocked at ${x},${y}`);
 let px=x,py=y;
 surfaces.push(driveSurface(world.at(x,y),x,y));
 for(let d=step; d<=distance; d+=step){
  const nx=x+d*Math.cos(heading), ny=y+d*Math.sin(heading);
  assert.equal(sweptDriveGround({x:px,y:py,heading},{x:nx,y:ny,heading},passable),true,`snagged at ${nx},${ny} after ${d}`);
  surfaces.push(driveSurface(world.at(nx,ny),nx,ny));
  px=nx; py=ny;
 }
 return {x:px,y:py,surfaces:[...new Set(surfaces.filter(Boolean))]};
}

function findCurbRun(world,tile,model){
 const cy=tile.y+(tile.dy||0)+280;
 for(const heading of [-Math.PI/2, Math.PI/2]){
  for(let lx=24; lx<=816; lx+=8){
   const x=tile.x+lx;
   if(!clearDriveHull(world,model,x,cy,heading))continue;
   const seen=new Set([driveSurface(world.at(x,cy),x,cy)]);
   let distance=0;
   for(let d=2; d<=180; d+=2){
    const y=cy+d*Math.sin(heading);
    if(!clearDriveHull(world,model,x,y,heading))break;
    seen.add(driveSurface(world.at(x,y),x,y));
    distance=d;
    if(seen.has('paved')&&seen.has('sidewalk')&&seen.has('green')&&d>=140)return {x,y:cy,heading,distance,seen:[...seen]};
   }
   if(seen.has('paved')&&seen.has('sidewalk')&&seen.has('green')&&distance>=120)return {x,y:cy,heading,distance,seen:[...seen]};
  }
 }
 return null;
}

test('real city blocks let a car cross road, sidewalk and grass both ways without edge snagging',{skip:!national},()=>{
 const samples=[[2,1],[3,2],[4,-1],[-4,-3],[-3,1],[6,2],[1,3],[-4,6]];
 let crossed=0;
 for(const [di,dj] of samples){
  const tile=realWorld.at((coreI+di)*width+200, originY(coreJ+dj)+200);
  if(!tile||tile.lake)continue;
  const run=findCurbRun(realWorld,tile,compact);
  if(!run)continue;
  const outbound=driveLine(realWorld,compact,run.x,run.y,run.heading,run.distance);
  assert.ok(outbound.surfaces.includes('paved'),JSON.stringify({di,dj,outbound}));
  assert.ok(outbound.surfaces.includes('sidewalk'),JSON.stringify({di,dj,outbound}));
  assert.ok(outbound.surfaces.includes('green'),JSON.stringify({di,dj,outbound}));
  const back=driveLine(realWorld,compact,outbound.x,outbound.y,run.heading+Math.PI,run.distance);
  assert.ok(back.surfaces.includes('paved'),JSON.stringify({di,dj,back}));
  crossed++;
 }
 assert.ok(crossed>=3,'expected several real blocks with a clear curb-to-grass run, got '+crossed);
});

test('lake-adjacent road edges and corners stay continuously drivable',{skip:!national},()=>{
 const lake=realWorld.at((coreI+1)*width+10, originY(coreJ+1)+10);
 assert.equal(lake.lake,true);
 const cy=lake.y+(lake.dy||0)+280, cx=lake.x+420;
 const east=realWorld.at(lake.x+840+40, cy);
 assert.equal(!!east.lake,false);
 for(const [label,x,y,heading] of [
  ['east-to-lake', lake.x+840+40, cy, Math.PI],
  ['west-to-lake', lake.x-40, cy, 0],
  ['north-to-lake', cx, lake.y-40, Math.PI/2],
  ['south-to-lake', cx, lake.y+760, -Math.PI/2]
 ]){
  const run=driveLine(realWorld,sedan,x,y,heading,120);
  assert.ok(run.surfaces.includes('paved'),label);
  const tile=realWorld.at(run.x,run.y);
  assert.equal(tile.lake,true,label+' should finish on the lake-tile road');
  assert.equal(driveSurface(tile,run.x,run.y),'paved',label);
 }

 const cornerStart={x:lake.x+840-20,y:cy,heading:0};
 assert.equal(clearDriveHull(realWorld,compact,cornerStart.x,cornerStart.y,cornerStart.heading),true);
 let pose={...cornerStart};
 for(let n=1;n<=18;n++){
  const heading=Math.min(Math.PI/2, n*Math.PI/36);
  const next={x:pose.x+3*Math.cos(heading), y:pose.y+3*Math.sin(heading), heading};
  assert.equal(sweptDriveGround(pose,next,(u,v,a)=>clearDriveHull(realWorld,compact,u,v,a)),true,{n,next});
  pose=next;
 }
});

test('real buildings and lake water remain strictly blocked',{skip:!national},()=>{
 const block=realWorld.at((coreI+2)*width+200, originY(coreJ+1)+200);
 const building=block.boxes.find(([, ,w,h])=>w>100&&h>80);
 assert.ok(building);
 const bx=block.x+building[0]+building[2]/2, by=block.y+building[1]+building[3]/2;
 assert.equal(clearDriveHull(realWorld,sedan,bx,by,0),false);

 const lake=realWorld.at((coreI+1)*width+10, originY(coreJ+1)+10);
 const [wx,wy]=lake.water;
 const waterX=lake.x+wx-120, waterY=lake.y+wy;
 assert.equal(onRoad(lake,waterX,waterY),false);
 assert.equal(driveSurface(lake,waterX,waterY),null);
 assert.equal(clearDriveHull(realWorld,compact,waterX,waterY,0),false);
 assert.equal(clearDriveHull(realWorld,sedan,waterX,waterY,Math.PI/2),false);
});
