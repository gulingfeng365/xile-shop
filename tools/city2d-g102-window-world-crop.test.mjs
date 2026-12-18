import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY,row,column}=await import('../site/city2d-region.js');
const {expand,deep,across}=await import('../site/city2d-roam.js');
const {railAxes,coveredAt}=await import('../site/city2d-hubs.js');
const {trainPosition}=await import('../site/city2d-alignment.js');
const {g102WindowCamera}=await import('../site/city2d-g102-cabin.js');
const {camera,rotate}=await import('../site/city2d-orbit.js');
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const i=src.indexOf('function trainLandscape('),j=src.indexOf('\nfunction paintRailCabinWindow(',i);
assert.ok(i>=0&&j>i);
const scene=src.slice(i,j);
const w=expand(region(simulate(0)),0,()=>{}),alignment=railAxes.find(a=>a.name==='G102');
const fixture=Function('view','world','cam','x','y','fromWindow','hidden','deps',`
 const {column,row,originY,width,deep,across,coveredAt}=deps;
 const trainRide=view,deckHeight=180,size={w:1080,h:720};
 const canvas={dataset:{}},ctx={save(){},restore(){},translate(){},fillRect(){}};
 const railProfile=()=>({surface:[],underground:[],piers:[],underpasses:[]});
 const screenLift=()=>[0,0],projectedHeight=()=>0,railStreet=()=>{},boulevard=()=>{},roadDetails=()=>{},paintAlignment=()=>{};
 const hour=()=>12,transitVehicle=null;
 let sceneCall,followed=0,bore=0;
 const drawBore=()=>{bore++},followTrain=()=>{followed++};
 const orbitDraw=(c,b,cf,u,v)=>{sceneCall={tiles:b,sceneCentre:[u,v],camera:cf}};
 ${scene.replace('if(coveredAt(r,at)){','if(hidden||coveredAt(r,at)){')}
 const shown=trainLandscape(0,view,fromWindow);
 return {shown,sceneCall,followed,bore,cabin:[x,y],canvas};
`);
const sense=(cam,u,v)=>rotate(u,v,cam.a);
const sample=(side,from,f)=> {
 const pose=trainPosition(alignment,from,f,1,600),eye=g102WindowCamera(pose,side);
 const cam=camera(eye.angle,eye.x,eye.y,1080,720,1,0,0);
 return {pose,eye,cam};
};
const run=(q,x,y,fromWindow=true,hidden=false)=>fixture(q.pose,w,q.cam,x,y,fromWindow,hidden,{column,row,originY,width,deep,across,coveredAt});

test('window clipping uses the correct world camera for real G102 curves in both directions',()=>{
 for(const [from,f] of [['喜乐西站',.045],['松泽湖站',.91]]){
  for(const side of [-1,1]){
   const q=sample(side,from,f),after=sample(side,from,f+1e-5);
   const [vx,vy]=sense(q.cam,after.pose.x-q.pose.x,after.pose.y-q.pose.y);
   assert.equal(Math.sign(vx),-side);
   assert.ok(Math.abs(vy/Math.hypot(vx,vy))<.002);
   const r=run(q,256,94);
   assert.equal(r.shown,true);assert.equal(r.followed,0);
   assert.equal(r.sceneCall.camera,q.cam);
   assert.deepEqual(r.cabin,[256,94]);
   assert.deepEqual(r.sceneCall.sceneCentre,[q.eye.x,q.eye.y]);
   const nearby=w.at(q.eye.x,q.eye.y),l=nearby.lots.find(o=>o.use);
   assert.ok(l&&r.sceneCall.tiles.includes(nearby));
   const x=nearby.x+l.u,y=nearby.y+l.v;
   const [dx,dy]=sense(q.cam,x-r.sceneCall.sceneCentre[0],y-r.sceneCall.sceneCentre[1]);
   const [oldX,oldY]=sense(q.cam,x-256,y-94);
   assert.ok(Math.abs(dx)<1000&&Math.abs(dy)<1000,'a real nearby building is not culled');
   assert.ok(Math.abs(oldX)>1000000&&Math.abs(oldY)>1000000,'the cabin origin could not paint this building');
  }
 }
});

test('the exterior actor centre, covered-track branch and in-cabin coordinates do not change',()=>{
 const q=sample(-1,'松泽湖站',.91);
 const outside=run(q,q.pose.x+17,q.pose.y-5,false);
 assert.deepEqual(outside.sceneCall.sceneCentre,[q.pose.x+17,q.pose.y-5]);
 assert.equal(outside.followed,1);
 const under=run(q,256,94,true,true);
 assert.equal(under.shown,false);assert.equal(under.sceneCall,undefined);
 assert.equal(under.bore,0);assert.deepEqual(under.cabin,[256,94]);
});
