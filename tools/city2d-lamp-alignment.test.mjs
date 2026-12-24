import test from 'node:test';
import assert from 'node:assert/strict';
import {automobile,beams,models,transitVehicle,transitSize} from '../site/city2d-vehicles.js';
import {groundPitch} from '../site/city2d-projection.js';
import {beamFootprint} from '../site/city2d-vehicle-lights.js';

// Capture the actual projected Canvas path coordinates, including the world
// camera, vehicle shell's upright transform and height projection.
function traceCanvas(orbit=0,flatOrbit=false){
 let a=1,b=0,c=0,d=1,e=0,f=0,path=[];
 const stack=[],fills=[],strokes=[],radial=[];
 const api={orbit,flatOrbit,fillStyle:'',strokeStyle:'',
  save(){stack.push({m:[a,b,c,d,e,f],fillStyle:this.fillStyle,strokeStyle:this.strokeStyle})},
  restore(){const old=stack.pop();[a,b,c,d,e,f]=old.m;this.fillStyle=old.fillStyle;this.strokeStyle=old.strokeStyle},
  translate(x,y){e+=a*x+c*y;f+=b*x+d*y},
  scale(x,y){a*=x;b*=x;c*=y;d*=y},
  rotate(theta){const cs=Math.cos(theta),sn=Math.sin(theta);[a,b,c,d]=[a*cs+c*sn,b*cs+d*sn,c*cs-a*sn,d*cs-b*sn]},
  beginPath(){path=[]},moveTo(x,y){this.lineTo(x,y)},lineTo(x,y){path.push([a*x+c*y+e,b*x+d*y+f])},closePath(){},
  fill(){fills.push({paint:this.fillStyle,points:[...path]})},stroke(){strokes.push({paint:this.strokeStyle,points:[...path]})},
  createLinearGradient(){return {addColorStop(){}}},createRadialGradient(x,y){
   const entry={point:[a*x+c*y+e,b*x+d*y+f],color:null};radial.push(entry);
   return {addColorStop(n,color){if(n===0)entry.color=color}}
  }
 };
 const ctx=new Proxy(api,{get(o,k){return o[k]??(()=>{})}});
 if(orbit){ctx.scale(1,flatOrbit?1:groundPitch);ctx.rotate(orbit)}
 return {ctx,fills,strokes,radial};
}
const center=points=>[points.reduce((n,p)=>n+p[0],0)/points.length,points.reduce((n,p)=>n+p[1],0)/points.length];
function assertMounts(beam,lenses,detail){
 assert.equal(beam.length,2,detail+' two beams');assert.equal(lenses.length,2,detail+' two lenses');
 for(const [i,polygon] of beam.entries()){
  assert.equal(polygon.points.length,4,detail+' trapezoid');
  const near=center([polygon.points[0],polygon.points.at(-1)]),lens=center(lenses[i].points);
  assert.ok(Math.hypot(near[0]-lens[0],near[1]-lens[1])<1e-6,`${detail} lamp ${i} projected beam source ${near.join(',')} lens ${lens.join(',')}`);
 }
}
test('road car light beams begin at the two visible headlamp lenses, across yaw and camera modes',()=>{
 for(const style of ['compact','sedan','suv','wagon','van','truck','v-sun','v-box']){
  if(!models[style])continue;
  for(const orbit of [0,Math.PI/8,Math.PI/2])for(const view of [Math.PI/8,Math.PI/4,Math.PI/2,Math.PI*3/4,Math.PI*7/8]){
   const heading=view-orbit;
   for(const mode of ['low','high']){
    const car=traceCanvas(orbit),cone=traceCanvas(orbit);
    automobile(car.ctx,100,250,heading,'#2468b6',false,style,{beam:mode});
    beams(cone.ctx,100,250,heading,style,mode);
    assertMounts(cone.fills,car.fills.filter(p=>p.paint==='#ffffeb'),`${style}, ${view}, ${orbit}, ${mode}`);
   // The illuminated roadway's far edge must not be displaced by the lens correction.
   const footprint=beamFootprint(mode,...models[style]);
   const origin=[Math.cos(orbit)*100-Math.sin(orbit)*250,(Math.sin(orbit)*100+Math.cos(orbit)*250)*(orbit?groundPitch:1)];
   const expected=(u,v)=>[origin[0]+u*Math.cos(view)-v*Math.sin(view),origin[1]+(u*Math.sin(view)+v*Math.cos(view))*(orbit?groundPitch:1)];
   for(const [i,polygon] of cone.fills.entries())for(const [j,sign] of [[1,-1],[2,1]]){
    const p=expected(footprint.end,(i===0?-1:1)*footprint.far+sign*footprint.spread);
    assert.ok(Math.hypot(p[0]-polygon.points[j][0],p[1]-polygon.points[j][1])<1e-6);
   }
   }
  }
 }
});
test('highway and public road buses share their own model headlamp projection',()=>{
 for(const heading of [Math.PI/4,Math.PI/2,3*Math.PI/4]){
  const car=traceCanvas(),cone=traceCanvas();
  automobile(car.ctx,0,0,heading,'#2468b6',false,'sedan',{beam:'low',pitch:groundPitch});
  beams(cone.ctx,0,0,heading,'sedan','low',groundPitch);
  assertMounts(cone.fills,car.fills.filter(p=>p.paint==='#ffffeb'),'highway');
  for(const mode of ['公交','大巴'])for(const orbit of [0,Math.PI/8]){
   const bus=traceCanvas(orbit),light=traceCanvas(orbit),[l,w]=transitSize[mode];
   transitVehicle(bus.ctx,100,250,heading-orbit,mode,'#317865',0,{lowBeam:true});
   beams(light.ctx,100,250,heading-orbit,[l/2,w/2],'low');
   assertMounts(light.fills,bus.strokes.filter(p=>p.paint==='#fffff2').slice(-2),`${mode}, ${heading}, ${orbit}`);
  }
 }
});

test('projected tail and reversing glow centers stay on their painted lenses',()=>{
 for(const style of ['compact','sedan','suv','van'])for(const orbit of [0,Math.PI/8,Math.PI/2]){
  const car=traceCanvas(orbit);
  automobile(car.ctx,30,80,-Math.PI/2-orbit,'#2468b6',true,style,{beam:'low',reversing:true});
  for(const [glowColor,lensColor] of [['#ff661cb0','#ffbb5b'],['#ffffffe0','#fff']]){
   const glows=car.radial.filter(g=>g.color===glowColor),lenses=car.fills.filter(f=>f.paint===lensColor);
   assert.equal(glows.length,2);assert.equal(lenses.length,2);
   glows.forEach((g,i)=>{const p=center(lenses[i].points);assert.ok(Math.hypot(g.point[0]-p[0],g.point[1]-p[1])<1e-6)});
  }
 }
});
