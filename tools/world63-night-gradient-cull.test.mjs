// CITY_NATIONAL=1 node tools/world63-night-gradient-cull.test.mjs BASELINE_CITY2D_JS
// Same real map, exact original camera and night draw pass; only record Canvas calls.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const g=await import('../site/city2d-region.js');
const w=(await import('../site/city2d-roam.js')).expand(g.region(g.simulate(0)),0,()=>{});
const {camera}=await import('../site/city2d-orbit.js');
const grid=await import('../site/city2d-grid.js');
const street=await import('../site/city2d-streets.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {screenLift}=await import('../site/city2d-projection.js');
const old=readFileSync(process.argv[2],'utf8');
const next=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const lens=old.match(/  const \{w,h,d\}=size,base=[\s\S]*?(?=\n  faces=\[\];)/)[0];
const mkCam=Function('x','y','yawAngleInput','size','world','camera','coreX','coreY',[
 'let cam;const angle=()=>yawAngleInput,indoor=()=>false,flatTrainCabin=()=>false,$=()=>({}),canvas={dataset:{}};',
 'const world63OwnerPlay=true,drivingLook={sample:()=>[0,0]},car=false,scene=null,roadTrip=false,drawingLandscape=false,yaw=yawAngleInput,perspective=false,hop=0,t=25,heading=0,throttle=0,zoom=1;',
 'const clamp=(n,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,n));',lens,'return cam;'].join('\n'));
function painter(s){
 const block=s.match(/  if\(!indoor\(\)&&nightMix>0\)\{[\s\S]*?(?=\n  canvas.dataset.speech)/)?.[0];
 return Function('ctx','cam','blocks','yawAngle','streetLightPoints','screenLift','nightMix','const indoor=()=>false,towerExtent=lot=>lot.h;'+block);
}
const before=painter(old),after=painter(next);
function paint(candidate,cam,blocks,yaw,shadow=0,night=1){
 const trace=[],ctx={filter:'none',shadowBlur:shadow,shadowOffsetX:0,shadowOffsetY:0,save(){},restore(){},
  fillRect(...a){if(this.fillStyle&&typeof this.fillStyle==='object')
    trace.push([this.fillStyle.x,this.fillStyle.y,this.fillStyle.radius,this.fillStyle.stops,...a]);},
  createRadialGradient(x,y,r0,x1,y1,r){return{x,y,radius:r,stops:[],addColorStop(i,c){this.stops.push([i,c])}}}};
 candidate(ctx,cam,blocks,yaw,street.streetLightPoints,screenLift,night);
 return trace;
}
const rows=[];
for(const [wCss,hCss] of [[390,520],[1280,720]])for(const yaw of [0,Math.PI/4,Math.PI])for(const side of [-4,4]){
 const x=7894320+side,y=8349060;
 assert.ok(!blocker('street',x,y,w,true)&&street.pedestrianRoadPlace(w.at(x,y),x,y)!=='road');
 assert.equal(w.at(x,y).key,side<0?241552481:241552482);
 const cam=mkCam(x,y,yaw,{w:wCss,h:hCss,d:1},w,camera,grid.coreX,grid.coreY);
 const blocks=[];
 for(let j=g.row(Math.max(w.top,cam.top));j<=g.row(cam.bottom)&&j<grid.deep;j++)
 for(let i=g.column(Math.max(0,cam.left));i<=g.column(cam.right)&&i<grid.across;i++){
  const b=w.at(i*g.width,g.originY(j));if(b)blocks.push(b);
 }
 const a=paint(before,cam,blocks,yaw),b=paint(after,cam,blocks,yaw);
 const visible=([x,y,r])=>x+r>=cam.left&&x-r<=cam.right&&y+r>=cam.top&&y-r<=cam.bottom;
 assert.ok(b.length<a.length);
 assert.deepEqual(a.filter(visible),b.filter(visible));
 assert.deepEqual(paint(before,cam,blocks,yaw,5),paint(after,cam,blocks,yaw,5));
 assert.deepEqual(paint(before,cam,blocks,yaw,0,0),paint(after,cam,blocks,yaw,0,0));
 rows.push([wCss,hCss,yaw,w.at(x,y).key,a.length,b.length,a.filter(visible).length]);
}
assert.deepEqual(rows.slice(0,2).map(r=>r.slice(-3)),[[82,12,11],[82,13,11]]);
assert.deepEqual([rows.reduce((n,r)=>n+r[4],0),rows.reduce((n,r)=>n+r[5],0)],[728,232]);
console.log(JSON.stringify(rows));
