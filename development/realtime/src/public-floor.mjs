// Optional public-street specialization. A host that has viewer-specific
// filters must use the normal per-observer projection. This scratch space
// lasts one synchronous sweep. No crowd or subscription survives it.
import {Plaza} from './plaza.mjs';

export class PublicFloor extends Plaza{
 constructor(all,metre,source,admit,contacts,coarse=false){
  super(all,metre);
  this.source=source;this.size=source.size;this.contacts=contacts;
  const {cells,people,cell,vx,vy}=this;
  const first=people[0]?.actor,trips=new Set();
  const xx=this.xx=new Float64Array(people.length),yy=this.yy=new Float64Array(people.length);
  let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
  const linked=cells.map(()=>[]);
  this.public=false;
  for(let i=0;i<people.length;i++){
   const p=people[i].actor;
   if(p.world!==first.world||p.epoch!==first.epoch||p.room!=='street'||admit(p)!==true)return;
   if(p.vehicle){
    if(p.seat==='passenger'||p.trip&&trips.has(p.trip))return;
    if(p.trip)trips.add(p.trip);
   }
   xx[i]=p.x;yy[i]=p.y;
   x1=Math.min(p.x,x1);y1=Math.min(p.y,y1);x2=Math.max(p.x,x2);y2=Math.max(p.y,y2);
   const g=cell[i];
   linked[g].push(i);
  }
  // A single common count is legal only if EVERY pair is within 200m.
  if(!(Math.hypot(x2-x1,y2-y1)<=200*metre))return;
  this.public=true;
  this.near=cells.map(a=>{
   const indices=[];
   for(let j=0;j<cells.length;j++){
    const b=cells[j];
    if(Math.abs(b.x-a.x)<=10*metre&&Math.abs(b.y-a.y)<=10*metre)
     for(const i of linked[j])indices.push(i);
   }
   return indices;
  });
  // One mark per roster slot, reused only for this synchronous sweep.
  this.direct=new Uint32Array(people.length);
  this.round=0;
  // Keep the original 10 m spatial index for proximity, interaction and
  // fallback. Only anonymous tiles may use wider cells under pressure.
  const tiles=[],buckets=new Map(),side=20*metre;
  const bucket=cells.map((g,i)=>{
   if(!coarse){tiles.push(g);return i}
   const x=Math.floor(g.x/side),y=Math.floor(g.y/side);
   const alias='rt-density.20m.'+x+'.'+y;
   if(!buckets.has(alias)){
    buckets.set(alias,tiles.length);
    tiles.push({alias,kind:'density',tier:3,x:(x+.5)*side,y:(y+.5)*side});
   }
   return buckets.get(alias);
  });
  this.base=new Int32Array(tiles.length);
  this.xs=new Int32Array(tiles.length);this.ys=new Int32Array(tiles.length);
  this.tile=new Int32Array(people.length);
  for(let i=0;i<people.length;i++){
   const j=this.tile[i]=bucket[cell[i]];
   this.base[j]++;this.xs[j]+=vx[i];this.ys[j]+=vy[i];
  }
  this.shared=tiles.map((g,i)=>Object.freeze({...g,count:this.base[i],
   vx:Math.sign(this.xs[i]),vy:Math.sign(this.ys[i])}));
 }
 pick(viewer,view,cap,install,groups,band){
  const {source,roster,people,cell,direct,count,horizontal,vertical,vx,vy,rank,heap,xx,yy}=this;
  const self=roster.slots.get(viewer.alias);
  // A close while sending an earlier frame invalidates every shared sum.
  if(!this.public||source.size!==this.size||people[self]?.actor!==viewer)
   return super.pick(viewer,view,cap,install,groups,band);
  count.set(this.base);horizontal.set(this.xs);vertical.set(this.ys);
  const omit=i=>{
   const g=this.tile[i];count[g]--;horizontal[g]-=vx[i];vertical[g]-=vy[i];
  };
  const round=++this.round;
  let required=1;
  direct[self]=round;omit(self);
  for(const alias of this.contacts(viewer)){
   const i=roster.slots.get(alias);
   if(i===undefined||direct[i]===round)continue;
   direct[i]=round;required++;omit(i);install(people[i].actor,0,view.cache.get(alias),true);
  }
  // Under pressure only the nearest non-interacting faces in the inner
  // 10m ring compete for detail. Everybody else contributes to a cell.
  let n=0;
  const range=100*view.metre*view.metre;
  const x=xx[self],y=yy[self],ids=roster.aliases;
  if(cap)for(const i of this.near[cell[self]]){
   if(direct[i]===round)continue;
   const dx=xx[i]-x,dy=yy[i]-y,d=dx*dx+dy*dy;
   // Even a retained neighbour cannot enter the ordered set past this
   // bound. Keep exact ties so alias order stays deterministic.
   if(d>range||n===cap&&d*.95>rank[heap[n-1]])continue;
   const value=d*(view.cache.has(ids[i]) ? .95 : 1);
   let k=n;
   while(k>0){
    const j=heap[k-1];
    if(rank[j]<value||rank[j]===value&&ids[j]<ids[i])break;
    if(k<cap)heap[k]=j;
    k--;
   }
   if(k<cap){heap[k]=i;rank[i]=value;if(n<cap)n++}
  }
  for(let j=0;j<n;j++){
   const i=heap[j],p=people[i].actor;
   omit(i);install(p,0,view.cache.get(p.alias),false);
  }
  for(let i=0;i<this.shared.length;i++){
   if(!count[i])continue;
   const g=this.shared[i];
   groups.set(g.alias,count[i]===g.count?g:{...g,count:count[i],vx:Math.sign(horizontal[i]),vy:Math.sign(vertical[i])});
  }
  view.bands=view.roster=null;
  view.degraded=people.length>required+n;
 }
}
