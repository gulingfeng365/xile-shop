// Public curb geometry only. A signed schedule is required separately.
// The old street access stays put. The passenger walks to the actual
// boarding mark; nearby passengers outside that mark cannot board.
import {catalog,extended} from './city2d-catalog.js';
import {streetRow,metre} from './city2d-grid.js';
import {streetX,streetY,lane,walkLine} from './city2d-rebuild-block.js';
import {clip} from './city2d-rebuild-physics.js';

const models=new Map(['v-port','v-taxibus'].map(key=>{
  const {name,model}=catalog[key];
  const [,,acceleration,,,seats,,price]=extended.find(r=>r[4]===key);
  return [key,Object.freeze({key,name,halfLength:model[0],halfWidth:model[1],
    acceleration,seats,price})];
}));
export const ruralModel=key=>models.get(key)??null;
export const ruralDirections=Object.freeze([[1,0],[0,1],[-1,0],[0,-1]].map(q=>Object.freeze(q)));
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

// The shaft, its exit, the signed lane and any empty parking allocation
// remain in place. Positive offset follows the vehicle's travel direction.
// Use the door 1.5 m ahead of the axle, as on the legacy bus.
export function ruralBerth(fleet,dir,street){
  const m=ruralModel(fleet),axis=ruralDirections[dir];
  if(!m||!axis||!Number.isSafeInteger(dir)||!point(street))return null;
  const [u,v]=axis,[x,y]=street;
  const axisPoint=[x-u*36+v*60,y-v*36-u*60];
  const door=[x+v*(60-m.halfWidth),y-u*(60-m.halfWidth)];
  const i=Math.floor(axisPoint[0]/840),j=streetRow(axisPoint[1]);
  const t=(axisPoint[dir%2]-(dir%2?streetY(j):streetX(i)));
  if((u&&streetY(j)+u*96!==y)||(v&&streetX(i)-v*96!==x)||!t)return null;
  const a=[i-(u&&t<0?1:0),j-(v&&t<0?1:0)];
  const b=[a[0]+Math.abs(u),a[1]+Math.abs(v)];
  const forward=u+v>0;
  const approach=[x-v*(walkLine-96),y+u*(walkLine-96)];
  return {dir,heading:Math.atan2(v,u),street,axisPoint,door,approach,
    prev:forward?a:b,next:forward?b:a};
}

function touchesParking(g,a,b){
  const left=Math.floor((Math.min(a[0],b[0])-9)/840),right=Math.floor((Math.max(a[0],b[0])+9)/840);
  const up=streetRow(Math.min(a[1],b[1])-9),down=streetRow(Math.max(a[1],b[1])+9);
  for(let i=left;i<=right;i++)for(let j=up;j<=down;j++)
    for(const block of g.lookup(i,j).blocks)
      for(const l of block.lots)for(const bay of l.bays)if(clip(bay,a,b,9))return true;
  return false;
}

export function checkedRuralBerth(g,s,fleet){
  const q=ruralBerth(fleet,s?.dir,s?.street);
  if(!q||![s.anchor,s.axisPoint,s.door,s.approach].every(point)||
     s.heading!==q.heading||!['axisPoint','door','prev','next','approach'].every(k=>same(s[k],q[k])))return false;
  if(s.anchor[1-q.dir%2]!==q.approach[1-q.dir%2]||d(q.approach,s.anchor)>35*metre)return false;
  const a=[streetX(q.prev[0]),streetY(q.prev[1])],b=[streetX(q.next[0]),streetY(q.next[1])];
  const axis=q.dir%2;
  if([a,b].some(p=>Math.abs(p[axis]-q.axisPoint[axis])<205||
    Math.abs(p[axis]-q.street[axis])<172))return false;
  if([a,b].some(p=>!Number.isFinite(p[axis]))||
     s.anchor[axis]<Math.min(a[axis],b[axis])+walkLine||
     s.anchor[axis]>Math.max(a[axis],b[axis])-walkLine)return false;
  const segment=g.segment(Math.min(q.prev[0],q.next[0]),Math.min(q.prev[1],q.next[1]),axis);
  if(!segment||segment.restrictions.some(r=>['no-drive','closed','no-walk',
      q.dir<2?'reverse-only':'forward-only'].includes(r)))return false;
  if(!(d(s.door,s.street)<44&&g.clear(q.axisPoint,q.axisPoint,ruralModel(fleet).halfWidth)))return false;
  for(const [from,to] of [[s.anchor,q.approach],[q.approach,q.street],[q.street,q.door]]){
    if(!g.clear(from,to,9)||!g.clear(to,from,9)||touchesParking(g,from,to))return false;
  }
  return true;
}

export async function verifyRuralStop(original,s,groundAt,group){
  if(!original||!ruralModel(group?.fleet)||!s?.siteId||!point(s.street)||
    !s.siteId.startsWith('rural:'+group.key+':')||typeof s.anchorId!=='string'||
    !group.stations?.some(t=>t.siteId===s.siteId&&t.name===s.name&&t.anchorId===s.anchorId&&
      t.dir===s.dir&&same(t.street,s.street)&&same(t.anchor,s.anchor)))return false;
  const g=await groundAt(s.street);
  if(!g||groundAt.stable?.()===false||!checkedRuralBerth(g,s,group.fleet))return false;
  const info=g.lookup(Math.floor(s.anchor[0]/840),streetRow(s.anchor[1]));
  if(!info?.blocks?.some(b=>b.stations?.some(entry=>entry.id===s.anchorId&&
    entry.district===group.district&&same(entry.point,s.anchor))))return false;
  if(![s.anchor,s.approach,s.street,s.axisPoint,s.door].every(p=>
    groundAt.districtAt(...p)===group.district))return false;
  return true;
}
