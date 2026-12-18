import test from 'node:test';
import assert from 'node:assert/strict';
import {connections} from '../site/city2d-hubs.js';
import {transitCabinLocation} from '../site/city2d-rail-resume.js';
import {isG102CabinLeg,isG102CabinRoom} from '../site/city2d-g102-cabin.js';
import {cabinScene} from '../site/city2d-terminal.js';
import {blocker} from '../site/city2d-geometry.js';
import {camera,rotate} from '../site/city2d-orbit.js';

const noop=()=>{};
const near=(p,q)=>p.every((v,i)=>Math.abs(v-q[i])<1e-8);
function canvasTrace(){
 let m=[1,0,0,1,0,0];
 const stack=[],paint=new Map(),labels=[];
 const point=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 const context=new Proxy({
  save(){stack.push(m.slice())},restore(){m=stack.pop()},
  translate(x,y){[m[4],m[5]]=point(x,y)},
  rotate(a){
   const c=Math.cos(a),s=Math.sin(a),[x,y,z,w]=m;
   m[0]=x*c+z*s;m[1]=y*c+w*s;m[2]=-x*s+z*c;m[3]=-y*s+w*c;
  },
  scale(x,y){m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y},
  roundRect(x,y,w,h){const key=[x,y,w,h].join(',');paint.set(key,m.slice())},
  fillText(v){labels.push(v)}
 },{get:(o,k)=>o[k]??noop,set:(o,k,v)=>{o[k]=v;return true}});
 return {context,paint,labels};
}
const project=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
const samples=[
 {box:'0,300,372,44',world:[350,320],blocked:'metal'},
 {box:'469,300,372,44',world:[490,320],blocked:'metal'},
 {box:'22,353,796,101',world:[420,402],blocked:undefined}
];

test('generic G101 cabin art and collisions stay aligned under four isolated flat rotations',()=>{
 const line=connections.find(q=>q.name==='G101'&&q.mode==='高铁');
 assert.deepEqual(line?.path,['喜乐西站','云埠东站']);
 const rooms=new Set();
 for(const [from,to] of [line.path,line.path.slice().reverse()]){
  const leg={line,from,to},room=transitCabinLocation(line.mode,line.name,from,to)+':1';
  rooms.add(room);
  assert.equal(isG102CabinLeg(leg),false);
  assert.equal(isG102CabinRoom(room),false);
  for(const [w,h] of [[320,610],[667,320]])for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
   const x=420,y=402,scale=1.2,cam=camera(angle,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,false,0,true);
   const trace=canvasTrace();
   cam.apply(trace.context);cabinScene(trace.context,leg,0);
   assert.equal(cam.pitch,1);
   assert.ok(trace.labels.includes('G101  ·  '+to));
   assert.ok(!trace.labels.includes('1F')&&!trace.labels.includes('小憩位'));
   for(const sample of samples){
    const m=trace.paint.get(sample.box);
    assert.ok(m,sample.box);
    const pixel=project(m,sample.world);
    assert.ok(pixel[0]>0&&pixel[0]<w&&pixel[1]>0&&pixel[1]<h,'visible canvas test point');
    const hit=cam.point(...pixel);
    assert.ok(near(hit,sample.world),'paint and pointer inverse agree');
    assert.equal(blocker(room,...hit,{},true),sample.blocked);
   }
   for(const screen of [[1,0],[-1,0],[0,1],[0,-1]]){
    const local=rotate(...screen,-angle),base=cam.point(cam.sx,cam.sy);
    const step=cam.point(cam.sx+screen[0]*scale,cam.sy+screen[1]*scale);
    assert.ok(near([step[0]-base[0],step[1]-base[1]],local));
   }
  }
 }
 assert.equal(rooms.size,2,'existing directional rooms remain separate');
 assert.ok(camera(Math.PI/2,420,402,320,610,1,0,0).pitch<1,'exterior stays foreshortened');
});
// This fixture drives projection directly. It does not register a passenger
// camera action on G101 or establish that its current banner is upright.
