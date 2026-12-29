// Independent private-space measurements on decoded floor geometry.
// Keep common circulation out of the per-unit totals. A second storey in
// a detached house extends the same dwelling without issuing a second key.
import {metre} from '../../../site/city2d-grid.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {newHousingClearPlanningPolicy as limits} from '../xl-map-02-c-new-housing-clear-qualification.mjs';

const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const m2=metre*metre;
const area=([,,w,h])=>w*h;
const inside=([x,y,w,h],[a,b,c,d])=>x>=a&&y>=b&&x+w<=a+c&&y+h<=b+d;
const overlap=([x,y,w,h],[a,b,c,d])=>x<a+c&&a<x+w&&y<b+d&&b<y+h;
const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
const newArea=()=>({usableM2:0,freeM2:0,walkableM2:0});

// Split at every obstacle and property boundary. Flood only through shared
// edges of positive length. A sealed pocket or a diagonal corner contact
// contributes no accessible area, even if a global area subtraction passes.
function flood(spec,plan,level,flats,solids){
  const radius=8,hi=[spec.frontage-radius,spec.depth-radius];
  const blocked=solids.map(([x,y,w,h])=>[x-radius,y-radius,w+2*radius,h+2*radius]);
  function axis(k){
    const edges=[radius,hi[k]];
    for(const b of blocked)edges.push(b[k],b[k]+b[k+2]);
    for(const {rect:b} of flats)edges.push(b[k],b[k]+b[k+2]);
    return [...new Set(edges)].filter(n=>n>=radius&&n<=hi[k]).sort((a,b)=>a-b);
  }
  const xs=axis(0),ys=axis(1),w=xs.length-1,h=ys.length-1;
  const grid=new Int8Array(w*h),zones=new Int8Array(w*h);
  function paint(dst,[x,y,a,b],value){
    const i=xs.indexOf(Math.max(radius,x)),end=xs.indexOf(Math.min(hi[0],x+a));
    const j=ys.indexOf(Math.max(radius,y)),bottom=ys.indexOf(Math.min(hi[1],y+b));
    for(let k=j;k<bottom;k++)dst.fill(value,k*w+i,k*w+end);
  }
  for(const rect of blocked)paint(grid,rect,-1);
  flats.forEach(({rect},i)=>paint(zones,rect,i+1));
  function index([u,v]){
    const x=xs.findIndex(q=>q>u)-1,y=ys.findIndex(q=>q>v)-1;
    check(x>=0&&x<w&&y>=0&&y<h&&!blocked.some(b=>inside([u,v,0,0],b)),
      'inaccessible dwelling point');
    return y*w+x;
  }
  const todo=[];
  function visit(k){if(grid[k]===0){grid[k]=1;todo.push(k)}}
  visit(index(level===1?plan.entry:plan.core));
  let sum=0;
  const perFlat=flats.map(()=>0);
  for(let i=0;i<todo.length;i++){
    const k=todo[i],x=k%w,y=(k-x)/w,n=(xs[x+1]-xs[x])*(ys[y+1]-ys[y]);
    sum+=n;
    if(zones[k])perFlat[zones[k]-1]+=n;
    if(x>0)visit(k-1);
    if(x<w-1)visit(k+1);
    if(y>0)visit(k-w);
    if(y<h-1)visit(k+w);
  }
  check(!grid.includes(0)&&same(sum/m2,plan.walkableM2),'unreachable floor area');
  for(const point of [plan.core,plan.auxCore,...plan.rooms.map(t=>t.point),...plan.units.map(t=>t.entry)])
    if(point)check(grid[index(point)]===1,'isolated private room');
  // Keep an interior target for every distinct usable bed. Checking only the
  // centre of the bedroom could pass with one of two beds against a wall.
  const bedside=([x,y,a,b],zone)=>{
    for(const k of todo){
      if(zones[k]!==zone)continue;
      const i=k%w,j=(k-i)/w;
      const u=Math.max(xs[i]+0.5,Math.min(xs[i+1]-0.5,x+a/2));
      const v=Math.max(ys[j]+0.5,Math.min(ys[j+1]-0.5,y+b/2));
      if(Math.hypot(Math.max(0,x-u,u-x-a),Math.max(0,y-v,v-y-b))<=metre)return [u,v];
    }
    throw Error('no private bedside access');
  };
  return {perFlat,bedside};
}

export function inspectDwelling(spec,decode=housingFloor){
  check(metre===24&&spec.kind==='housing'&&Number.isSafeInteger(spec.levels)&&spec.levels>0&&
    Number.isInteger(spec.grade)&&spec.grade>=0&&spec.grade<6&&
    Number.isInteger(spec.householdSize)&&spec.householdSize>0&&spec.householdSize<=4&&
    spec.bedsPerUnit>=spec.householdSize,'invalid housing cohort');
  const totals=newArea(),names=new Set(),units=[];
  const envelope=[0,0,spec.frontage,spec.depth];
  const minimum=limits.singleHouseholdMinimumClearM2+(spec.bedsPerUnit-1)*limits.additionalBedClearM2;
  let landing;
  for(let level=1;level<=spec.levels;level++){
    const plan=decode(spec,level);
    if(level===1)landing=plan.core;
    if(spec.levels>1)check(landing&&landing.every((v,i)=>plan.core[i]===v),'misaligned stairs');
    const solids=[...plan.walls,...plan.fixtures.map(t=>t.rect)];
    for(const [i,b] of solids.entries())check(inside(b,envelope)&&!solids.some((q,j)=>i<j&&overlap(b,q)),
      'overlapping residential fixtures');
    const primary=plan.units.map(({floor,room,slot,rect})=>{
      const label=spec.unnumbered?null:String(level)+'0'+slot;
      check(floor===level&&Number.isInteger(slot)&&slot>=1&&slot<=4&&room===label&&
        !names.has(room)&&inside(rect,envelope),'invalid or duplicate dwelling address');
      names.add(room);
      return {floor,room,slot,rect,...newArea(),beds:0,bedside:[]};
    });
    const duplex=spec.type==='detached'&&level===2;
    if(duplex)check(!primary.length&&units.length===1,'duplex issued a duplicate home');
    const flats=duplex?units:primary;
    const {perFlat,bedside}=flood(spec,plan,level,flats,solids);
    for(const [i,u] of flats.entries()){
      const {rect}=u;
      check(!flats.some(v=>u!==v&&overlap(rect,v.rect)),'shared private footprint');
      let free=area(rect);
      for(const b of solids)if(overlap(b,rect)){
        check(inside(b,rect),'fixture straddles private wall');
        free-=area(b);
      }
      u.freeM2+=free/m2;
      u.walkableM2+=perFlat[i]/m2;
    }
    let usable=0;
    for(const q of plan.rooms)if(!q.common){
      const u=flats.find(f=>f.room===q.unit);
      check(u&&u.slot===q.slot&&inside(q.rect,u.rect),'unbound private room');
      u.usableM2+=area(q.rect)/m2;
      usable+=area(q.rect);
    }
    for(const q of plan.fixtures)if(q.kind==='bed'){
      const i=flats.findIndex(f=>f.room===q.unit),u=flats[i];
      check(u&&u.slot===q.slot&&inside(q.rect,u.rect)&&q.rect[2]===52&&q.rect[3]===68,
        'unbound or undersized bed');
      u.beds++;
      u.bedside.push({level,point:bedside(q.rect,i+1)});
    }
    const free=area(envelope)-solids.reduce((n,r)=>n+area(r),0);
    check(same(usable/m2,plan.usableM2)&&same(free/m2,plan.freeM2),'inconsistent floor areas');
    for(const key of Object.keys(totals))totals[key]+=plan[key];
    units.push(...primary);
  }
  check(units.length===spec.units&&units.length*spec.bedsPerUnit===spec.people&&
    Object.keys(totals).every(k=>same(totals[k],spec[k]))&&same(area(envelope)/m2,spec.footprintM2)&&
    same(area(envelope)*spec.levels/m2,spec.grossM2),'inconsistent dwelling supply');
  for(const u of units)check(u.beds===spec.bedsPerUnit&&same(u.usableM2,spec.unitM2)&&
    u.usableM2>=minimum&&u.walkableM2>0&&u.walkableM2<=u.freeM2,'insufficient private dwelling space');
  const privateAreas=newArea();
  for(const key of Object.keys(privateAreas)){
    privateAreas[key]=units.reduce((s,u)=>s+u[key],0);
    check(privateAreas[key]<=totals[key]+1e-7,'overallocated private floor');
  }
  return {units,privateAreas,totals};
}
