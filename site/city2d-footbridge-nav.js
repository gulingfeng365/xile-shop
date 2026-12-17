import {bridgePoint} from './city2d-boulevard.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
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
