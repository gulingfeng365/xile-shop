import {bridgePoint} from './city2d-boulevard.js';
import {tramBridgeBranch} from './city2d-corridors.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const mix=(a,b,f)=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,lift:a.lift+(b.lift-a.lift)*f});
const groundClear=(a,b,walkable,blocked)=>{
 const count=Math.max(1,Math.ceil(distance(a,b)/2));
 for(let k=0;k<=count;k++){const p=mix(a,b,k/count);if(!walkable(p.x,p.y))return false}
 return !blocked(a.x,a.y,b.x,b.y)
};

// Physical branch route: the first few units are normal surface steps
// from the player's real location, not a jump to the stairs.
export function tramBridgeRun(tile,position,dir,walkable,blocked){
 const branch=tramBridgeBranch(tile);
 if(!branch||!position||![position.x,position.y].every(Number.isFinite)||![1,-1].includes(dir))return null;
 const points=branch.points.slice(),foot=dir===1?points[0]:points.at(-1),start={...position,lift:0};
 if(distance(start,foot)>=29||!groundClear(start,foot,walkable,blocked))return null;
 if(distance(start,foot)>.001){if(dir===1)points.unshift(start);else points.push(start)}
 let span=0;
 const segments=points.slice(1).map((b,k)=>{
  const a=points[k],length=distance(a,b);
  const node={a,b,start:span,end:span+length};
  span+=length;return node
 });
 return {segments,span};
}

export function advanceTramBridge(run,f,dir,dt,running,pace,walkable,blocked){
 const at=s=>{
  const q=run.segments.find(q=>s<=q.end)||run.segments.at(-1);
  return mix(q.a,q.b,(s-q.start)/(q.end-q.start))
 };
 const start=f*run.span,step=(Number.isFinite(pace)&&pace>0?pace:running?300:180)*dt;
 const goal=Math.max(0,Math.min(run.span,start+dir*step)),n=Math.max(1,Math.ceil(Math.abs(goal-start)/2));
 let s=start,p=at(start);
 for(let k=1;k<=n;k++){
  const next=start+(goal-start)*k/n,q=at(next);
  // High deck is on a separate level. The station-side stairs descend
  // into the real sidewalk; don't walk through a body or occupied landing.
  if(Math.min(p.lift,q.lift)<8&&!groundClear(p,q,walkable,blocked))
   return {...p,f:s/run.span,done:false,blocked:true};
  s=next;p=q
 }
 return {...p,f:s/run.span,done:s===0||s===run.span,blocked:false};
}
export function footbridgeRoute(tile,from,to,{walkable,connection}){
 if(!tile?.avenue?.bridge||!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite))return null;
 const north=bridgePoint(tile,0),south=bridgePoint(tile,1);
 const begin=from.y<=north.y+1&&to.y>=south.y-1?0:
  from.y>=south.y-1&&to.y<=north.y+1?1:null;
 if(begin===null)return null;
 const entry=begin?south:north,exit=begin?north:south;
 const n=tile.stops?.['skyN-'+tile.key],s=tile.stops?.['skyS-'+tile.key];
 if(!n||!s||distance(north,{x:n[0],y:n[1]})>.01||distance(south,{x:s[0],y:s[1]})>.01||
    distance(from,entry)>500||distance(exit,to)>500||
    !walkable(entry.x,entry.y)||!walkable(exit.x,exit.y))return null;
 if(![connection(from,entry),connection(exit,to)].every(n=>Number.isFinite(n)&&n>=0&&n<=1000))return null;
 return {tile,entry,exit,begin,dir:begin?-1:1};
}
export function footbridgeEntryReady(route,position,walkable,blocked){
 if(!route||!position||distance(route.entry,position)>=.15||!walkable(route.entry.x,route.entry.y))return false;
 return !blocked(position.x,position.y,route.entry.x,route.entry.y);
}
export function advanceFootbridge(tile,f,dir,dt,running,pace){
 const span=320+bridgePoint(tile,1).y-bridgePoint(tile,0).y;
 const rate=Number.isFinite(pace)&&pace>0?pace/span:running?.53:.31;
 const progress=Math.max(0,Math.min(1,f+dir*dt*rate));
 return {...bridgePoint(tile,progress),f:progress,done:progress===0||progress===1};
}
