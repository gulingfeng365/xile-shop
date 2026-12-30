import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {metre} from '../../../../site/city2d-grid.js';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const stable=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const box=([x,y],r)=>[x-r,y-r,2*r,2*r];
const origin=b=>b.lots.filter(l=>l.spec.kind==='housing'&&l.spec.use==='residential');
const matches=(l,p)=>{
 const {use}=l.spec;
 if(p==='shopping')return use==='retail';
 if(p==='education')return use==='education';
 if(p==='job-search')return use==='office'||use==='civic';
 if(p==='leisure')return ['retail','civic'].includes(use)&&/文化|图书|公园|体育|剧场|博物|展览|咖啡|书店|社区|休闲|影院|游乐|茶馆/.test(l.name);
 return false;
};
const closest=(list,p)=>list.reduce((a,l)=>Math.min(a,distance(l.point,p)),Infinity);
const mix=(id,s)=>{let n=id;for(const ch of s)n=Math.imul(n^ch.charCodeAt(0),16777619);return n>>>0};
const colors=['#426693','#b25b38','#5a7660','#814969','#95713f','#317979'];
const hair=[0,1,2,3,4];

// The national planner has settlement envelopes, not individual home
// assignments. Partition its anonymous ordinals once across all surveyed
// blocks in the same place. A viewer never determines a route or a home.
export function streetGeometry(district,position,original=null){
 if(!point(position)||!district?.blockSlot)throw Error('invalid sealed street observer');
 const ground=streetGround(district,original),known=new Map(),paths=new Map(),nearby=new Map();
 const radius=1500;
 const origins=places=>{
  const accepted=new Set(places.map(p=>p.id)),eligible=[];
  for(const block of district.around(box(position,radius))){
   const homes=origin(block).sort(stable),near=closest(homes,position);
   if(!homes.length||near>radius)continue;
   const slot=district.blockSlot(block);
   if(!slot||!accepted.has(slot.placeId))continue;
   const tileKey=block.i+'_'+block.j;
   const o={...slot,tileKey,partition:'public-only-v1'};
   known.set(o,{block,homes});
   eligible.push({o,near});
  }
  return eligible.sort((a,b)=>a.near-b.near||a.o.index-b.o.index).slice(0,6).map(e=>e.o);
 };
 function route(o,place,ordinal,win,allow,requiredVenue=null){
  const slot=known.get(o),intent=win?.intent;
  if(!slot||o.placeId!==place?.id||!Number.isSafeInteger(ordinal)||ordinal<=0||
    !['education','shopping','job-search','leisure'].includes(intent))return null;
  const seed=mix(ordinal,o.placeId),home=slot.homes[seed%slot.homes.length];
  // Avoid a viewport-dependent destination and avoid drawing a person
  // whose route is only possible by walking along a vehicle lane.
  if(!nearby.has(home.id)){
   const lots=district.around(box(home.point,2400)).flatMap(b=>b.lots)
    .filter(l=>l.settlementId===place.id&&l.spec.kind==='service'&&distance(home.point,l.point)<=2400)
    .sort((a,b)=>distance(a.point,home.point)-distance(b.point,home.point)||stable(a,b));
   nearby.set(home.id,lots);
  }
  const ends=nearby.get(home.id).filter(l=>matches(l,intent)).slice(0,3);
  if(!ends.length)return null;
  const target=ends[mix(seed,intent)%ends.length];
  // An authenticated shop-floor read may select its own existing journeys,
  // but it must never change which shop a model was already assigned. Reject
  // other deterministic targets BEFORE spending a bounded route attempt.
  if(requiredVenue!==null&&(intent!=='shopping'||target.id!==requiredVenue))return null;
  const key=home.id+'|'+target.id;
  if(!paths.has(key)){
   if(allow()!==true)return null;
   const path=ground.walk(home.point,target.point,{limit:512});
   const p=path?.points;
   let safe=Array.isArray(p)&&p.length>=4&&p.length<=64&&p.every(point)&&
    same(p[0],home.point)&&same(p[1],home.sidewalk)&&same(p.at(-2),target.sidewalk)&&same(p.at(-1),target.point);
   let length=0;
   for(let k=1;safe&&k<p.length;k++){
    const a=p[k-1],b=p[k];
    length+=distance(a,b);
    if(same(a,b)||!ground.clear(a,b)){safe=false;break}
    const blocks=district.around([Math.min(a[0],b[0])-8,Math.min(a[1],b[1])-8,
     Math.abs(b[0]-a[0])+16,Math.abs(b[1]-a[1])+16]);
    if(!blocks.length||blocks.some(t=>t.lots.some(l=>l.bays.some(r=>clip(r,a,b,8))))){safe=false;break}
    // The measured block's crossing apron is the existing explicitly
    // reserved footway extension through the 2.5m parking strip. Include
    // only those signed rectangles, never the entire strip or roadway.
    // Every segment must still avoid every individual parking bay above,
    // pass the ground collision proof, and be wholly covered. Only the two
    // door approaches may otherwise leave the marked pedestrian surface.
    if(k>1&&k<p.length-1&&!covered(a,b,blocks.flatMap(t=>[...t.walks,...t.crossings,...(t.aprons??[])])))safe=false;
   }
   paths.set(key,safe&&length>10&&Math.abs(path.distanceM*metre-length)<1e-5?p.map(x=>x.slice()):null);
  }
  const pathPoints=paths.get(key);
  if(!pathPoints)return null;
  return {pathPoints,originVenue:home.id,destinationVenue:target.id,destinationName:target.name,
   cosmetic:{color:colors[seed%colors.length],hair:hair[(seed>>>5)%hair.length]},
   routeProof:'verified-public-walk-no-car-lane-v1'};
 }
 return {samplingPolicy:'public-only-v1',routeBudget:'verified-segments-v1',origins,route,
  sampleLegal:p=>point(p)&&distance(position,p)<=radius&&ground.clear(p,p)};
}

// Require the entire centreline to be covered by a union of closed
// walkway or marked-crossing rectangles, including the seams between them.
export function covered(a,b,rects){
 const intervals=[];
 for(const r of rects){
  let lo=0,hi=1;
  for(let i=0;i<2;i++){
   const d=b[i]-a[i],left=r[i]-a[i],right=left+r[i+2];
   if(d===0){if(left>0||right<0)hi=-1;continue}
   lo=Math.max(lo,Math.min(left/d,right/d));hi=Math.min(hi,Math.max(left/d,right/d));
  }
  if(lo<=hi)intervals.push([lo,hi]);
 }
 let end=0;
 for(const [lo,hi] of intervals.sort((x,y)=>x[0]-y[0])){
  if(lo>end+1e-10)return false;
  if(hi>=1)return true;
  end=Math.max(end,hi);
 }
 return false;
}
