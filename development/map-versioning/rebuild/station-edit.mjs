// The child is a subtraction from the sealed rail survey. Re-numbering
// survivors, rerunning greedy tunnel placement or touching parking would
// break old trips. Only the retired side lifts use negative curb slots.
import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetRect} from '../../../site/city2d-rebuild-block.js';
import {streetId} from '../../../site/city2d-rebuild-streets.js';
import {metre} from '../../../site/city2d-grid.js';
import {certifySettlementLinks} from './settlement-plan.mjs';
import {applyLinks} from './station-options.mjs';
import {dependencies} from './station-policy.mjs';

export function removeLifts(shard,retiring){
  const ids=new Set();
  for(const l of retiring){
    assert(l.id.startsWith('xlr-')&&!l.undersea&&l.stations.length===2);
    for(const s of l.stations){
      assert(!s.hub&&!s.exits?.length&&!ids.has(s.id),'shared or multiple-exit platform');
      ids.add(s.id);
    }
  }
  const found=new Set();
  for(const place of shard.places)for(const r of place.blocks){
    if(!r[9])continue;
    const all=Array.isArray(r[9][0])?r[9]:[r[9]];
    const kept=all.filter(([slot,id])=>{
      if(!ids.has(id))return true;
      assert(slot<0&&!found.has(id),'duplicate or numbered parking lift '+id);
      found.add(id);return false;
    });
    if(kept.length===all.length)continue;
    assert.equal(r.length,10);
    if(kept.length)r[9]=kept.length===1?kept[0]:kept;
    else r.length=r[8]?9:8;
  }
  assert.deepEqual(found,ids,'unmatched curb lift');
  return ids;
}

function hints(shard,edits,users){
  const m=shard.metro,view=openDistrict(shard),used=new Map();
  const available=new Map(m.lines.map(l=>[l.id,l]));
  function resolve(s){
    const shop=view.locate(s.targetDoor);
    assert(shop,'missing destination');
    if(!s.line){assert.equal(s.line,null);return {line:null,targetDoor:shop.id,destination:shop.settlementId}}
    const line=available.get(s.line);
    assert(line&&s.entryId!==s.exitId&&[s.entryId,s.exitId].every(id=>line.stations.some(g=>g.id===id)));
    return {line:s.line,entryId:s.entryId,exitId:s.exitId,targetDoor:shop.id,destination:shop.settlementId};
  }
  const results=[];
  for(const r of m.regional){
    const e=edits.get(r.line);
    if(!e){results.push(r);continue}
    assert.equal(e.row.kind,r.kind);
    const {option}=e;
    if(r.kind==='rural'){
      assert(!option.overrides);
      const service=resolve(option.service);
      results.push({...r,...service});
    }else{
      assert.equal(r.kind,'local');
      for(const u of users.get(r.line)){
        assert(!used.has(u.id));used.set(u.id,r.line);
      }
    }
  }
  m.regional=results;
  const routes=[],doors=[],walks=[],index=new Map();
  for(const [home,i] of shard.shopping.doors){
    const original=shard.shopping.routes[i],edit=edits.get(original[0]);
    let route=original;
    if(edit){
      assert.equal(used.get(home),original[0]);used.delete(home);
      const {option}=edit;
      const s=resolve(option.overrides?.[home]??option.service);
      if(!s.line){walks.push([home,s.targetDoor]);continue}
      route=[s.line,s.entryId,s.exitId,s.targetDoor];
    }
    assert(available.has(route[0]));
    const key=JSON.stringify(route);
    if(!index.has(key))index.set(key,routes.push(route)-1);
    doors.push([home,index.get(key)]);
  }
  assert.equal(used.size,0,'uncounted members');
  assert.equal(doors.length+walks.length,shard.shopping.doors.length);
  shard.shopping={routes,doors,...(walks.length?{walks}:{})};
}

function bounds(points,pad=3*metre){
  const xx=points.map(p=>p[0]),yy=points.map(p=>p[1]);
  const l=Math.floor(Math.min(...xx)-pad),r=Math.ceil(Math.max(...xx)+pad);
  const t=Math.floor(Math.min(...yy)-pad),b=Math.ceil(Math.max(...yy)+pad);
  return [l,t,r-l,b-t];
}
function affected(source,removed,users,edits,addition,passages){
  const district=source.district,view=openDistrict(source),changes=[];
  const area=(box,plots=[],streets=[])=>({district,bounds:box,plots:[...new Set(plots)].sort(),streets});
  for(const l of removed){
    const plots=users.get(l.id).flatMap(u=>[u.id,u.shop]);
    const {option}=edits.get(l.id);
    plots.push(option.service.targetDoor);
    for(const id of dependencies(option)){
      const retained=source.metro.lines.find(q=>q.id===id);
      for(const s of retained.stations)plots.push(s.plotId);
    }
    const points=[...l.track,...l.returnTrack??[]];
    for(const id of new Set(plots))points.push(view.locate(id).point);
    changes.push({kind:'line',id:l.id,layer:'transit',before:area(bounds(points,15*metre),plots),after:null});
    for(const s of l.stations)changes.push({kind:'station',id:s.id,layer:'streets',
      before:area(bounds([s.point,s.shaft]),[s.plotId]),after:null});
  }
  for(const p of passages)changes.push({kind:'street',id:p.id,layer:'streets',before:null,
    after:area(bounds(p.path),p.ends.map(e=>e.plotId),[p.id])});
  for(const [i,j,k] of addition.roads){
    const id=streetId(i,j,k),[x,y,w,h]=streetRect(i,j,1-k,k),pad=16*metre;
    const bridge=addition.bridges.some(q=>streetId(...q.edge)===id);
    changes.push({kind:bridge?'bridge':'street',id,layer:'streets',before:null,
      after:area([x-pad,y-pad,w+2*pad,h+2*pad],[],[id])});
  }
  return changes;
}
export function rebuildDistrict(source,ref,items,users,ctx){
  assert(items.length&&ref.id===source.district);
  const {boundary,constraints}=ctx;
  const work=applyLinks(source,items,ctx),{addition,passages}=work;
  const shard=structuredClone(work.shard),summary=structuredClone(ref.summary),stats=summary.streets;
  const edits=new Map(items.map(q=>[q.row.line,q]));
  assert.equal(edits.size,items.length);
  const m=shard.metro,removed=m.lines.filter(l=>edits.has(l.id));
  assert.equal(removed.length,edits.size);
  for(const {row,option} of items){
    assert(!row.reason&&row.district===ref.id&&users.get(row.line).length>0);
    for(const id of dependencies(option))assert(!edits.has(id),'replacement retired');
  }
  const retired=removeLifts(shard,removed);
  m.lines=m.lines.filter(l=>!edits.has(l.id));
  hints(shard,edits,users);
  assert.deepEqual(m.lines,source.metro.lines.filter(l=>!edits.has(l.id)));
  assert.deepEqual(shard.passages?.slice(0,source.passages?.length??0)??[],source.passages??[]);
  const out=JSON.stringify(shard);
  for(const id of [...retired,...edits.keys()])assert(!out.includes(JSON.stringify(id)),'dangling service '+id);
  const old=openDistrict(source),fresh=openDistrict(shard);
  for(const l of removed)for(const stop of l.stations){
    const a=old.locate(stop.plotId),b=fresh.locate(stop.plotId);
    assert.deepEqual(a,b,'removed a bay or changed a plot');
    assert(!fresh.at(...stop.point)?.stations?.some(s=>s.id===stop.id));
  }
  const tracks=removed.reduce((n,l)=>n+l.lengthM+l.returnLengthM,0);
  stats.railLengthM-=tracks;
  stats.metroLines=m.lines.length;
  stats.stationLifts-=retired.size;
  const regional=m.lines.filter(l=>l.id.startsWith('xlr-'));
  stats.regionalLines=regional.length;
  stats.regionalTrackM=regional.reduce((n,l)=>n+(l.lengthM+l.returnLengthM),0);
  stats.regionalSingleTracks=regional.filter(l=>!l.returnTrack).length;
  stats.localRoutes=m.regional.filter(r=>r.kind==='local').length;
  stats.ruralWalks=m.regional.filter(r=>r.kind==='rural'&&r.line===null).length;
  const reused=m.regional.filter(r=>r.kind==='rural'&&r.entryId).length;
  if(reused)stats.ruralReuses=reused;
  assert.equal(stats.regionalLines+stats.ruralWalks+reused,m.regional.length);
  stats.shoppingDoors=shard.shopping.doors.length;
  stats.shoppingRoutes=shard.shopping.routes.length;
  if(shard.shopping.walks)stats.explicitWalks=shard.shopping.walks.length;
  if(passages.length){
    stats.passages=shard.passages.length;stats.passageLifts=2*stats.passages;
    stats.passageM=shard.passages.reduce((n,p)=>n+p.distanceM,0);
  }
  if(addition.roads.length){
    const roads=certifySettlementLinks(shard,{boundary},constraints);
    assert.equal(roads.settlementRoads,(stats.settlementRoads??0)+addition.roads.length);
    assert.equal(roads.settlementBridges,(stats.settlementBridges??0)+addition.bridges.length);
    Object.assign(stats,roads);
  }
  assert(same(shard.legacy,source.legacy)&&same(shard.specs,source.specs)&&
    same(m.links,source.metro.links)&&same(m.access,source.metro.access));
  const changes=affected(source,removed,users,edits,addition,passages);
  return {shard,summary,removed,changes,addition,passages};
}
