import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint,stationaryRoadOverlap,flows} from '../site/city2d-traffic.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {streetX,streetY,lane} from '../site/city2d-rebuild-block.js';
import {streetTop,streetInset} from '../site/city2d-grid.js';

// Actual measuredTile geometry, with a controlled two-segment street.
// No saved role, production state or real trip is represented.
const i=20,j=20,x=i*840,y=streetTop(j),cx=streetX(i),cy=streetY(j);
const tileFor=(restrictions=[])=>measuredTile({
 lookup:()=>({bounds:[x,y,840,560+streetInset(j)],changed:true}),
 segment:(col,row,axis)=>axis===0&&row===j&&[i-1,i].includes(col)?{restrictions,crossings:[]}:null
},{around:()=>[]},i,j);
const car=(x,y,route='h20/42/1')=>({route,axis:0,d:1,x,y,angle:0,shape:'compact',spin:0});
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
const opts=tile=>({world:{at:()=>tile},footprint,isVisible:()=>true,resumeGround:()=>false});
test('measured road rejects a new ordinary car off pavement and on a closed section',()=>{
 const tile=tileFor(),args=opts(tile),off=car(cx,cy+lane+20);
 assert.equal(tile.rebuild.onRoad(off.x,off.y),false);
 assert.deepEqual(createAmbientMotion()([off],0,args),[]);
 const closed=tileFor(['closed']);
 assert.equal(closed.rebuild.onRoad(cx,cy),false);
 assert.deepEqual(createAmbientMotion()([car(cx,cy)],0,opts(closed)),[]);
});
test('measured road vetoes off-road movement without teleporting or deleting the visible car',()=>{
 const tile=tileFor(),args=opts(tile),advance=createAmbientMotion();
 const initial=advance([car(cx,cy)],0,args);
 assert.equal(initial.length,1);
 let prior=initial[0];
 for(let k=1;k<=20;k++){
  const actors=advance([car(cx+k*15,cy+lane+100)],k*200,args);
  assert.equal(actors.length,1);
  const pose=actors[0];
  assert.equal(pose.route,prior.route);
  assert.equal(tile.rebuild.onRoad(pose.x,pose.y),true);
  assert.ok(Math.hypot(pose.x-prior.x,pose.y-prior.y)<=49.1);
  prior=pose;
 }
 assert.ok(prior.x>cx);
});
test('ordinary traffic can still continue on a real measured road and retains vehicle separation',()=>{
 const tile=tileFor(),args=opts(tile),advance=createAmbientMotion();
 const second='h20/43/1';
 const initial=advance([car(cx-190,cy),car(cx,cy,second)],0,args);
 assert.equal(initial.length,2);
 for(let k=1;k<=12;k++){
  const actors=advance([car(cx-190+k*30,cy),car(cx,cy,second)],k*200,args);
  assert.equal(actors.length,2);
  assert.ok(actors.every(v=>tile.rebuild.onRoad(v.x,v.y)));
  assert.equal(stationaryRoadOverlap(footprint(actors[0]),footprint(actors[1])),false);
 }
});
test('one-way measured segments still suppress the opposing nominal stream',()=>{
 const tile=tileFor(['forward-only']);
 assert.equal(tile.rebuild.through(0,1),true);
 assert.equal(tile.rebuild.through(0,-1),false);
 const seen=[];
 for(let t=0;t<100000;t+=500)seen.push(...flows(tile,t,undefined,new Set()));
 assert.ok(seen.length);
 assert.ok(seen.every(v=>v.axis===0&&v.d===1));
});
test('legacy tile and scheduled transit are not changed by the rebuilt-road gate',()=>{
 const old={x,y,dy:0};assert.equal(createAmbientMotion()([car(cx,cy+lane+50)],0,opts(old)).length,1);
 const tile=tileFor(),background={...car(cx,cy+lane+50),bus:true};
 // An anonymous road-flow bus is ordinary traffic, not a scheduled service.
 assert.deepEqual(createAmbientMotion()([background],0,opts(tile)),[]);
 const bus={...background,vehicleId:'isolated-scheduled-bus',line:'isolated-line'};
 assert.equal(createAmbientMotion()([bus],0,opts(tile)).length,1);
});
