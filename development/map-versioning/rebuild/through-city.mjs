// Search populated cross-town arcs and radial corridors, using actual doors
// as the end points. A curve through open land never earns a stop. Tie each
// new surface shaft to an unnumbered, walkable curb at the measured plot.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {openDistrict,readBlock,sideLift} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {metre as m} from '../../../site/city2d-grid.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {walkBoth,recordIndex,reserveBranch} from './regional.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {hydrography} from './settlement-audit.mjs';
import {near} from './regional-clearance.mjs';
import {parentPin,dist,precision,demandIndex} from './station-scan.mjs';
import {alignment,buildThrough,surveyCorridor} from './through-shape.mjs';
import {planRailLinks} from './rail-link.mjs';

const read=p=>JSON.parse(readFileSync(p));
const polar=(p,a,d)=>[p[0]+m*d*Math.cos(a),p[1]+m*d*Math.sin(a)];
const angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
const sum=(rows,fn)=>rows.reduce((v,row)=>v+fn(row),0);
const sorted=(a,b)=>a<b?-1:a>b?1:0;
const TAU=2*Math.PI;
const point=q=>q.center.map(n=>n*1000*m);
const nameId=(shard,lot)=>'xlr-urban-'+shard.district.toLowerCase()+'-'+lot.id;
const delta=(p,q)=>[(q[0]-p[0])/m,(q[1]-p[1])/m];
const bearing=(p,q)=>['东','东南','南','西南','西','西北','北','东北'][(Math.round(angle(p,q)*8/TAU)+8)%8];
function station(shard,view,plotId,name){
  const lot=view.locate(plotId),block=view.at(...lot.point);
  return sideLift(block,lot,nameId(shard,lot),name);
}
function obstacles(shard){
  const lower=[],wells=[],points=[];
  for(const line of shard.metro.lines){
    for(const rail of [line.track,line.returnTrack])if(rail)for(let i=1;i<rail.length;i++)lower.push([rail[i-1],rail[i]]);
    for(const s of line.stations)for(const g of [s,...s.exits??[]]){
      points.push({line:line.id,id:s.id,point:g.shaft,hall:!!s.hub});
      wells.push(g.shaft);
      if(g.galleryDepthM)lower.push([g.shaft,g.access.at(-2)]);
    }
  }
  for(const p of shard.passages??[]){
    wells.push(...p.ends.map(e=>e.shaft));lower.push(p.ends.map(e=>e.shaft));
  }
  return {points,clear:p=>!wells.some(q=>dist(p,q)<12)&&!lower.some(([a,b])=>near(p,a,b,9*m))};
}
// Inventory each home, job or facility once, including dwellings with
// retained capacity. The masses are planning capacities, never AFC data.
function sample(shard,places){
  const main=shard.places.find(p=>p.kind==='main'),anchor=places.get(main.id);
  const rows=[],bins=new Map(),centres=[],cellM=260,cell=cellM*m;
  const {points,clear}=obstacles(shard);
  const pos=p=>p.map(x=>Math.floor(x/cell));
  for(const p of shard.places){
    const site=places.get(p.id);
    if(!site||!['main','satellite','town'].includes(p.kind))continue;
    const core=p.id===main.id,scope=[];
    for(const r of p.blocks){
      const block=readBlock(shard,p,r);
      if(block.extension)continue;
      let best,score=-1;
      for(const l of block.lots){
        const {spec}=l;
        const [i,j]=pos(l.point),key=i+','+j;
        if(!bins.has(key))bins.set(key,{key,point:[(i+.5)*cell,(j+.5)*cell],people:0,jobs:0,service:0});
        const bin=bins.get(key);
        const people=spec.people??0,jobs=spec.workstations??0,service=spec.kind==='service'&&!jobs?spec.capacity.amount:0;
        bin.people+=people;bin.jobs+=jobs;bin.service+=service;
        const v=Math.min(500,people)+Math.min(500,jobs)+Math.min(500,service);
        if(v>score){best=l;score=v}
      }
      if(!best||score<1)continue;
      const g=sideLift(block,best,nameId(shard,best),p.name+'站');
      if(!clear(g.shaft))continue;
      const row={g,place:p.id,door:best.id,home:best.spec.kind==='housing',
        name:best.name,core,point:g.shaft,site:p.name};
      rows.push(row);scope.push(row);
    }
    if(!core&&scope.length&&site.population>=3800){
      const center=point(site);
      const nearest=scope.sort((a,b)=>dist(center,a.point)-dist(center,b.point)||sorted(a.door,b.door))[0];
      centres.push({point:nearest.point,site,nearest});
    }
  }
  const center=point(anchor);
  const view=openDistrict(shard,{cacheLimit:2048}),ground=streetGround(view);
  const core=rows.filter(r=>r.core);
  const radius=core.map(r=>dist(center,r.point)).sort((a,b)=>a-b)[Math.floor(core.length*.92)];
  function measure(row){
    if(row.catchment)return row;
    const [i,j]=pos(row.point),served=[];
    for(let x=i-2;x<=i+2;x++)for(let y=j-2;y<=j+2;y++){
      const cell=bins.get(x+','+y);
      if(cell&&dist(cell.point,row.point)<=470)served.push(cell);
    }
    let d=Infinity,connection;
    for(const stop of points){
      const k=dist(row.point,stop.point);
      if(k<d){d=k;connection=stop}
    }
    const mass=sum(served,b=>b.people+b.jobs+.35*b.service);
    Object.assign(row,{catchment:served,mass,d,connection});
    return row;
  }
  function reachable(row){
    if(row.walk===undefined){
      row.walk=walkBoth(ground,view.locate(row.door).point,row.g.point,520);
    }
    return row.walk!=null;
  }
  const buckets=new Map();
  for(const row of core){
    const key=pos(row.point).join(',');
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(row);
  }
  function snap(p,cap){
    const [i,j]=pos(p),near=[];
    for(let x=i-2;x<=i+2;x++)for(let y=j-2;y<=j+2;y++){
      for(const row of buckets.get(x+','+y)??[]){
        const gap=dist(row.point,p);
        if(gap>cap||measure(row).mass<350)continue;
        const d=row.d;
        const bonus=d<=260?Math.min(cap*.55,(270-d)*.52):d>570?35:0;
        const score=gap-bonus-10*Math.log(1+row.mass);
        near.push({row,score});
      }
    }
    return near.sort((a,b)=>a.score-b.score||sorted(a.row.door,b.row.door)).find(r=>reachable(r.row))?.row;
  }
  return {center,main,anchor,radius,view,ground,snap,centres,points,measure,reachable};
}
function screen(rows,model){
  if(rows.length<6||new Set(rows).size!==rows.length)return null;
  let total=0,max=0;
  for(let i=1;i<rows.length;i++){
    const d=dist(rows[i].point,rows[i-1].point);
    if(d<575||d>9700||d>2380&&rows[i].core&&rows[i-1].core)return null;
    total+=d;max=Math.max(max,d);
  }
  const counted=new Map(),underserved=new Map(),connect=new Set();
  for(const row of rows){
    model.measure(row);
    for(const b of row.catchment){
      counted.set(b.key,b);
      if(row.d>550)underserved.set(b.key,b);
    }
    if(row.d<=280)connect.add(row.connection.line);
  }
  const blocks=[...counted.values()];
  const people=sum(blocks,b=>b.people),jobs=sum(blocks,b=>b.jobs),service=sum(blocks,b=>b.service);
  const outside=sum([...underserved.values()],b=>b.people+b.jobs);
  if(people+jobs<1800*rows.length||outside<4000||connect.size<2)return null;
  const shape=alignment(rows.map(r=>[r.g]));
  if(!shape)return null;
  const utility=people+1.25*jobs+.2*service+.65*outside;
  const towns=sum(rows,r=>r.core?0:Math.min(35000,r.mass));
  const score=(utility+connect.size*10500+towns*2.2)/(total/1000+8)**.63;
  return {rows,shape,score,people,jobs,service,outside,maxGapM:precision(max),connections:connect.size};
}
function propose(model){
  const {center,radius,snap}=model,out=[],seen=new Set();
  function offer(rows,type){
    const selected=rows.filter(Boolean);
    const key=selected.map(r=>r.door).join('/');
    if(seen.has(key))return;
    seen.add(key);
    const proposal=screen(selected,model);
    if(proposal)out.push({...proposal,type,key});
  }
  // An outer arc connects separate rail spokes directly, without routing
  // every cross-town trip through the commercial centre. The two ends
  // remain ordinary turnbacks (the service is not a fictitious loop).
  for(const rate of [.57,.65,.74,.81,.88]){
    const r=rate*radius;
    for(const spread of [Math.PI*1.12,Math.PI*1.32,Math.PI*1.48])for(const spacing of [925,1090,1250]){
      const n=Math.round(r*spread/spacing);
      for(let k=0;k<24;k++){
        const a=(k/24)*TAU;
        const seq=Array.from({length:n+1},(_,j)=>snap(polar(center,a+spread*j/n,r),205));
        if(seq.filter(Boolean).length>=seq.length*.84)offer(seq,'orbital');
      }
    }
  }
  const towns=model.centres.filter(c=>model.reachable(c.nearest)&&model.measure(c.nearest).mass>=550);
  for(const start of towns){
    const approach=angle(start.point,center);
    for(const end of [...towns,null]){
      if(start===end||end&&start.site.id>end.site.id)continue;
      const finish=end?.point??polar(center,approach,radius*.98);
      const length=dist(start.point,finish);
      if(length<radius*1.8)continue;
      for(const offset of [-.48,-.24,0,.24,.48]){
        const via=polar(center,angle(start.point,finish)+Math.PI/2,radius*offset);
        for(const step of [890,1010,1180]){
          const targets=[start.nearest],count=Math.max(2,Math.round(dist(start.point,via)/step));
          for(let j=1;j<=count;j++)targets.push(snap(polar(via,angle(via,start.point),(count-j)*step),220));
          const last=Math.round(dist(via,finish)/step);
          for(let j=1;j<=last-(end?1:0);j++)targets.push(snap(polar(via,angle(via,finish),j*step),220));
          if(end)targets.push(end.nearest);
          offer(targets,'radial');
        }
      }
    }
  }
  return out.sort((a,b)=>b.score-a.score||sorted(a.key,b.key));
}
export function cityRow(shard,spec,{assign=false}={}){
  const view=openDistrict(shard),used=new Set();
  const groups=spec.plots.map(([plotId,name,...others])=>{
    assert(others.length<=1);
    return [plotId,...others].map(id=>{
      const lift=station(shard,view,id,name);
      assert(!used.has(lift.id));used.add(lift.id);
      return lift;
    });
  });
  const shape=alignment(groups);
  assert(shape);
  const line=buildThrough(groups,shape,spec.depthM,spec.headwayMs);
  line.name=spec.name;
  assert((assign||line.id===spec.id)&&line.district===spec.district);
  return {groups,shape,line};
}
export function installCity(shard,spec){
  const {line}=cityRow(shard,spec);
  const view=openDistrict(shard),index=recordIndex(shard);
  for(const s of line.stations)for(const g of [s,...s.exits??[]]){
    const lot=view.locate(g.plotId);
    reserveBranch(shard,view,index,lot,g);
  }
  shard.metro.lines.push(line);
  (shard.metro.crossTown??=[]).push(line.id);
  return line;
}
export function designCity(shard,places,{boundary,water}){
  const model=sample(shard,places),corridor=surveyCorridor(boundary,water,shard),options=propose(model);
  let suitable=0;
  for(const opt of options){
    const {shape,rows,people,jobs,service,outside,maxGapM,type}=opt;
    const groups=rows.map((r,i)=>{
      const district=r.core?model.main.name+bearing(model.center,r.point):r.site;
      const title=!r.home&&!/住宅|宿舍/.test(r.name)&&r.name.length<=17?r.name:district;
      return [{...r.g,name:title+'·'+(i+1)+'站'}];
    });
    const levels=corridor(groups,shape,shard.metro.lines);
    if(!levels)continue;
    const z=levels[0];suitable++;
    const raw=buildThrough(groups,shape,z,210000);
    let line;
    try{line=compileMetroLine(raw)}catch(e){if(e.message==='unsafe metro separation')continue;throw e}
    const name=type==='orbital'?model.main.name+'外缘联络线':model.main.name.replace(/市$/,'')+'市域联络线';
    const homeLinks=rows.map((q,i)=>[q.door,precision(q.walk)]);
    const spec={district:shard.district,id:raw.id,depthM:z,headwayMs:raw.headwayMs,name,
      plots:groups.map(([g])=>[g.plotId,g.name])};
    const next=structuredClone(shard);
    const installed=installCity(next,spec);
    assert.deepEqual(installed,{...raw,name});
    const links=planRailLinks(next,{boundary,water}).links;
    const ids=new Set(line.stations.map(s=>s.id));
    const connections=links.filter(e=>ids.has(e.a)||ids.has(e.b)).length;
    if(connections<2)continue;
    const ends=[line.stations[0].id,line.stations.at(-1).id];
    return {spec,report:{type,stations:line.stations.length,connections,vehicles:line.vehicles.length,
      lengthM:precision(line.lengthM),headwayMs:line.headwayMs,rideMs:nextMetroDeparture(line,...ends,0).rideMs,
      people,jobs,service,outside,maxGapM,homeLinks},options:options.length,suitable};
  }
  return {options:options.length,suitable};
}
if(import.meta.main){
  const [src,out,match]=process.argv.slice(2),{artifact,boundaries}=surveyInput(),water=hydrography(),places=demandIndex();
  const results=[];
  for(const {id,summary} of artifact.manifest.districts){
    if(match&&!id.includes(match)||!summary.streets.cityMetroPlanned)continue;
    const start=Date.now(),d=read(join(src,id+'.json')),result=designCity(d,places,{water,boundary:boundaries.get(id)});
    const {stations,connections,lengthM,vehicles,people,jobs,outside,type}=result.report??{};
    console.log(id,Math.round((Date.now()-start)/1000),result.options,result.suitable,type,stations,connections,lengthM,vehicles,people,jobs,outside);
    if(result.spec)results.push({spec:result.spec,report:result.report});
  }
  writeFileSync(out,JSON.stringify({parent:parentPin,results})+'\n',{flag:'wx'});
}
