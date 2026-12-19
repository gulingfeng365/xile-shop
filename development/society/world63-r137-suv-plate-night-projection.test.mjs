import {readFileSync} from 'node:fs';
import {fleetPlate} from '../../site/city2d-fleet.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {automobile as baseline} from '../../site/city2d-vehicles.js';
const vehicleUrl=new URL('../../site/city2d-vehicles.js',import.meta.url);
let vsrc=readFileSync(vehicleUrl,'utf8');
const substitutions=[
 ['export function paintVehiclePlate(ctx,p,end,l,w,h,value){',
  'export function paintVehiclePlate(ctx,p,end,l,w,h,value,bumper=false){'],
 ['const u=end*(l+.4),v=Math.min(12,w-5),z=h-7;',
  'const u=end*(l+.4),v=Math.min(12,w-5),z=bumper?6.7:h-7;'],
 ['if(movement.plate)paintVehiclePlate(ctx,p,end,l,w,h,movement.plate);',
  "if(movement.plate)paintVehiclePlate(ctx,p,end,l,w,h,movement.plate,style==='suv'&&end<0);"]
];
for(const [a,b] of substitutions){assert.equal(vsrc.split(a).length,2);vsrc=vsrc.replace(a,b)}
vsrc=vsrc.replace(/from '\.\/([^']+)'/g,(_,path)=>"from '"+new URL(path,vehicleUrl).href+"'");
const {automobile:candidate}=await import('data:text/javascript;base64,'+Buffer.from(vsrc).toString('base64'));
const plate=fleetPlate(0,41);
const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const night=src.match(/ctx\.globalAlpha=nightMix;ctx\.fillStyle='#([\da-f]{8})';ctx\.fillRect\(cam\.left/)[1];
const overlay=[0,2,4,6].map(i=>parseInt(night.slice(i,i+2),16));
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const linear=q=>q<=.04045?q/12.92:((q+.055)/1.055)**2.4;
const lum=(a)=>[.2126,.7152,.0722].reduce((s,v,i)=>s+v*linear(a[i]/255),0);
const blend=(a,m)=>a.map((v,i)=>v*(1-m*overlay[3]/255)+overlay[i]*m*overlay[3]/255);
function ratio(ink,background,night){
 const a=lum(blend(rgb(ink),night)),b=lum(blend(rgb(background),night));
 return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
}
function contains(path,x,y){
 let hit=false;for(let i=0,j=path.length-1;i<path.length;j=i++){
  const [a,b]=path[i],[c,d]=path[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit
 }return hit
}
function measure(draw,{a,orbit=0,style='suv',beam='off',h=640,zoom=1,show=plate}){
 const operations=[],txt=[];let path=[],fillStyle,observed,plateIndex=-1;
 const noop=()=>{},g=()=>({addColorStop:noop});
 const ctx={orbit,flatOrbit:false,save:noop,restore:noop,translate:noop,rotate:noop,scale:noop,closePath:noop,stroke:noop,
  beginPath(){path=[]},lineTo(x,y){path.push([x,y])},moveTo(x,y){path.push([x,y])},
  bezierCurveTo(a,b,c,d,e,f){const [x,y]=path.at(-1)??[a,b];for(let i=1;i<=12;i++){
   const u=i/12,n=1-u;path.push([x*n**3+3*a*u*n*n+3*c*u*u*n+e*u**3,y*n**3+3*b*u*n*n+3*d*u*u*n+f*u**3])}},
  arc(){},createRadialGradient:g,createLinearGradient:g,fillRect(){},
  fill(){operations.push({path:[...path],fillStyle});if(fillStyle==='#235998'){observed=fillStyle;plateIndex=operations.length-1}},
  fillText(s,x,y,w){if(s===plate)txt.push({s,x,y,w,color:fillStyle,font:this.font})},
  set fillStyle(v){fillStyle=v},get fillStyle(){return fillStyle}
 };
 draw(ctx,0,0,a-orbit,'#416c9c',false,style,{plate:show,beam,pitch:.54,time:0});
 const t=txt[0];if(!t)return {absent:true};
 const fit=Math.max(Math.min(2.15,Math.max(320/840,h/560,.93))*zoom,Math.max(320/1280,h/960));
 const colors=Array.from({length:13},(_,i)=>{
  const q=t.x+(i-6)*t.w/13;
  return operations.slice(plateIndex+1).filter(op=>typeof op.fillStyle==='string'&&contains(op.path,q,t.y)).at(-1)?.fillStyle??null;
 });
 const covering=operations.slice(plateIndex+1).filter(op=>typeof op.fillStyle==='string'&&contains(op.path,t.x,t.y)).map(p=>p.fillStyle);
 return {width:+(t.w*fit).toFixed(2),font:+(6*fit).toFixed(2),covered:colors.filter(Boolean).length,covering,colors,
  contrastDay:+ratio(t.color,observed,0).toFixed(2),contrastNight:+ratio(t.color,observed,1).toFixed(2),text:t.s};
}
const cases=[];
for(const angle of [-.5,-.44,-.38,-.32,-.26,-.20,-.12])for(const h of [640,1120])for(const zoom of [.68,1]){
 const f={a:angle*Math.PI,orbit:angle>-.45?.15:0,h,zoom};
 cases.push({angle,h,zoom,old:measure(baseline,f),next:measure(candidate,f)});
}
const controls={front:[measure(baseline,{a:Math.PI/2}),measure(candidate,{a:Math.PI/2})],
 sedan:[measure(baseline,{a:-Math.PI/2,style:'sedan'}),measure(candidate,{a:-Math.PI/2,style:'sedan'})],
 noPlate:measure(candidate,{a:-Math.PI/2,show:''}),side:measure(candidate,{a:0})};
test('rear SUV spare no longer overpaints the ordinary plate centerline in tested projections',()=>{
 assert.equal(cases.length,28);
 for(const m of cases){
  assert.equal(m.old.text,plate);assert.equal(m.next.text,plate);
  assert.ok(m.old.covered>=7);assert.equal(m.next.covered,0);
  assert.equal(m.next.width,m.old.width);
 }
 assert.deepEqual(controls.front[0],controls.front[1]);
 assert.deepEqual(controls.sedan[0],controls.sedan[1]);
 assert.deepEqual(controls.noPlate,{absent:true});
 assert.deepEqual(controls.side,{absent:true});
});
test('exact night wash lowers available contrast and mini viewport compresses existing text',t=>{
 const rear=cases.filter(m=>m.angle===-.5&&m.h===640);
 assert.deepEqual(rear.map(m=>[m.zoom,m.next.width,m.next.font]),[[.68,17.87,4.66],[1,26.29,6.86]]);
 assert.equal(rear[1].next.contrastDay,6.98);
 assert.equal(rear[1].next.contrastNight,2.99);
 t.diagnostic('Ideal material contrast of #fffdf5 on #235998 before/after exact maximum night wash; no local lights, raster text or Android readability claim.');
});
