// All pedestrian galleries use the same 2.5 m plan envelope as the 6 m
// underpasses. At 12 m depth reserve 3 m for the pedestrian structure and
// a further 2 m below the foundation estimate used by the depot survey.
import {metre as m} from '../../../site/city2d-grid.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {foundationM} from './rail-yard-site.mjs';
import {near,clash} from './regional-clearance.mjs';

export const galleryMargin=2.5*m;
const levelM=12,roofM=3,coverM=2;

export function galleryFoundations(view,a,b,extraM=0){
  const [x,y]=a,[u,v]=b,r=galleryMargin+extraM*m;
  const bounds=[Math.min(x,u)-r,Math.min(y,v)-r,Math.abs(u-x)+r*2,Math.abs(v-y)+r*2];
  const obstacles=[];
  for(const block of view.around(bounds))for(const lot of block.lots){
    if(foundationM(lot.spec.levels)+coverM+roofM>levelM)obstacles.push(lot.rect);
  }
  return obstacles;
}

// Call together with the railway survey for all active and future lines.
// Pedestrian passage shafts are surveyed independently from train shafts.
export function galleryClear(view,a,b){
  if(galleryFoundations(view,a,b).some(r=>clip(r,a,b,galleryMargin)))return false;
  for(const passage of view.passages??[]){
    if(passage.ends.some(e=>near(e.shaft,a,b,7*m)))return false;
    if(Math.abs(passage.depthM-levelM)>=6)continue;
    const path=passage.path.slice(1,-1);
    if(path.some((p,i)=>i&&clash(a,b,path[i-1],p,8*m)))return false;
  }
  return true;
}

const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const split=points=>points.slice(1).map((q,i)=>[points[i],q]);
const blocked=(p,q,feet,rails)=>feet.some(r=>clip(r,p,q,galleryMargin))||
  rails.some(([u,v])=>clash(p,q,u,v,8*m));

// A neighbouring shallow track may not cross the gallery envelope. Only
// the two lines whose own boarding shafts are being joined are exempt.
// Their lift locations and turnout offsets belong to the platform survey.
export function adjacentTracks(lines){
  return lines.filter(l=>l.depthM<22).flatMap(l=>[l.track,l.returnTrack].filter(Boolean)
    .map(path=>({id:l.id,path,segments:split(path)})));
}
export function nearbyTracks(tracks,a,b,left,right,padM=0){
  const r=(padM+8)*m,west=Math.min(a[0],b[0])-r,east=Math.max(a[0],b[0])+r;
  const north=Math.min(a[1],b[1])-r,south=Math.max(a[1],b[1])+r;
  const nearby=([p,q])=>Math.min(p[0],q[0])<=east&&Math.max(p[0],q[0])>=west&&
    Math.min(p[1],q[1])<=south&&Math.max(p[1],q[1])>=north;
  return tracks.filter(l=>l.id!==left&&l.id!==right&&l.segments.some(nearby));
}

// Search a visibility graph over actual foundation corners and the two
// faces of a shallow railway terminus. Use a proper clearance outside the
// closed envelopes. Never treat a route through a shared corner as open.
export function routeGallery(view,a,b,tracks,left,right,canWalk,limitM){
  const local=nearbyTracks(tracks,a,b,left,right);
  if(!blocked(a,b,galleryFoundations(view,a,b),local.flatMap(t=>t.segments)))return [a,b];
  const room=Math.sqrt(Math.max(0,limitM**2-gap(a,b)**2))/2;
  if(!room)return null;
  const feet=galleryFoundations(view,a,b,room);
  const around=nearbyTracks(tracks,a,b,left,right,room),rails=around.flatMap(t=>t.segments);
  if(blocked(a,a,feet,rails)||blocked(b,b,feet,rails))return null;
  const nodes=[a,b],keys=new Set(nodes.map(q=>q.join(',')));
  const add=p=>{
    if(keys.has(p.join(','))||gap(a,p)+gap(p,b)>limitM||blocked(p,p,feet,rails))return;
    keys.add(p.join(','));nodes.push(p);
  };
  const pad=galleryMargin+Math.round(.25*m);
  for(const [x,y,w,h] of feet)for(const u of [x-pad,x+w+pad])for(const v of [y-pad,y+h+pad])add([u,v]);
  // Integer offsets keep the survey independent of trig rounding. Each
  // side of this octagon stays outside the 8 m track exclusion circle.
  const edges=[[10,0],[7,7],[0,10],[-7,7],[-10,0],[-7,-7],[0,-10],[7,-7]];
  for(const {path} of around)for(const [x,y] of [path[0],path.at(-1)]){
    for(const [i,j] of edges)add([x+i*m,y+j*m]);
  }
  const pending=new Set([0]),distance=[0],parent=[],remaining=nodes.map(p=>gap(p,b));
  while(pending.size){
    let i,priority=Infinity;
    for(const k of pending){
      const score=distance[k]+remaining[k];
      if(score<priority){priority=score;i=k}
    }
    pending.delete(i);
    if(i===1){
      const path=[];
      for(let k=i;k!=null;k=parent[k])path.push(nodes[k]);
      if(path.length>18)return null;
      const segments=split(path);
      if(segments.some(([p,q],j)=>segments.slice(j+2).some(([u,v])=>clash(p,q,u,v,0))))return null;
      return path.reverse();
    }
    const p=nodes[i];
    for(let j=1;j<nodes.length;j++){
      const q=nodes[j],d=distance[i]+gap(p,q);
      if(d+remaining[j]>limitM||d>=(distance[j]??Infinity))continue;
      if(blocked(p,q,feet,rails)||!canWalk(p,q))continue;
      distance[j]=d;parent[j]=i;pending.add(j);
    }
  }
  return null;
}
