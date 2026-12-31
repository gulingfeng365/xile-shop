import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {flows,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetTop,streetInset} from '../site/city2d-grid.js';

const i=20,j=20,x=i*840,y=streetTop(j),cx=streetX(i),cy=streetY(j);
const tile=measuredTile({lookup:()=>({bounds:[x,y,840,560+streetInset(j)],changed:true}),
 segment:(col,row,axis)=>axis===0&&row===j&&[i-1,i].includes(col)?{restrictions:[],crossings:[]}:null
},{around:()=>[]},i,j);
const world={at:()=>tile};
const viewport={left:cx-125,right:cx+125,top:cy-85,bottom:cy+85};
const visible=(car,r=viewport)=>car.x>r.left&&car.x<r.right&&car.y>r.top&&car.y<r.bottom;
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
const car=(u,route='h20/42/1')=>({route,axis:0,d:1,x:cx+u,y:cy+12,angle:0,shape:'compact',spin:0});
const options=(r=viewport,w=world)=>({world:w,footprint,viewport:r,isVisible:c=>visible(c,r),resumeGround:()=>true});

test('late free or previously blocked ordinary timetable slots cannot materialize inside the same exposed street',()=>{
 const advance=createAmbientMotion(),opts=options();
 const intruder=car(0),solid=[footprint({...intruder,route:'parked'})];
 assert.equal(advance([intruder],100,{...opts,solid}).length,0);
 assert.equal(advance([intruder],150,opts).length,0,'removing an obstacle must not spawn the previously hidden car on the spot');
 assert.equal(advance([car(20,'h20/99/1')],200,opts).length,0,'new timetable samples inside the same view are not entrances');
});
test('genuine edge entry is continuous and a camera change does not empty a newly revealed street',()=>{
 const advance=createAmbientMotion(),opts=options();
 advance([],0,opts);
 const tracked=advance([car(-140)],50,opts)[0];
 assert.equal(tracked?.x,cx-140);
 let prior=tracked;
 for(let n=1;n<=9;n++){
  const [p]=advance([car(-140+n*7)],50+n*50,opts);
  assert.equal(p.route,tracked.route);
  assert.ok(p.x>prior.x&&p.x-prior.x<=11);prior=p;
 }
 const shifted={...viewport,left:cx+130,right:cx+350};
 const revealed=advance([car(220,'h20/65/1')],550,options(shifted));
 assert.ok(revealed.some(c=>c.route==='h20/65/1'));
 const edge=createAmbientMotion();edge([],0,opts);
 // A tile boundary can coincide with the camera edge: its first genuine
 // inward step is visible and cannot require a permanently loaded extra tile.
 assert.equal(edge([car(-124)],50,opts).length,1);
});
test('missing street clock freezes only the previously drawn ordinary car and resumes without catch-up or duplicates',()=>{
 const advance=createAmbientMotion(),opts=options(),v=car(-70);
 const start=advance([v],0,opts)[0];
 const [held]=advance([],null,opts);
 assert.equal(held?.route,start.route);assert.equal(held.x,start.x);
 assert.equal(held.spin,start.spin);assert.equal(held.stopped,true);
 assert.equal(stationaryRoadOverlap(footprint(held),footprint(start)),true);
 assert.equal(advance([car(0,'h20/999/1')],null,opts).length,1);
 const [rejoined]=advance([car(10)],50000,opts);
 assert.equal(rejoined.x,start.x);assert.equal(rejoined.route,start.route);
 const [rolling]=advance([car(17)],50050,opts);
 assert.ok(rolling.x>rejoined.x&&rolling.x-rejoined.x<=.05*245+1e-7);
 assert.equal(advance([],null,options(viewport,{at:()=>tile})).length,0,'do not cross scene identity');
});
test('temporary nominal loss carries the tracked car forward past the viewport, then releases its body',()=>{
 const advance=createAmbientMotion(),opts=options();
 const [a]=advance([car(105)],0,opts);
 let prior=a,left=false;
 for(let n=1;n<=80;n++){
  const frame=advance([],n*50,opts);
  if(!frame.length){assert.ok(!visible(prior));left=true;break;}
  assert.equal(frame[0].route,a.route);
  assert.ok(frame[0].x>=prior.x&&frame[0].x-prior.x<=15);
  prior=frame[0];
 }
 assert.equal(left,true);
});
test('valid nominal flows cross the middle of a stationary measured street without new visible births',()=>{
 const advance=createAmbientMotion(),opts=options(),seen=new Set();
 let inside=0;
 for(let ms=0;ms<=25000;ms+=75){
  const actual=advance(flows(tile,ms,undefined,new Set()),ms,opts);
  for(const v of actual){
   if(visible(v)&&!v.bus){inside++;if(ms>0&&!seen.has(v.route))
    assert.ok(Math.abs(v.x-viewport.left)<30||Math.abs(v.x-viewport.right)<30,'new centre appeared inside the street');}
   seen.add(v.route);
  }
 }
 assert.ok(inside>0);
});
