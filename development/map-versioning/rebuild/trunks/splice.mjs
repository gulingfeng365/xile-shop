// Append a junction between two stub-end services. Keep every piece of the
// old tracks (including the converging tracks at the former terminus), all
// platform slabs and shafts. New bores stay at the surveyed depth. Timing
// certification must still check the shared platform against opposing trains.
import {heading,buildThrough} from '../through-shape.mjs';
import {dist} from '../station-scan.mjs';
import {clash} from '../regional-clearance.mjs';
import {metre as m} from '../../../../site/city2d-grid.js';
import {routeMetres} from '../../../../site/city2d-map-contract.js';
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const v=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t];
const sub=(a,b)=>v(a,b,-1);
const move=(a,b,n)=>v(a,b,n*m);
const round=p=>p.map(k=>Math.round(k*1000)/1000);
const lerp=(a,b,t)=>v(a,sub(b,a),t);
const smooth=x=>x*x*(3-2*x);
const mid=(a,b)=>lerp(a,b,.5);
const coordinates=l=>[l.track,l.returnTrack];
function orient(raw,reverse){
 const {track,returnTrack}=raw;
 if(!returnTrack||raw.stations.some(s=>s.returnPlatform||s.returnAccess))return null;
 if(!reverse)return raw;
 return {...raw,track:returnTrack.toReversed(),returnTrack:track.toReversed(),
  stations:raw.stations.toReversed().map(s=>({...s,trackIndex:track.length-1-s.trackIndex}))};
}
const ends=l=>[l.track[0],l.track.at(-1)];
function link(a,b,p,q,weight){
 const d=dist(a,b),span=d-120;
 const along=heading(a,b);
 if(span<375||dot(p,along)<.58||dot(q,along)<.58)return null;
 const s=move(a,p,60),t=move(b,q,-60);
 const c=move(s,p,span*weight),e=move(t,q,-span*weight);
 const track=[a,s],back=[a,s],steps=Math.ceil(span/13);
 for(let k=1;k<steps;k++){
  const f=k/steps;
  const r=lerp(s,c,f),u=lerp(c,e,f),w=lerp(e,t,f);
  const g=lerp(r,u,f),h=lerp(u,w,f),center=lerp(g,h,f);
  const axis=heading(g,h);
  const offset=smooth(Math.min(1,f*span/170,(1-f)*span/170));
  back.push(round(move(center,[-axis[1],axis[0]],5.6*offset)));
  track.push(round(center));
 }
 track.push(t,b);back.push(t,b);
 const result={track,returnTrack:back};
 for(const path of coordinates(result)){
  for(let i=1;i<path.length-1;i++){
   const x=path[i-1],y=path[i],z=path[i+1];
   const theta=Math.acos(Math.min(1,Math.max(-1,dot(heading(x,y),heading(y,z)))));
   if(Math.min(dist(x,y),dist(y,z))/Math.max(theta,1e-8)<220)return null;
  }
 }
 return result;
}
function crosses(piece,l,attach){
 for(const road of coordinates(piece))for(const path of coordinates(l)){
  for(let k=1;k<road.length;k++){
   const a=road[k-1],b=road[k];
   for(let j=1;j<path.length;j++){
    if(k===1&&attach==='end'&&j===path.length-1||k===road.length-1&&attach==='start'&&j===1)continue;
    if(clash(a,b,path[j-1],path[j],9*m))return true;
   }
  }
 }
 return false;
}
export function splice(parts,spec){
 const [x,y]=parts.map((l,i)=>orient(l,spec.flip[i]));
 if(!x||!y||x.depthM!==y.depthM)return null;
 const a=ends(x)[1],b=ends(y)[0];
 const p=heading(mid(x.track.at(-2),x.returnTrack.at(-2)),a);
 const q=heading(b,mid(y.track[1],y.returnTrack[1]));
 const bridge=link(a,b,p,q,spec.weight);
 if(!bridge||crosses(bridge,x,'end')||crosses(bridge,y,'start'))return null;
 const merge=k=>[...x[k],...bridge[k].slice(1,-1),...y[k]];
 const stations=[...x.stations,...y.stations];
 const groups=stations.map(s=>[s,...s.exits??[]]);
 const shape={track:merge('track'),returnTrack:merge('returnTrack'),platforms:stations.map(s=>s.platform),
  indices:[...x.stations.map(s=>s.trackIndex),...y.stations.map(s=>s.trackIndex+x.track.length+bridge.track.length-2)]};
 const depth=x.depthM;
 const base=buildThrough(groups,shape,depth,86400000);
 base.stations=stations.map(({transfers,...s},i)=>({...s,trackIndex:shape.indices[i]}));
 const add=routeMetres(bridge.track)+routeMetres(bridge.returnTrack);
 return {groups,shape,depth,base,bridge,add};
}
