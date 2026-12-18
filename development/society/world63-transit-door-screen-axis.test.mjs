// Exact R134 drawing consumer on authored service geometry; no boarding,
// fare, account operations, or browser acceptance. Right is body-local.
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {camera} from '../../site/city2d-orbit.js';
import {drawTraffic,streetBusStandingPoint} from '../../site/city2d-traffic.js';
import {streetBusAccess,vehiclePose} from '../../site/city2d-vehicles.js';
import {apricotBusAt,compileApricotBus,silverRightRunAt,compilePhysicalBus,silverRightBus} from '../../site/city2d-physical-bus.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});

function plot(){
 let m=[1,0,0,1,0,0],path=[];
 const stack=[],drawn=[],labels=[];
 const mul=([a,b,c,d,x,y])=>{
  const [A,B,C,D,X,Y]=m;
  m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*x+C*y+X,B*x+D*y+Y];
 };
 const project=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 const ctx={orbit:0,flatOrbit:false,
  save(){stack.push([...m])},restore(){m=stack.pop()},
  translate(x,y){mul([1,0,0,1,x,y])},scale(x,y){mul([x,0,0,y,0,0])},
  rotate(a){mul([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0])},
  beginPath(){path=[]},moveTo(x,y){path.push(project(x,y))},lineTo(x,y){path.push(project(x,y))},
  stroke(){drawn.push({color:this.strokeStyle,width:this.lineWidth,path:[...path]})},
  fillText(content){labels.push({content,ank:project(0,0)})},
  createLinearGradient(){return {addColorStop(){}}}
 };
 const context=new Proxy(ctx,{get(obj,k){return k in obj?obj[k]:()=>{}}});
 return {context,drawn,labels,project};
}
const approx=(actual,target)=>assert.ok(Math.hypot(actual[0]-target[0],actual[1]-target[1])<1e-5,JSON.stringify({actual,target}));

test('actual Apricot 6 and Silver 1 returns keep both glyph and aperture on vehicle-local right through camera reversals',()=>{
 const routes=[[compileApricotBus(w),apricotBusAt],[compilePhysicalBus(w,silverRightBus),silverRightRunAt]];
 for(const [route,busAt] of routes){
  const times=[100,Math.ceil(route.legs[0].travel+9000)+100];
  for(const t of times){
   const bus=busAt(t,route),door=streetBusAccess(bus),foot=streetBusStandingPoint(bus,door);
   assert.equal(door.side,1);assert.ok(bus.stopped);
   const right=(p)=>(p.x-bus.x)*(-Math.sin(bus.angle))+(p.y-bus.y)*Math.cos(bus.angle);
   assert.ok(right({x:door.thresholdX,y:door.thresholdY})>0&&right(foot)>0);
   for(const angle of [0,Math.PI,Math.PI/2,-Math.PI/2]){
    const {context,project,labels,drawn}=plot();
    camera(angle,bus.x,bus.y,840,560,1,420-bus.x,280-bus.y,true).apply(context);
    const expectedFoot=project(foot.x,foot.y),expectedThreshold=project(door.thresholdX,door.thresholdY);
    drawTraffic(context,[bus],t);
    const line=drawn.filter(x=>x.color==='#fbcd76'&&x.width===2.6);
    assert.equal(line.length,1);
    approx(line[0].path[0],expectedThreshold);approx(line[0].path[1],expectedFoot);
    assert.equal(labels.length,1);
    approx(labels[0].ank,expectedFoot);
    assert.equal(labels[0].content,bus.alightOnly?'下车侧':'车门侧');
    const aperture=drawn.filter(x=>x.color==='#f9dfab');
    assert.equal(aperture.length,vehiclePose(bus.angle,angle).ca>=0?1:0,
     'do not draw an aperture on the visible left flank when right is the far side');
   }
  }
 }
});
