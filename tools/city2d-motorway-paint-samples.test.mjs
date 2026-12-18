import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {motorway,paintRoad,drive}=await import('../site/city2d-highway.js');
const {streetPoint}=await import('../site/city2d-nation.js');
const {seats}=await import('../site/city2d-nation-data.js');
const route=()=>motorway(...streetPoint(...seats[0].center),20,{surveyOnly:true});
const distance=1314900;
const vehicle={style:'v-silver',color:'#30363b',spin:0,beam:'off'};
const freshStamp=()=>({kind:'tree-stamp'});
function paint(q,{w,h,angle},time){
 const commands=[];
 const gradient=(name,...a)=>{commands.push([name,a]);return {
  addColorStop(...p){commands.push(['stop',p])}
 }};
 const ink=new Proxy({orbit:0,createLinearGradient:(...a)=>gradient('linear',...a),
  createRadialGradient:(...a)=>gradient('radial',...a)},{
  get(o,k){return k in o?o[k]:(...a)=>{commands.push([k,a])}},
  set(o,k,v){commands.push([k,v&&typeof v==='object'?'gradient':v]);o[k]=v;return true}
 });
 paintRoad(ink,q,w,h,1,angle,time,vehicle,freshStamp);
 return commands;
}

test('actual T0087 curved motorway: paint cache preserves every command and call-side pose',()=>{
 const q=route(),p=q.point(distance);
 assert.equal(p.edge.id,'T0087');
 assert.ok(Math.abs(q.point(distance-40).heading-q.point(distance+40).heading)>.02);
 const sampler=q.paintSampler();
 for(const d of [distance-40,distance,distance+40,q.steps[0].end+.5]){
  for(const offset of [-140,0,56,300])assert.deepEqual(sampler(d,offset),q.point(d,offset));
 }
 const w=q.point(distance);let diagonal=0;
 for(const [view,at,t] of [
  [{w:320,h:568,angle:0},distance,12000],
  [{w:568,h:320,angle:Math.PI/8},distance+99,12016],
  [{w:1280,h:800,angle:Math.PI/4},q.steps[0].end-24,12032]
 ]){
  q.at=at;q.side+=5;
  const expected=paint({...q,paintSampler:null},view,t);
  assert.deepEqual(paint(q,view,t),expected);
  diagonal+=expected.length;
 }
 assert.ok(diagonal>24000);
 assert.deepEqual(q.point(distance),w);
 const a=route(),b=route();a.at=b.at=distance;
 paint(a,{w:320,h:568,angle:0},12000);
 assert.deepEqual(drive(a,.016,true,.2,false,false,550,340),drive(b,.016,true,.2,false,false,550,340));
});
test('actual curved phone view reuses distance lookup only for one paint',()=>{
 const q=route();q.at=distance;
 const actualAtan=Math.atan2;
 let total=0;
 const view={w:320,h:568,angle:0};
 try{
  Math.atan2=(...a)=>{total++;return actualAtan(...a)};
  paint({...q,paintSampler:null},view,12000);const original=total;
  total=0;paint(q,view,12000);const bounded=total;
  total=0;paint(q,view,12000);const next=total;
  assert.ok(original>=6800&&bounded>130&&bounded<260,[original,bounded].join('/'));
  assert.equal(next,bounded);
  console.log({section:q.point(distance).edge.id,original,bounded,next});
 }finally{Math.atan2=actualAtan}
});
