// Scratch for ONE synchronous local-area sweep. Share spatial cells, never
// authorizations, audiences, motion or public output, between observers.
// Only dense, local snapshots use this path. Mixed subscriptions retain
// the full cross-area ownership and watermark checks in regionalView.
import {label} from './protocol.mjs';
import {inScope} from './access.mjs';

export class Plaza{
 constructor(members,metre){
  const side=10*metre,keys=new Map(),cells=[],people=[],aliases=[],slots=new Map();
  const n=members.size,cell=new Int32Array(n),vx=new Int8Array(n),vy=new Int8Array(n);
  for(const [key,c] of members){
   const p=c.actor;
   if(c.closed||p.alias!==key||!label(key)||key.startsWith('rt-density.'))continue;
   const i=people.length,x=Math.floor(p.x/side),y=Math.floor(p.y/side);
   const name='rt-density.'+x+'.'+y;
   let g=keys.get(name);
   if(g===undefined){
    keys.set(name,g=cells.length);
    cells.push({alias:name,kind:'density',tier:3,x:(x+.5)*side,y:(y+.5)*side});
   }
   people.push(c);aliases.push(key);slots.set(key,i);
   cell[i]=g;vx[i]=Math.sign(p.vx||0);vy[i]=Math.sign(p.vy||0);
  }
  this.roster={aliases,slots};
  // All viewers in a sweep usually share the preceding roster. Compute
  // the alias permutation once for each distinct previous roster. The
  // bands themselves remain strictly per connection.
  this.orders=new WeakMap();
  this.cell=cell;this.cells=cells;this.people=people;this.vx=vx;this.vy=vy;
  this.heap=new Int32Array(n);this.rank=new Float64Array(n);
  this.count=new Int32Array(cells.length);this.horizontal=new Int32Array(cells.length);this.vertical=new Int32Array(cells.length);
 }
 order(previous){
  if(this.orders.has(previous))return this.orders.get(previous);
  const {aliases}=this.roster;
  let same=aliases.length===previous.aliases.length;
  if(same)for(let i=0;i<aliases.length;i++)if(previous.aliases[i]!==aliases[i]){same=false;break}
  const order=same?null:Int32Array.from(aliases,key=>previous.slots.get(key)??-1);
  this.orders.set(previous,order);
  return order;
 }
 // Max-heap of the nearest authorized non-interacting people. Ties use
 // exactly the same alias order and previous-detail bias as Interest.
 pick(viewer,view,cap,install,groups,band){
  const {people,cells,cell,count,horizontal,vertical,vx,vy,rank,heap,roster}=this;
  count.fill(0);horizontal.fill(0);vertical.fill(0);
  const {aliases}=roster,m=view.metre,reach=40000*m*m;
  const last=view.bands,prior=view.roster,n=people.length;
  const order=prior?this.order(prior):null;
  const same=!!last&&order===null;
  const next=same?last:new Uint8Array(n);
  const worse=(i,j)=>rank[i]>rank[j]||rank[i]===rank[j]&&aliases[i]>aliases[j];
  const add=i=>{
   const g=cell[i];count[g]++;horizontal[g]+=vx[i];vertical[g]+=vy[i];
  };
  let length=0,eligible=0;
  for(let i=0;i<n;i++){
   const c=people[i],p=c.actor;
   let prev=same?last[i]:order?(last[order[i]]??0):0;
   if(!last&&view.cache.size){
    const a=view.cache.get(aliases[i]);
    if(a)prev=(a.tier+1)|(a.item?8:0);
   }
   next[i]=0;
   if(c.closed||!inScope(viewer,p))continue;
   const dx=p.x-viewer.x,dy=p.y-viewer.y,d2=dx*dx+dy*dy;
   if(!(d2<=reach)||view.visible(viewer,p)!==true)continue;
   if(view.priority(viewer,p)===true){
    next[i]=9;install(p,0,view.cache.get(p.alias),true);continue;
   }
   const tier=band(Math.sqrt(d2)/m,prev?(prev&7)-1:undefined);
   next[i]=tier+1;
   if(tier===3){add(i);continue}
   eligible++;
   if(!cap){add(i);continue}
   rank[i]=d2*((prev&8) ? .95 : 1);
   if(length<cap){
    let j=length++;
    while(j){
     const k=(j-1)>>>1;
     if(!worse(i,heap[k]))break;
     heap[j]=heap[k];j=k;
    }
    heap[j]=i;
   }else if(worse(heap[0],i)){
    add(heap[0]);
    let j=0;
    for(;;){
     let k=j*2+1;
     if(k>=length)break;
     if(k+1<length&&worse(heap[k+1],heap[k]))k++;
     if(!worse(heap[k],i))break;
     heap[j]=heap[k];j=k;
    }
    heap[j]=i;
   }else add(i);
  }
  for(let j=0;j<length;j++){
   const i=heap[j],p=people[i].actor;
   install(p,next[i]-1,view.cache.get(p.alias),false);
   next[i]|=8;
  }
  for(let i=0;i<cells.length;i++)if(count[i]){
   const g=cells[i];
   groups.set(g.alias,{...g,count:count[i],vx:horizontal[i],vy:vertical[i]});
  }
  view.bands=next;view.roster=roster;
  view.degraded=eligible>cap;
 }
}
