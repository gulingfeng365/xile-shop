// Compare two actual releases of the same game world. A restored name, a
// portal reused by a different service, or a projected intersection does
// not by itself establish that the old underground alignment survives.
import {strict as assert} from 'node:assert';
import {readArtifact,hash} from '../artifact.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {approved} from '../corridors/evidence.mjs';
import {underground} from './registry.mjs';
import {railYardGeometry} from '../../../../site/city2d-rebuild-yard.js';
import {near,clash} from '../regional-clearance.mjs';
import {metre} from '../../../../site/city2d-grid.js';

const root=join(import.meta.dirname,'..');
const id=(a,b,z)=>z+'/'+[a.join(','),b.join(',')].sort().join('/');
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const edges=p=>p.slice(1).map((q,k)=>[p[k],q]);
const bounds=p=>[0,1].flatMap(k=>[Math.min(...p.map(q=>q[k])),Math.max(...p.map(q=>q[k]))]);
const overlap=([a,b,c,d],[u,v,x,y],r)=>a<=v+r&&b+r>=u&&c<=y+r&&d+r>=x;
const round=x=>Math.round(x*1000)/1000;
function installations(shard){
 const zones=[];
 function add(kind,path,depth,low=depth,polygon=false){
  const segments=edges(path);
  zones.push({kind,box:bounds(path),depth,low,intersects(a,b){
   if(segments.some(([p,q])=>clash(a,b,p,q,8*metre)))return true;
   if(!segments.length)return near(path[0],a,b,8*metre);
   if(!polygon)return false;
   let odd=false;
   for(const [[x,y],[u,v]] of segments)if((y>a[1])!==(v>a[1])&&a[0]<(u-x)*(a[1]-y)/(v-y)+x)odd=!odd;
   return odd;
  }});
 }
 const stations=new Map();
 for(const l of shard.metro.lines)for(const s of l.stations){
  stations.set(s.id,s);
  for(const g of [s,...s.exits??[]]){
   add('shaft',[g.shaft],g.galleryDepthM??s.depthM,0);
   if(g.galleryDepthM){
    const start=g.access.findIndex(v=>distance(g.shaft,v)<.001);
    assert(start>=0);
    const path=g.access.slice(start,-1);
    add('gallery',path,g.galleryDepthM);
    add('shaft',[path.at(-1)],s.depthM,g.galleryDepthM);
   }
  }
 }
 for(const s of stations.values())for(const t of s.transfers??[])if(s.id<t.stationId){
  const to=stations.get(t.stationId);
  if(t.shaft)add('shaft',[t.shaft],Math.max(to.depthM,s.depthM),Math.min(to.depthM,s.depthM));
  else add('gallery',[s.shaft,...t.via??[],to.shaft],t.viaM);
 }
 for(const t of shard.passages??[]){
  for(const g of t.ends)add('shaft',[g.shaft],t.depthM,0);
  add('gallery',t.path.slice(1,-1),t.depthM);
 }
 const lines=new Map(shard.metro.lines.map(l=>[l.id,l]));
 for(const yard of shard.metro.yards){
  const shape=railYardGeometry(yard,lines);
  for(const row of [...shape.feeds,...shape.common?.galleries??[]]){
   const depth=row.depthM??Math.max(...shape.feeds.map(f=>f.depthM));
   add('yard',[...row.polygon,row.polygon[0]],depth,Math.min(yard.depthM,depth),true);
  }
 }
 return zones;
}
export function traceHistory(before,after,successor,zones=[]){
 const current=new Map(),used=new Map(),obstacles=[];
 const existing=new Map(after.map(l=>[l.id,l]));
 const byGate=new Map();
 for(const l of after){
  for(const s of l.stations)for(const g of [s,...s.exits??[]])byGate.set(g.id,l.id);
  const row=underground(l);
  for(const s of row.rows){
   current.set(s.signature,l.id);
   for(const t of s.tracks){
    obstacles.push({box:bounds(t),segments:edges(t),depth:s.depthM});
    for(const [p,q] of edges(t))used.set(id(p,q,s.depthM),l.id);
   }
  }
 }
 const archive=[],stats={operating:0,through:0,withdrawn:0};
 const gap=10*metre;
 for(const old of before){
  const next=existing.get(successor.get(old.id)??old.id);
  const state=!next?'withdrawn':next.id===old.id?'operating':'through';
  stats[state]++;
  const l=underground(old);
  for(const sec of l.rows){
   if(current.has(sec.signature)){
    assert(next&&current.get(sec.signature)===next.id);
    continue;
   }
   const {tracks,signature,measure,depthM}=sec;
   const box=bounds(tracks.flat());
   const near=obstacles.filter(q=>Math.abs(q.depth-depthM)<10&&overlap(q.box,box,gap));
   let reused=0,review=0,clear=0;
   const structures=zones.filter(q=>q.low<depthM+10&&q.depth>depthM-10&&overlap(q.box,box,gap));
   const fixtures=new Set();
   const segments=tracks.map(t=>edges(t).map(([a,b])=>{
    const length=distance(a,b);
    for(const q of structures)if(!fixtures.has(q.kind)&&q.intersects(a,b))fixtures.add(q.kind);
    if(used.has(id(a,b,depthM))){reused+=length;return 1}
    if(near.some(q=>q.segments.some(([p,r])=>clash(a,b,p,r,gap)))){review+=length;return 2}
    clear+=length;return 0;
   }));
   assert(Math.abs(reused+review+clear-measure)<.01);
   assert(state!=='operating','same id has changed geometry');
   const portals=l.mouths.map(gate=>[gate,byGate.get(gate)??null]);
   if(state==='through')assert(portals.every(([,line])=>line===next.id));
   archive.push({origin:old.id,name:old.name,section:sec.id,district:l.district,
    from:sec.fromName,to:sec.toName,depthM,signature,trackM:round(measure),outboundM:round(sec.outboundM),
    returnM:round(sec.returnM),successor:next?.id??null,successorName:next?.name??null,
    state,portals,tracks,segments,fixtures:[...fixtures].sort(),reusedM:round(reused),reviewM:round(review),clearM:round(clear)});
  }
 }
 return {archive,stats};
}

export function history(){
 const map=readArtifact(join(root,'rail-map'),approved);
 const {parent,through,retired}=map.manifest.stationReview;
 const prev=readArtifact(join(root,'candidate'),parent);
 const successor=new Map(through.flatMap(l=>l.members.map(id=>[id,l.id])));
 const archive=[],totals={operating:0,through:0,withdrawn:0};
 for(const {id,city} of map.manifest.districts){
  const before=prev.district(id).metro.lines,shard=map.district(id);
  const result=traceHistory(before,shard.metro.lines,successor,installations(shard));
  for(const [k,v] of Object.entries(result.stats))totals[k]+=v;
  archive.push(...result.archive.map(row=>({...row,city})));
 }
 assert.deepEqual(new Set(archive.filter(r=>!r.successor).map(r=>r.origin)),new Set(retired));
 assert.equal(totals.through,successor.size);
 assert.equal(totals.operating+totals.through+totals.withdrawn,prev.manifest.summary.streets.metroLines);
 assert.equal(new Set(archive.map(r=>r.section)).size,archive.length);
 for(const k of ['trackM','outboundM','returnM','clearM','reusedM','reviewM'])totals[k]=round(archive.reduce((n,r)=>n+r[k],0));
 totals.sections=archive.length;
 totals.outsideActiveEnvelope=archive.filter(l=>!l.reviewM&&!l.reusedM).length;
 totals.noOverlapFound=archive.filter(l=>!l.reviewM&&!l.reusedM&&!l.fixtures.length).length;
 for(const key of ['shaft','gallery','yard'])totals[key]=archive.filter(l=>l.fixtures.includes(key)).length;
 return {format:'xl-rail-archive-v1',parent,now:approved,totals,archive};
}
if(import.meta.main){
 const output=history();
 writeFileSync(process.argv[2],JSON.stringify(output),{flag:'wx'});
 console.log(JSON.stringify(output.totals),hash(output));
}
