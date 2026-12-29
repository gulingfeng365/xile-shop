// Station circulation uses the same 24 units per metre as the walking map.
// The optional third coordinate is height in metres inside a visit only.
import {metre} from './city2d-grid.js';

export const isLinkPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export const motionTime=t=>Number.isSafeInteger(t)&&t>=0;
export const metresBetween=(a,b)=>Math.hypot((a[0]-b[0])/metre,(a[1]-b[1])/metre,(a[2]??0)-(b[2]??0));
export const mixPoint=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
export const clamp01=t=>Math.min(1,Math.max(0,t));
export const samePoint=(a,b)=>isLinkPoint(a)&&isLinkPoint(b)&&a.every((v,i)=>v===b[i]);

export function linkWalk(points){
  const nodes=[],spans=[];
  let durationMs=0,distanceM=0;
  for(const node of points){
    if(!Array.isArray(node)||![2,3].includes(node.length)||!node.every(Number.isFinite))
      throw Error('invalid link footpath');
    const a=nodes.at(-1);
    if(a){
      const length=metresBetween(a,node);
      if(!length)continue;
      const vertical=node[0]===a[0]&&node[1]===a[1];
      const pause=vertical?2000:0;
      const elapsed=Math.ceil(length*1000/(vertical?2:1.4));
      const start=durationMs+pause;
      durationMs=start+elapsed+pause;
      distanceM+=length;
      spans.push({length,vertical,start,elapsed,end:durationMs});
    }
    nodes.push([...node]);
  }
  if(!nodes.length)throw Error('empty link footpath');
  return {nodes,spans,durationMs,distanceM};
}
export function linkWalker(walk,elapsedMs){
  if(!Number.isFinite(elapsedMs))throw Error('invalid station time');
  const {nodes,spans,durationMs}=walk;
  const i=spans.findIndex(s=>elapsedMs<s.end);
  if(i<0){
    const p=nodes.at(-1);
    return {point:p.slice(0,2),heightM:p[2]??0,progress:1,done:true};
  }
  const a=nodes[i],b=nodes[i+1],s=spans[i],f=clamp01((elapsedMs-s.start)/s.elapsed);
  return {point:mixPoint(a,b,f),heightM:(a[2]??0)*(1-f)+(b[2]??0)*f,vertical:s.vertical,
    heading:Math.atan2(b[1]-a[1],b[0]-a[0]),progress:clamp01(elapsedMs/durationMs),done:false};
}
