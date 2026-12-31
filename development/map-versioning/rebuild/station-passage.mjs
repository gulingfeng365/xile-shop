// An optional short accessible underpass for a disconnected block. A
// proposal is never applied until all affected doors can walk both ways.
// Re-use the original foundation, tunnel and shaft clearance checks.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {openDistrict,sideLift} from '../../../site/city2d-rebuild-district.js';
import {passageGeometry} from '../../../site/city2d-rebuild-passage.js';
import {planFootway} from '../../../site/city2d-rebuild-itinerary.js';
import {metre} from '../../../site/city2d-grid.js';
import {choices} from './regional-sites.mjs';
import {reserveBranch,recordIndex} from './regional.mjs';
import {passageSites} from './passage-plan.mjs';
import {readArtifact} from './artifact.mjs';
import {nationalIndex} from './build.mjs';
import {hydrography} from './settlement-audit.mjs';
import {parentPin,serviceProof,demandByLine,dist,precision} from './station-scan.mjs';

const maxM=800;
const bound=(p,q)=>(Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1]))/metre;
const maxTunnelM=300;
function sites(shard,boundary){
  const ctx=passageSites(shard,{boundary});
  for(const p of shard.passages??[])ctx.reserve(p);
  return ctx;
}
// The permanent id depends on the original door pair, not serial order.
function design(shard,row){
  const {source:settlement,origin:from,store:to}=row;
  assert(row.kind==='local'&&row.source===row.target);
  const name=row.name.split('—')[0].replace(/站$/,'')+'人行地道';
  const end=(k,lot,block)=>sideLift(block,lot,'xlp-'+from+'-'+to+(k?'-b':'-a'),name+(k?'商店口':'住宅口'));
  const tube=ends=>passageGeometry({district:shard.district,settlement,from,to,name,ends});
  return {end,tube};
}
export function addStationPassage(shard,boundary,row,plots,water=hydrography()){
  const ctx=sites(shard,boundary),{view}=ctx,{end,tube}=design(shard,row);
  const lots=plots.map(id=>view.locate(id));
  const ends=lots.map((lot,i)=>{
    assert.equal(lot.settlementId,row.source,'outside the settlement');
    return end(i,lot,view.at(...lot.point));
  });
  const p=tube(ends),[a,b]=ends.map(e=>e.shaft);
  assert(!water(a,b)&&p.distanceM<=maxTunnelM&&ctx.available(a,b),'invalid pedestrian clearance');
  ctx.reserve(p);
  const index=recordIndex(shard);
  for(const [i,lot] of lots.entries())reserveBranch(shard,view,index,lot,ends[i]);
  (shard.passages??=[]).push(p);
  const final=openDistrict(shard);
  for(const e of p.ends)assert.deepEqual(final.at(...e.point)?.stations?.find(g=>g.id===e.id),e);
  return p;
}

export function findStationPassage(shard,boundary,row,users,water,limit=36,optimize=false){
  if(row.kind!=='local'||row.source!==row.target||row.maximumDirectM>maxM-12)return null;
  const ctx=sites(shard,boundary),{view,ground,used}=ctx;
  const homes=users.map(u=>view.locate(u.id)),shop=view.locate(row.store);
  assert(users.every(q=>q.shop===shop.id)&&homes.length===row.homes);
  const {tube}=design(shard,row);
  const source=view.locate(row.origin),targets=[source,shop];
  const far=homes.toSorted((a,b)=>bound(b.point,shop.point)-bound(a.point,shop.point));
  const near=[[],[]];
  for(const [i,door] of targets.entries()){
    const points=new Set();
    for(const seed of i?[door]:new Set([far[0],door,far.at(-1)])){
      let n=0;
      for(const slot of choices(view,ground,used,seed,'xlp-'+row.origin+'-'+row.store+(i?'-b':'-a'),'人行地道',270)){
        if(++n>limit)break;
        if(points.has(slot.k))continue;
        points.add(slot.k);
        const low=i?slot.walk:Math.max(...homes.map(h=>bound(h.point,slot.lift.point)));
        if(low+dist(slot.lift.shaft,targets[1-i].point)+12<=maxM||i){
          const mean=i||!optimize?low:homes.reduce((n,h)=>n+bound(h.point,slot.lift.point)*h.spec.units,0)/row.units;
          near[i].push({...slot,low,mean});
        }
      }
    }
    if(!near[i].length)return null;
  }
  const links=[];
  for(const a of near[0])for(const b of near[1]){
    const length=dist(a.lift.shaft,b.lift.shaft)+16.5;
    if(length>maxTunnelM||length+a.low+b.low>maxM)continue;
    links.push({a,b,score:length*(optimize?1.01:1.3)+a.mean+b.low});
  }
  links.sort((a,b)=>a.score-b.score);
  let runs=0,best=null;
  const weight=new Map(homes.map(h=>[h.id,h.spec.units]));
  const paths=new Map();
  function walk(a,b,opts){
    const key=a.join(',')+'/'+b.join(',');
    if(!paths.has(key))paths.set(key,ground.walk(a,b,opts));
    return paths.get(key);
  }
  for(const {a,b} of links){
    if(!ctx.available(a.lift.shaft,b.lift.shaft)||water(a.lift.shaft,b.lift.shaft))continue;
    if(runs++>=(optimize?48:20))break;
    const p=tube([a.lift,b.lift]),g={...ground,walk,passages:[...shard.passages??[],p]};
    // Try the most difficult home first. Test the same route planner
    // as directions() instead of assuming a reversible street network.
    const walks=[];
    for(const h of far){
      const plans=[];
      for(const [from,to] of [[h,shop],[shop,h]]){
        const q=planFootway({pin:parentPin,from,to,ground:g});
        if(!q||q.distanceM>maxM)break;
        plans.push(q);
      }
      if(plans.length<2)break;
      walks.push({home:h.id,outM:precision(plans[0].distanceM),backM:precision(plans[1].distanceM),
        tube:plans.some(q=>q.legs.some(l=>l.lineId===p.id))});
    }
    if(walks.length===homes.length&&walks.some(q=>q.tube)){
      const result={line:row.line,plots:[a.lot.id,b.lot.id],shop:shop.id,lengthM:precision(p.distanceM),walks};
      if(!optimize)return result;
      const score=walks.reduce((n,w)=>n+(w.outM+w.backM)*weight.get(w.home),0)/(2*row.units);
      if(!best||score<best.score)best={score,result};
    }
  }
  return best?.result??null;
}
if(import.meta.main){
  const [root,doors,file,dest,cap='1000',bucket='0',split='1']=process.argv.slice(2);
  const art=readArtifact(root,parentPin),proof=serviceProof(art,doors),water=hydrography();
  const boundaries=new Map(nationalIndex().base.shards.map(r=>[r.districtId,r.payload.boundary]));
  const scan=JSON.parse(readFileSync(file));assert.deepEqual(scan.pin,parentPin);
  const rows=scan.lines.filter(r=>!r.reason&&r.kind==='local'&&r.source===r.target&&r.maximumDirectM<=788&&r.separationM<Number(cap));
  const districts=Map.groupBy(rows,r=>r.district);
  let checked=0,n=0,found=0;
  writeFileSync(dest,'',{flag:'wx'});
  for(const [district,requests] of districts){
    if((n++)%Number(split)!==Number(bucket))continue;
    const shard=art.district(district),{users}=demandByLine(shard,proof(district)),results=[];
    for(const row of requests){
      checked++;
      const p=findStationPassage(shard,boundaries.get(district),row,users.get(row.line),water);
      if(p){results.push(p);found++}
    }
    writeFileSync(dest,JSON.stringify({district,results})+'\n',{flag:'a'});
    if(n%12===1)console.log({n,checked,found});
  }
  console.log({checked,found});
}
