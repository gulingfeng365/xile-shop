// CITY_NATIONAL=1 node links/rail-slots.mjs
// Conservative timetable audit in metres and motion seconds. This reads
// the actual alignment, cab/coach pitches, station dwell and dispatch calls.
// It treats every crossing as level even when a bridge could separate it.
import assert from 'node:assert/strict';
import {metre} from '../../../../site/city2d-grid.js';
import {consist} from '../../../../site/city2d-terminal.js';
import {railAxes,connections} from '../../../../site/city2d-hubs.js';
import {trackSpacing,runningPoint} from '../../../../site/city2d-alignment.js';
import {railRunProfile,railPosition} from '../../../../site/city2d-rail-time.js';
import {railCall,railSites,railOptions} from '../../../../site/city2d-rebuild-link-rail.js';

const period=1200;
const front=consist.pitch/(2*metre),tail=(consist.cars-.5)*consist.pitch/metre;
const offset=trackSpacing/(2*metre),halfWidth=consist.width/(2*metre);
const block=32,epsilon=1e-5;
const mod=(a,n)=>a-n*Math.floor(a/n);
const stamp=(service,dir)=>service+(dir===1?'/A':'/B');

function slots(leg){
  // Warm-cycle sampling also covers starts before time zero, which are
  // intentionally absent from the live feed. Never round a regular gap.
  const out=[];
  const cycle=period*1000;
  let t=cycle-40000;
  let dwell;
  while(t<2*cycle){
    const r=railCall(leg,t);
    assert.ok(r&&r.departMs>t&&r.arriveMs-r.departMs===leg.travelMs);
    const next=railCall(leg,t+cycle);
    assert.equal(next.departMs,r.departMs+cycle);
    assert.equal(r.departMs-r.dockMs,r.clearMs-r.arriveMs);
    dwell=(r.departMs-r.dockMs)/1000;
    assert.equal(dwell,30);
    if(r.departMs>=2*cycle)break;
    if(r.departMs>=cycle)out.push(mod(r.departMs/1000,period));
    t=r.departMs;
  }
  assert.equal(out.length,leg.mode==='rail'?1:leg.service==='G102'?3:4);
  return {times:out,dwell};
}

// Exact inverse of the constant-acceleration / cruise / brake profile.
// An occupied longitudinal interval includes the full 30-second calls.
function occupancy(leg,dwell){
  const {distance,peak,up,down,duration,seconds}=railRunProfile(leg.km,leg.mode==='rail');
  assert.equal(seconds*1000,leg.travelMs);
  const at=x=>{
    if(x<=0)return -dwell;
    if(x>=distance)return seconds+dwell;
    const t=x<peak*up/2?Math.sqrt(2*x*up/peak):
      distance-x<peak*down/2?duration-Math.sqrt(2*(distance-x)*down/peak):x/peak+up/2;
    return t*seconds/duration;
  };
  const mode=leg.mode==='rail'?'普通铁路':'高铁';
  for(let k=1;k<100;k++){
    const got=at(distance*k/100);
    assert.ok(Math.abs(railPosition({km:leg.km,mode},got/seconds)-k/100)<1e-10);
  }
  return (lo,hi)=>[at(lo-front-epsilon),at(hi+tail+epsilon)];
}

// makeAlignment is made of equal steps along its chord. Recover each
// individual step using the public tangent and the exact chord projection.
// Every actual car centre and every possible yaw between neighbouring
// steps is included, including the tail beyond a terminal origin.
function pieces(axis,dir){
  const n=Math.ceil(axis.chord/240),step=axis.chord/n;
  const ux=(axis.endX-axis.x)/axis.chord,uy=(axis.endY-axis.y)/axis.chord;
  const L=axis.length/metre,rows=[];
  let s=0;
  for(let i=0;i<n;i++){
    const a=runningPoint(axis,s+.001,dir);
    const ds=step/(ux*a.dx+uy*a.dy);
    assert.ok(ds>=step-epsilon&&ds<step*2);
    const z=runningPoint(axis,s+ds-.001,dir);
    assert.ok(Math.hypot(z.dx-a.dx,z.dy-a.dy)<1e-7,'missed alignment corner');
    const lo=dir===1?s/metre:L-(s+ds)/metre;
    const hi=dir===1?(s+ds)/metre:L-s/metre;
    const d=dir===1?-.001:ds-.001;
    const x=(a.x+d*a.dx)/metre,y=(a.y+d*a.dy)/metre;
    rows.push({x,y,lo,hi,dx:dir*a.dx,dy:dir*a.dy});
    s+=ds;
  }
  assert.ok(Math.abs(s-axis.length)<epsilon,'inexact arc length');
  if(dir<0)rows.reverse();
  const a=rows[0],b=rows.at(-1);
  a.x-=tail*a.dx;a.y-=tail*a.dy;a.lo=-tail;b.hi=L+front;

  // A point at longitudinal displacement u in a coach lies no farther
  // from the running line at projected chainage than
  // halfWidth + (abs(u) + trackOffset) * maximum tangent change.
  // Include another 0.5 m on both sides, even at joints and crossings.
  let excursion=0;
  for(let i=0;i<rows.length;i++){
    const a=rows[i];
    for(let j=i+1;j<rows.length&&rows[j].lo-a.hi<=front+epsilon;j++){
      const b=rows[j],change=Math.hypot(a.dx-b.dx,a.dy-b.dy);
      excursion=Math.max(excursion,change*(front+offset));
    }
  }
  const radius=halfWidth+excursion+.5+epsilon;
  assert.ok(radius<offset,'body clearance exceeds half the track spacing');
  const out=[];
  for(const r of rows){
    const count=Math.ceil((r.hi-r.lo)/11);
    for(let i=0;i<count;i++){
      const span=(r.hi-r.lo)/count,d=i*span;
      const x=r.x+d*r.dx,y=r.y+d*r.dy,u=x+span*r.dx,v=y+span*r.dy;
      out.push({lo:r.lo+d,hi:r.lo+d+span,x,y,u,v,radius});
    }
  }
  return {out,radius};
}

const cross=(dx,dy,ux,uy)=>dx*uy-dy*ux;
function nearest(p,x,y){
  const a=p.u-p.x,b=p.v-p.y;
  const f=Math.max(0,Math.min(1,((x-p.x)*a+(y-p.y)*b)/(a*a+b*b)));
  return Math.hypot(p.x+f*a-x,p.y+f*b-y);
}
function near(a,b){
  const d=a.radius+b.radius;
  if(Math.max(a.x,a.u)+d<Math.min(b.x,b.u)||Math.min(a.x,a.u)>Math.max(b.x,b.u)+d||
    Math.max(a.y,a.v)+d<Math.min(b.y,b.v)||Math.min(a.y,a.v)>Math.max(b.y,b.v)+d)return false;
  const dx=a.u-a.x,dy=a.v-a.y,ux=b.u-b.x,uy=b.v-b.y;
  const det=cross(dx,dy,ux,uy),vx=b.x-a.x,vy=b.y-a.y;
  if(Math.abs(det)>1e-10){
    const p=cross(vx,vy,ux,uy)/det,q=cross(vx,vy,dx,dy)/det;
    if(p>=0&&p<=1&&q>=0&&q<=1)return true;
  }
  return Math.min(nearest(a,b.x,b.y),nearest(a,b.u,b.v),nearest(b,a.x,a.y),nearest(b,a.u,a.v))<=d;
}

function directions(){
  return railSites.flatMap(site=>railOptions(site.siteId).map(leg=>{
    const route=connections.find(r=>r.name===leg.service);
    const axis=railAxes.find(a=>a.name===(route.alignment??route.name));
    const direction=leg.from===axis.from?1:-1;
    const {times,dwell}=slots({...leg,direction,axis:axis.name});
    return {axis,direction,times,name:stamp(leg.service,direction),occupied:occupancy(leg,dwell)};
  }));
}

function closest(lo,hi,deltas){
  let best=Infinity;
  for(const delta of deltas){
    const k=Math.floor(((lo+hi)/2-delta)/period);
    for(let n=k-1;n<=k+2;n++){
      const t=delta+n*period;
      if(t===0&&deltas.sameTrackService)continue;
      best=Math.min(best,Math.max(lo-t,t-hi));
    }
  }
  return best;
}
function gaps(a,b){
  const ds=Array.from(new Set(a.times.flatMap(x=>b.times.map(y=>y-x))));
  ds.sameTrackService=a===b;
  return ds;
}

// Resolve ambiguous 11 m enclosures recursively. A positive gap is a
// certified lower bound. A non-positive bound is reported for review,
// never passed off as a simulated crash or an incident in a user's game.
function split(a){
  const x=(a.x+a.u)/2,y=(a.y+a.v)/2,mid=(a.lo+a.hi)/2;
  return [{...a,u:x,v:y,hi:mid},{...a,x,y,lo:mid}];
}
function check(a,b,u,v,deltas,depth=0){
  if(!near(u,v))return Infinity;
  const [x,y]=a.occupied(u.lo,u.hi),[p,q]=b.occupied(v.lo,v.hi);
  const gap=closest(x-q,y-p,deltas);
  if(gap>=10||depth>=12)return gap;
  if(u.hi-u.lo>=v.hi-v.lo)return Math.min(...split(u).map(z=>check(a,b,z,v,deltas,depth+1)));
  return Math.min(...split(v).map(z=>check(a,b,u,z,deltas,depth+1)));
}
const cell=(x,y)=>Math.floor(x/block)*1e6+Math.floor(y/block);
export function auditRailSlots(){
  const rows=directions(),lookup=new Map(),windows=new Map();
  let radiusM=0,pairs=0;
  for(const a of rows){
    const {out,radius}=pieces(a.axis,a.direction);
    radiusM=Math.max(radiusM,radius);
    for(const b of rows.slice(0,rows.indexOf(a)+1))windows.set(a.name+' '+b.name,
      {a:a.name,b:b.name,deltas:gaps(a,b),gap:Infinity});
    for(const u of out){
      const x=(u.x+u.u)/2,y=(u.y+u.v)/2;
      const key=cell(x,y);
      if(!lookup.has(key))lookup.set(key,[]);
      lookup.get(key).push([a,u]);
      // Half each segment + both radii is < 16 m, so this 32 m
      // neighbourhood always includes every potentially touching pair.
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const tile=lookup.get(key+i*1e6+j);
        if(!tile)continue;
        for(const [b,v] of tile){
          if(!near(u,v))continue;
          const entry=windows.get(a.name+' '+b.name);
          const gap=check(a,b,u,v,entry.deltas);
          pairs++;
          if(gap<entry.gap)Object.assign(entry,{gap,headM:[u.lo,v.lo]});
        }
      }
    }
  }
  const crossings=Array.from(windows.values()).filter(w=>Number.isFinite(w.gap))
    .map(({deltas,...q})=>q).sort((a,b)=>a.gap-b.gap);
  return {directions:rows.length,periodS:period,services:rows.map(r=>[r.name,r.times]),
    allDepartures:rows.reduce((n,r)=>n+r.times.length,0),cars:consist.cars,
    lengthM:front+tail,widthM:2*halfWidth,radiusM,pairs,crossings};
}

if(import.meta.main){
  const report=auditRailSlots();
  console.log(JSON.stringify(report));
  if(report.crossings.some(r=>r.gap<6))process.exitCode=1;
}
