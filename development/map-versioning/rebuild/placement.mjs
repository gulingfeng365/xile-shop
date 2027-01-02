import {metre,pixelsPerKm,national} from '../../../site/city2d-grid.js';
import {mapFormat,requireId,verifySpec,verifyLot} from '../../../site/city2d-map-contract.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetX,streetY,streetRect,pitch,rowDepth,sideSetback,overlaps} from '../../../site/city2d-rebuild-block.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {landIndex} from './land.mjs';
import {planHousing} from './housing.mjs';
import {planServices,bindServiceAllocation} from './services.mjs';

const order=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const entries=['city','variant','sector','schoolIndex','schoolStage','terminalMode','officeCode',
  'branch','sunnyMall','lodging','rural','core','lotId'];
function catalogue(shard) {
  const specs=new Map(),doors=new Set();
  return ({count,spec,legacy})=>{
    if(!Number.isSafeInteger(count)||count<1)throw Error('invalid run');
    if(!specs.has(spec)){
      specs.set(spec,shard.specs.length);
      shard.specs.push(verifySpec(spec));
    }
    let code=specs.get(spec);
    if(legacy){
      const {id,district,name}=legacy;
      if(count!==1||doors.has(id)||district!==shard.district||requireId(id).startsWith('xlb-'))
        throw Error('unmatched original building');
      doors.add(id);
      // Only public venue tags are part of the deliverable. Do not serialize
      // keys, survey rows, player addresses or assignment/ownership evidence.
      const meta=Object.fromEntries(entries.filter(k=>legacy[k]!=null).map(k=>[k,legacy[k]]));
      code=-shard.legacy.push([id,code,name??null,meta]);
    }
    return {count,code,width:pitch(spec),depth:rowDepth(spec),point:legacy?.point};
  };
}

// Interleave facilities with their catchment. Retained doors are placed
// before infill, and large footprints before smaller ones in each cohort.
// A run stays compressed even in the largest city.
function programme(runs,encode) {
  const groups=[[],[],[],[]];
  for(const r of runs){
    const k=r.legacy?0:r.spec.kind==='service'?1:r.spec.type==='detached'?3:2;
    groups[k].push(encode(r));
  }
  const rows=groups.map(items=>{
    items.sort((a,b)=>b.width-a.width||b.depth-a.depth);
    const total=items.reduce((s,r)=>s+r.count,0);
    return {items,total,left:total,head:0};
  });
  let left=rows.reduce((s,r)=>s+r.left,0);
  function priorities(){
    return rows.filter(g=>g.left).sort((a,b)=>{
      if(a===rows[0])return -1;
      if(b===rows[0])return 1;
      return b.left*a.total-a.left*b.total;
    });
  }
  function first(){
    const g=priorities()[0];
    return g?.items[g.head];
  }
  function take(w,d){
    for(const g of priorities()){
      // In very large legacy catalogues all identical designs form a run of
      // singletons. Skip directly to a narrower frontage when necessary.
      for(let k=g.head;k<g.items.length;){
        const r=g.items[k];
        if(r.count&&r.width<=w&&r.depth<=d){
          r.count--;g.left--;left--;
          while(g.head<g.items.length&&!g.items[g.head].count)g.head++;
          return r;
        }
        if(r.width>w){
          let lo=k+1,hi=g.items.length;
          while(lo<hi){
            const mid=(lo+hi)>>>1;
            if(g.items[mid].width>w)lo=mid+1;else hi=mid;
          }
          k=lo;
        }else k++;
      }
    }
    return null;
  }
  return {first,take,remaining:()=>left};
}

function orientations(w,h,first) {
  const ok=(length,depth)=>length>=2*sideSetback+first.width&&depth>=sideSetback+first.depth;
  return [ok(w,h),ok(h,w)];
}
function rowPair(site,queue) {
  const {i,j,nx,ny}=site,[,,w,h]=streetRect(i,j,nx,ny),first=queue.first();
  const [horizontal,vertical]=orientations(w,h,first);
  if(!horizontal&&!vertical)throw Error('infeasible orientation');
  // Favour a long street face. Vary the direction at square/near-square
  // blocks, including fronts facing all four compass directions.
  const axis=vertical&&(!horizontal||h>w||Math.abs(w-h)<360&&(i+3*j)%4<2)?1:0;
  const length=axis?h:w,depth=axis?w:h;
  const a=[],b=[];
  const span=length-2*sideSetback;
  let da=sideSetback,db=sideSetback,wa=span,wb=span;
  // Balance both frontages before filling short gaps in either row.
  for(;;){
    const nextA=()=>queue.take(wa,depth-db),nextB=()=>queue.take(wb,depth-da);
    const preferA=wa>=wb;
    let r=preferA?nextA():nextB(),isA=preferA;
    if(!r){r=preferA?nextB():nextA();isA=!preferA}
    if(!r)break;
    if(isA){a.push(r.code);wa-=r.width;da=Math.max(da,r.depth)}
    else {b.push(r.code);wb-=r.width;db=Math.max(db,r.depth)}
  }
  return (i+j)%2?[axis,b,a]:[axis,a,b];
}

function sitePicker(land,place) {
  const [cx,cy]=place.center.map(n=>n*pixelsPerKm);
  const rural=['village','hamlet','dispersed'].includes(place.kind);
  const northSouth=([...place.id].reduce((s,c)=>s+c.charCodeAt(0),0)&1)===0;
  const urban=northSouth?[[2,3],[3,2]]:[[3,2],[2,3]];
  const big=[...urban,[2,2]],small=[[2,2],...urban],infill=[[2,1],[1,2],[1,1],[3,1],[1,3]];
  const stores=new Map(),additional=new Map();
  function options(nx,ny,step) {
    const key=nx+','+ny+','+step;
    if(!stores.has(key)){
      const rows=land.sites(place.id,nx,ny,step?1:nx,step?1:ny);
      for(const p of rows){
        p.x=streetX(p.i)+nx*420;p.y=(streetY(p.j)+streetY(p.j+ny))/2;
        p.d=(p.x-cx)**2+(p.y-cy)**2;
      }
      rows.sort((a,b)=>b.d-a.d||b.i-a.i||b.j-a.j);
      stores.set(key,rows);
    }
    return stores.get(key);
  }
  function find(first,remaining) {
    const sizes=rural||remaining<7?small:big;
    const fits=([nx,ny])=>orientations(nx*840,ny*720,first).some(Boolean);
    const near=sizes.filter(fits),ends=infill.filter(fits);
    for(const step of [false,true])for(const [nx,ny] of step?[...near,...ends]:near){
      const candidates=options(nx,ny,step);
      // The closest valid old frontage wins, without assigning an address
      // by proximity. The permanent identifier was already fixed upstream.
      if(first.point&&candidates.length){
        const [x,y]=first.point;
        let index=-1,d=Infinity;
        for(let k=0;k<candidates.length;k++){
          const p=candidates[k],distance=(p.x-x)**2+(p.y-y)**2;
          if(distance<d&&land.vacant(p.i,p.j,nx,ny)&&
             orientations(nx*840,streetY(p.j+ny)-streetY(p.j),first).some(Boolean)){
            d=distance;index=k;
          }
        }
        if(index>=0)return candidates.splice(index,1)[0];
      }
      while(candidates.length){
        const p=candidates.pop();
        if(land.vacant(p.i,p.j,nx,ny)&&orientations(nx*840,streetY(p.j+ny)-streetY(p.j),first).some(Boolean))return p;
      }
    }
    for(const [nx,ny] of [...near,...ends]){
      const key=nx+','+ny;
      if(!additional.has(key))additional.set(key,land.additionalSites([cx,cy],nx,ny));
      const stream=additional.get(key);
      for(let p=stream.next().value;p;p=stream.next().value){
        if(orientations(nx*840,streetY(p.j+ny)-streetY(p.j),first).some(Boolean))return p;
      }
    }
    throw Error('no land for '+place.id+' remaining '+remaining+' required '+first.width+'x'+first.depth);
  }
  return find;
}

export function auditBlock(block,stats) {
  const {lots,roads,walks,crossings,aprons,envelope:[,,w,h]}=block;
  const fixed=[...roads,...walks,...crossings,...aprons];
  const bays=[];
  for(let i=0;i<lots.length;i++){
    const b=verifyLot(lots[i]);
    if(fixed.some(r=>overlaps(r,b.rect))||
       lots.some((c,j)=>j<i&&overlaps(c.parcel,b.parcel))||
       !blockClear(block,b.point,b.sidewalk)||!blockClear(block,b.sidewalk,b.corner))
      throw Error('obstructed doorway or occupied land '+b.id);
    for(const bay of b.bays){
      if(fixed.some(r=>overlaps(r,bay))||bays.some(r=>overlaps(r,bay))||
         lots.some(c=>overlaps(c.rect,bay)||overlaps(c.approach,bay)))throw Error('overlapping parking '+b.id);
      bays.push(bay);
    }
    stats.facing[b.facing]++;
  }
  stats.blocks++;stats.buildings+=lots.length;stats.parking+=bays.length;
  stats.landM2+=w*h/metre**2;
  if(block.extension){stats.extraBlocks++;stats.extraBuildings+=lots.length;stats.extraAreaM2+=w*h/metre**2}
}
export const emptyStats=()=>({blocks:0,buildings:0,parking:0,landM2:0,extraBlocks:0,
  extraBuildings:0,extraAreaM2:0,facing:{N:0,E:0,S:0,W:0}});

// Unbound service doors belong to the closest actual polygon in their
// original district. A small village next to the capital cannot absorb the
// capital's institutions merely because its centroid happens to be nearer.
function assignServices(services,land,settlements) {
  const sorted=[...settlements].sort(order);
  return services.map(row=>{
    if(row.settlementId)return row;
    let settlementId,best=Infinity;
    for(const {id} of sorted){
      const d=land.shapes.get(id).distance2(row.point,best);
      if(d<best){best=d;settlementId=id}
      if(!d)break;
    }
    return row.use==='healthcare'&&row.settlementId==null&&typeof settlementId==='string'&&settlementId?
      bindServiceAllocation(row,settlementId):{...row,settlementId};
  });
}

export function planDistrict(input,constraints) {
  if(!national)throw Error('CITY_NATIONAL=1 required');
  const {district,settlements,boundary,footprints,landCells,housing,services}=input;
  const land=landIndex({boundary,footprints,landCells,constraints,expansionKm2:district.constructionKm2.expansion});
  const homes=planHousing(input),facilities=planServices({...input,services:assignServices(services,land,settlements)});
  const shard={format:mapFormat,district:district.id,state:district.stateId,city:district.cityId,
    legacy:[],specs:[],places:[]};
  const encode=catalogue(shard),stats=emptyStats();
  const byPlace=Object.groupBy([...homes.runs,...facilities.runs],r=>r.settlementId);
  for(const s of [...settlements].sort(order)){
    const place={id:s.id,name:s.name,kind:s.kind,highWater:0,blocks:[]};
    const queue=programme(byPlace[s.id]??[],encode),find=sitePicker(land,s);
    while(queue.remaining()){
      const site=find(queue.first(),queue.remaining());
      const {i,j,nx,ny,extra}=site;
      land.reserve(i,j,nx,ny,extra);
      const rows=rowPair(site,queue);
      const record=[i,j,nx,ny,...rows,place.highWater+1];
      if(extra)record.push(1);
      const block=readBlock(shard,place,record);
      auditBlock(block,stats);
      place.highWater=block.end-1;
      place.blocks.push(record);
    }
    shard.places.push(place);
  }
  if(stats.buildings!==homes.summary.buildings+facilities.summary.buildings||
     Math.abs(stats.extraAreaM2-land.extraAreaM2())>.01||
     shard.legacy.length!==housing.length+services.length)throw Error('district reconciliation failed');
  return {shard,summary:{housing:homes.summary,services:facilities.summary,streets:stats}};
}
