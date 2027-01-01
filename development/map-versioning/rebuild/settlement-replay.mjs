// CITY_NATIONAL=1 node development/map-versioning/rebuild/settlement-replay.mjs BASE [--resurvey] [--output NEW_FILE]
// Recompute all links from the measured 296-district parent. --resurvey also
// rebuilds the compact list of disconnected block groups from all real roads.
// No activation, simulation advancement, registration or personal save input.
import {readFileSync,writeFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {blockKey,blockCoords,metre,national} from '../../../site/city2d-grid.js';
import {streetX,streetY,walkLine} from '../../../site/city2d-rebuild-block.js';
import {riverAxes,lakeSurfaces} from '../../../site/city2d-rebuild-links.js';
import {readArtifact,hash} from './artifact.mjs';
import {siteConstraints} from './land.mjs';
import {auditSettlements,hydrography,retainedWorld} from './settlement-audit.mjs';
import {topologyDigest,prepareSettlementLinks,certifySettlementLinks,settlementParent} from './settlement-plan.mjs';

const world=f=>JSON.parse(readFileSync(new URL('../../../design/world/'+f,import.meta.url)));
const order=(a,b)=>a<b?-1:a>b?1:0;
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};

// Encode only ranges of original block ordinals. No new numbering scheme
// or copied door, fixture or household data enters the survey.
function pack(indices) {
  const out=[];
  for(const i of indices){
    if(out.length&&out.at(-2)+out.at(-1)===i)out[out.length-1]++;
    else out.push(i,1);
  }
  return out;
}
function unpack(runs){
  const result=[];
  assert(Array.isArray(runs)&&runs.length>0&&runs.length%2===0,'invalid catchment ranges');
  for(let i=0;i<runs.length;i+=2){
    const a=runs[i],n=runs[i+1];
    assert(Number.isSafeInteger(a)&&Number.isSafeInteger(n)&&a>=0&&n>0&&a+n<=1000000,'invalid block ordinal');
    for(let k=0;k<n;k++)result.push(a+k);
  }
  return result;
}
export function catalogueEntry(row,cases){
  const groups=cases.map(q=>[q.id,q.pieces.map(pack)]);
  return {district:row.district,topology:row.topology,groups,footways:row.footways};
}
export function encodeSettlementInventory(rows) {
  const districts=[...rows].sort((a,b)=>order(a.district,b.district));
  const revision=settlementParent.revision,digest=hash({revision,districts});
  return '{"revision":'+JSON.stringify(revision)+',"digest":'+JSON.stringify(digest)+',"districts":[\n'+
    districts.map(q=>JSON.stringify(q)).join(',\n')+'\n]}\n';
}

function incisions(shard,water) {
  const cells=new Set(),vertices=new Set(),edges=[];
  for(const p of shard.places)for(const [i,j,nx,ny] of p.blocks)
    for(let y=j;y<=j+ny;y++)for(let x=i;x<=i+nx;x++){
      const k=blockKey(x,y);
      vertices.add(k);
      if(x<i+nx&&y<j+ny)cells.add(k);
    }
  for(const [i,j,axis] of shard.metro?.links??[]){
    vertices.add(blockKey(i,j));vertices.add(blockKey(i+1-axis,j+axis));
  }
  for(const k of vertices){
    if(cells.has(k))continue;
    const {i,j}=blockCoords(k);
    for(const axis of [0,1]){
      if(cells.has(blockKey(i-axis,j-1+axis))||!vertices.has(blockKey(i+1-axis,j+axis)))continue;
      for(const d of [-walkLine,0,walkLine]){
        const at=(x,y)=>[streetX(x)+axis*d,streetY(y)+(1-axis)*d];
        if(water(at(i,j),at(i+1-axis,j+axis))){edges.push([i,j,axis]);break}
      }
    }
  }
  return edges;
}

export function replaySettlementLinks(root,{resurvey=false,output,progress}={}){
  assert(national&&metre===24,'CITY_NATIONAL=1 required');
  const parent=readArtifact(root,settlementParent);
  const inventory=JSON.parse(readFileSync(new URL('./settlement-roads.json',import.meta.url)));
  assert(inventory.revision===parent.pin.revision&&
    hash({revision:inventory.revision,districts:inventory.districts})===inventory.digest,'invalid parent or surveyed roads');
  const prior=new Map(inventory.districts.map(d=>[d.district,d]));
  if(resurvey){
    const rows=auditSettlements(root,{native:true,progress:(id)=>progress?.('survey',id)});
    for(const q of rows.settlements){
      const entry=prior.get(q.district)?.groups.find(([id])=>id===q.id);
      const groups=q.components>1?q.joins.pieces.map(p=>pack(p.indices)):undefined;
      assert(isDeepStrictEqual(entry?.[1],groups),'disputed component membership '+q.id);
    }
  }
  const retained=retainedWorld(parent),water=hydrography();
  const boundaries=new Map(world('administrative-boundaries.geojson').features.map(p=>[p.id,p.geometry]));
  const hydrology=world('hydrology.json');
  assert(isDeepStrictEqual(riverAxes,hydrology.rivers.map(r=>r.path.map(p=>p.slice(0,2))))&&
    isDeepStrictEqual(lakeSurfaces,hydrology.lakes.map(q=>q.slice(1,5))),'changed water survey');
  const constraints=siteConstraints(hydrology,world('transport-network.json'));
  const districts=[],totals={};
  for(const {id} of parent.manifest.districts){
    const shard=parent.district(id),source=prior.get(id),implicit=incisions(shard,water);
    assert(!shard.footways,'parent already includes connections');
    if(!source){assert(!implicit.length,'unverified water crossing in '+id);continue}
    const input={boundary:boundaries.get(id)};
    const cases=source.groups.map(([place,pieces])=>({district:id,id:place,pieces:pieces.map(unpack)}));
    const topology=topologyDigest(shard);
    assert(topology===source.topology,'changed district geometry '+id);
    const footways=prepareSettlementLinks(shard,cases,implicit,input,constraints,retained);
    shard.footways=footways;
    const stats=certifySettlementLinks(shard,input,constraints);
    for(const [k,v] of Object.entries(stats))totals[k]=(totals[k]??0)+v;
    const row=catalogueEntry({district:id,topology,footways},cases);
    assert(isDeepStrictEqual(source,row),'non-reproducible route '+id);
    districts.push(row);
    progress?.('replay',id);
  }
  const encoded=encodeSettlementInventory(districts);
  assert(encoded===encodeSettlementInventory(inventory.districts),'inventory mismatch after replay');
  if(output)writeFileSync(output,encoded,{flag:'wx'});
  return {revision:parent.pin.revision,digest:inventory.digest,districts:districts.length,...totals};
}

if(import.meta.main){
  const extra=process.argv.slice(3),ix=extra.indexOf('--output');
  let n=0;
  const result=replaySettlementLinks(process.argv[2],{resurvey:extra.includes('--resurvey'),
    output:ix<0?null:extra[ix+1],progress:(phase,id)=>{if(++n%20===0)console.error(phase,n,id)}});
  console.log(JSON.stringify(result));
}
