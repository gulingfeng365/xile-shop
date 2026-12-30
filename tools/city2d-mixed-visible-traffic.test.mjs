import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {streetY} from '../site/city2d-rebuild-block.js';
import {streetTop,streetInset} from '../site/city2d-grid.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
const i=9382,j=11569,x=i*840,y=streetTop(j),cy=streetY(j);
const old=expand(region(simulate(0)),0,()=>{});
const tile=measuredTile({lookup:()=>({bounds:[x,y,840,560+streetInset(j)],changed:true}),
 segment:(col,row,axis)=>axis===0&&row===j&&[i-1,i].includes(col)?{restrictions:[],crossings:[]}:null
},{around:()=>[]},i,j);
const world={w:old.w,h:old.h,top:old.top,at:(u,v)=>u>=x&&u<x+840&&v>=y&&v<y+560+streetInset(j)?tile:old.at(u,v)};
assert.ok(!world.at(x-50,cy+12).rebuild&&world.at(x+50,cy+12).rebuild);
const viewport={left:x-210,right:x+210,top:cy-84,bottom:cy+84};
const visible=(v,r=viewport)=>v.x>r.left&&v.x<r.right&&v.y>r.top&&v.y<r.bottom;
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
const car=(u,route='h11569/323/1')=>({route,axis:0,d:1,x:x+u,y:cy+12,angle:0,shape:'compact',spin:0});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(u,v,a)=>clearDriveHull(world,[b.halfLength,b.halfWidth],u,v,a));
const options=(r=viewport)=>({world,footprint,viewport:r,isVisible:c=>visible(c,r),resumeGround});
test('mixed old and surveyed street: blocked late nominal admissions remain absent on both sides; genuine edge and camera reveal work',()=>{
 const advance=createAmbientMotion(),args=options(),a=car(-94),b=car(94,'h11569/324/1');
 assert.equal(advance([a,b],0,{...args,solid:[footprint(a),footprint(b)]}).length,0);
 assert.equal(advance([a,b],50,args).length,0,'no new visible center in either map layer');
 assert.equal(advance([car(-65,'h11569/325/1'),car(65,'h11569/326/1')],100,args).length,0);
 // A compact car's 34-unit nose is already 29 units inside at -215.
 // That is a late visible appearance, not the real entering bumper.
 assert.equal(advance([car(-215,'h11569/327/1')],150,args).length,0);
 const edge=advance([car(-242,'h11569/329/1')],200,args)[0];assert.ok(edge);
 assert.equal(edge.x+footprint(edge).halfLength-viewport.left,2,'only the entering two-unit bumper is visible');
 const revealed={...viewport,left:x+300,right:x+720};
 assert.ok(advance([car(410,'h11569/328/1')],250,options(revealed)).some(c=>c.route==='h11569/328/1'));
});
test('mixed street: both committed vehicles freeze on lost clock and resume with the same route ID and no movement jump',()=>{
 const advance=createAmbientMotion(),args=options(),a=car(-145),b=car(125,'h11569/324/1'),start=advance([a,b],0,args);
 assert.equal(start.length,2);const frozen=advance([car(0,'h11569/999/1')],null,args);
 assert.equal(frozen.length,2);
 for(const p of frozen){const before=start.find(q=>q.route===p.route);assert.ok(before);assert.equal(p.x,before.x);assert.equal(p.spin,before.spin);assert.equal(p.stopped,true)}
 const resumed=advance([car(-90),car(195,b.route)],20000,args);assert.equal(resumed.length,2);for(const p of resumed)assert.equal(p.x,start.find(q=>q.route===p.route).x);
 assert.equal(advance([],null,{...args,world:{at:world.at}}).length,0);
});
test('mixed street: nominal loss with no legal continuation callback stays occupied until a valid route rejoins or camera leaves',()=>{
 const advance=createAmbientMotion(),args={...options(),resumeGround:null},a=car(-92),b=car(95,'h11569/324/1');
 assert.equal(advance([a,b],0,args).length,2);const held=advance([],50,args);
 assert.equal(held.length,2,'both prior committed, moving cars are still occupied even without safe resume geometry');
 for(const p of held){assert.ok(p.stopped&&p.brake);assert.equal(p.x,[a,b].find(q=>q.route===p.route).x)}
 const contact=advance([car(-92,'h11569/400/1'),car(95,b.route)],100,args);
 assert.equal(contact.length,2);assert.ok(contact.some(c=>c.route===a.route));assert.ok(!contact.some(c=>c.route==='h11569/400/1'));
 assert.equal(stationaryRoadOverlap(footprint(contact[0]),footprint(contact[1])),false);
 const pan={...viewport,left:x+600,right:x+1000};assert.equal(advance([],150,{...options(pan),resumeGround:null}).length,0);
});
test('mixed street: a delayed vehicle clears across the real old/new seam smoothly, not by creating a new car',()=>{
 const advance=createAmbientMotion(),args=options(),a=car(-105);let prior=advance([a],0,args)[0],cross=false,exit=false;
 assert.ok(prior);
 for(let n=1;n<=150;n++){
  const frame=advance([],n*50,args);
  if(!frame.length){assert.ok(!visible(prior));exit=true;break}
  assert.equal(frame.length,1);const p=frame[0];assert.equal(p.route,a.route);
  assert.ok(p.x>=prior.x&&p.x-prior.x<=15.001);if(p.x>x)cross=true;prior=p;
 }
 assert.ok(cross&&exit,'same committed car must move over the mixed seam and clear the camera edge via collision-checked motion');
});

test('missing nominal body retains both last real bodies; no replacement slot or duplicate after rejoin',()=>{
 const advance=createAmbientMotion(),args={...options(),resumeGround:null,footprint:v=>v.noBody?null:footprint(v)};
 const a=car(-92),b=car(95,'h11569/324/1');assert.equal(advance([a,b],0,args).length,2);
 const next=advance([{...a,noBody:true},{...b,noBody:true}],50,args);
 assert.equal(next.length,2);for(const p of next){assert.ok(p.stopped&&p.brake);assert.equal(p.x,[a,b].find(q=>q.route===p.route).x)}
 const again=advance([a,b],100,args);assert.deepEqual(again.map(q=>q.route).sort(),[a.route,b.route].sort());assert.equal(again.length,2);
});
