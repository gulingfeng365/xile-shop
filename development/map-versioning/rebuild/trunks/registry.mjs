// Historical alignments, not route numbers, own the underground right of way.
// Service alterations never drop a shaft or erase the original survey.
// Empty sections do not become passenger walkways or depots without clearance.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {hash,readArtifact} from '../artifact.mjs';
import {approved} from '../corridors/evidence.mjs';
import {trackSections} from '../../../../site/city2d-rebuild-metro-book.js';
import {compileMetroLine} from '../../../../site/city2d-rebuild-metro.js';
import {routeMetres} from '../../../../site/city2d-map-contract.js';

const paths=['track','returnTrack'];
const add=(rows,fn)=>rows.reduce((n,v)=>n+fn(v),0);
const round=x=>Math.round(x*1000)/1000;
const sorted=(a,b)=>a<b?-1:a>b?1:0;
const dir=p=>[JSON.stringify(p),JSON.stringify(p.toReversed())].sort(sorted)[0];
export function physicalSignature(depthM,tracks){
 assert(Number.isFinite(depthM)&&depthM>0);
 return hash([depthM,tracks.map(dir).sort(sorted)]);
}
// Ignore a scheduled reversal but do not equate two depths or an offset
// pair with a single track following the same centre line.
export function underground(l){
 const list=trackSections(l);
 const rows=list.map((s,i)=>{
  const a=l.stations[i],b=l.stations[i+1];
  assert(a.depthM===b.depthM&&a.depthM===l.depthM);
  const tracks=paths.filter(k=>l[k]).map(k=>l[k].slice(a.trackIndex,b.trackIndex+1));
  const measure=add(tracks,routeMetres);
  assert(measure>0&&Math.abs(s.outboundM+s.returnM-measure)<.01);
  return {...s,signature:physicalSignature(s.depthM,tracks),measure,tracks};
 });
 const line=compileMetroLine(l);
 assert(Math.abs(line.lengthM+(line.returnTrack?line.returnLengthM:0)-add(rows,s=>s.measure))<.01);
 return {id:l.id,name:l.name,district:l.district,fleet:line.vehicles.length,headwayMs:line.headwayMs,
  stops:l.stations.length,mouths:l.stations.flatMap(s=>[s,...s.exits??[]]).map(g=>g.id),
  connections:l.stations.flatMap(s=>s.transfers??[]).map(t=>t.lineId),rows};
}
function unique(rows,key){
 const m=new Map(rows.map(r=>[r[key],r]));
 assert(m.size===rows.length,'duplicate '+key);
 return m;
}
export function compare(oldLines,futureLines,links=new Map()){
 const old=oldLines.map(underground),now=futureLines.map(underground);
 const ancient=unique(old.flatMap(l=>l.rows),'signature');
 const current=unique(now.flatMap(l=>l.rows),'signature');
 const after=unique(now,'id');
 const status=[];
 for(const l of old){
  const continuing=after.get(links.get(l.id)??l.id);
  const shapes=new Set(continuing?.rows.map(s=>s.signature));
  for(const sec of l.rows){
   const same=shapes.has(sec.signature);
   const disposition=same?(continuing.id===l.id?'operating':'through'):
     current.has(sec.signature)?'reassigned':'standby';
   status.push({line:l.id,section:sec.id,depthM:sec.depthM,signature:sec.signature,
    disposition,successor:continuing?.id??null,trackM:sec.measure,
    revenueTrackM:disposition==='standby'?0:sec.measure});
  }
 }
 const newWorks=now.flatMap(l=>l.rows.filter(q=>!ancient.has(q.signature)).map(q=>(
   {line:l.id,section:q.id,signature:q.signature,trackM:q.measure})));
 return {status,newWorks};
}
export function inventory(){
 const map=readArtifact(join(import.meta.dirname,'../rail-map'),approved);
 const rows=[],depots=[],totals={cities:0,districts:0,lines:0,trainsets:0,sections:0,single:0,
   routeM:0,trackM:0,yards:0,workshop:0,stabling:0,inspection:0};
 const cities=new Set();
 for(const {id,city} of map.manifest.districts){
  const {metro}=map.district(id);
  cities.add(city);totals.districts++;
  const service=new Map();
  for(const yard of metro.yards){
   totals.yards++;totals.stabling+=yard.capacity;totals.inspection+=yard.inspection;
   if(yard.type==='workshop')totals.workshop++;
   const members=yard.feeds.map(([line])=>line);
   depots.push({id:yard.id,city,district:id,type:yard.type,depthM:yard.depthM,
    capacity:yard.capacity,inspection:yard.inspection,members});
   for(const line of members){
    if(!service.has(line))service.set(line,[]);
    service.get(line).push(yard.id);
   }
  }
  for(const raw of metro.lines){
   const {rows:sections,...l}=underground(raw);
   assert(service.has(l.id));
   totals.lines++;totals.trainsets+=l.fleet;
   for(const s of sections){
    totals.sections++;totals.routeM+=s.outboundM;totals.trackM+=s.measure;
    if(!s.returnM)totals.single++;
   }
   rows.push({...l,city,yards:service.get(l.id),sections});
  }
 }
 totals.cities=cities.size;
 unique(rows,'id');unique(depots,'id');
 const bores=rows.flatMap(l=>l.sections);unique(bores,'id');unique(bores,'signature');
 totals.routeM=round(totals.routeM);totals.trackM=round(totals.trackM);
 assert.equal(totals.trackM,round(map.manifest.summary.streets.railLengthM));
 return {format:'xl-rail-civil-registry-v1',parent:approved,totals,rows,depots};
}
if(import.meta.main){
 const ledger=inventory();
 writeFileSync(process.argv[2],JSON.stringify(ledger),{flag:'wx'});
 console.log(ledger.totals,hash(ledger));
}
