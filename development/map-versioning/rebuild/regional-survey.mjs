// Initial allocation only. Run against the sealed, pre-regional district
// book and the checked door survey. Output is a compact, replayable ledger.
// The regular builder consumes it without repeating a nationwide search.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {metre as m,national} from '../../../site/city2d-grid.js';
import {openDistrict,sideLift} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {readArtifact} from './artifact.mjs';
import {nationalIndex} from './build.mjs';
import {metroLine} from './metro-plan.mjs';
import {clearance} from './regional-clearance.mjs';
import {branchId,regionalLine,stationName,walkBoth} from './regional.mjs';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const key=b=>b.i+','+b.j;
const order=(a,b)=>a.cost-b.cost||(a.lot.id<b.lot.id?-1:a.lot.id>b.lot.id?1:0);

// Stand on the unnumbered side curb, preserve every parking bay and avoid
// another traveller's door. Prefer the closest available frontage with a
// measured path in both directions. Never infer a path from a radius.
export function* choices(view,ground,used,door,id,name,cap=775){
  const seen=new Set(),sites=new Set(),[x,y]=door.point;
  let nearby;
  function connected(p){
    if(!nearby){
      // A failed direct search can indicate an entire disconnected block.
      // Traverse each reachable corner once within the walk radius before
      // paying for another independent shortest-path query.
      const todo=ground.anchors(door.point).map(a=>a.node);
      nearby=new Set(todo.map(a=>a.key));
      while(todo.length){
        const current=todo.pop();
        for(const {node} of ground.neighbours(current)){
          if(nearby.has(node.key)||distance(node.p,door.point)>cap+180)continue;
          nearby.add(node.key);todo.push(node);
        }
      }
    }
    return ground.anchors(p).some(a=>nearby.has(a.node.key));
  }
  for(const radius of [35,100,260,550,750]){
    const r=m*Math.min(radius,cap),list=[];
    for(const b of view.around([x-r,y-r,2*r,2*r])){
      const k=key(b);
      if(seen.has(k))continue;
      seen.add(k);
      for(const lot of b.lots){
        if(lot.settlementId!==door.settlementId)continue;
        const lift=sideLift(b,lot,id,name),cost=distance(lift.point,door.point);
        const slot=lift.shaft.join(',');
        if(cost>cap||used.has(slot)||sites.has(slot))continue;
        sites.add(slot);
        list.push({lot,lift,k:slot,cost});
      }
    }
    for(const site of list.sort(order)){
      if(nearby&&!connected(site.lift.point))continue;
      const walk=walkBoth(ground,site.lift.point,door.point,cap);
      if(walk==null&&!nearby)connected(site.lift.point);
      if(walk!=null)yield {...site,walk};
    }
    if(radius>=cap)break;
  }
}
export function surveyRegional(shard,boundary,demands,{onError}={}){
  assert(!shard.metro?.regional);
  const rows=[],used=new Set(),numbers=new Map();
  const view=openDistrict(shard),ground=streetGround(view);
  const names=new Map(shard.places.map(p=>[p.id,p]));
  const paths=clearance(boundary,shard.metro?.lines??[]);
  function plan(req){
    const {sourceDoor:source,kind,goals,walk=false,marine=false}=req;
    const a=view.locate(source);
    assert(a,source);
    if(walk)return [kind,source,goals[0]];
    const id=branchId(kind,a);
    // Reserve enough time and distance for the longest certified end of
    // this catchment, including the deepest possible lift and hall.
    const cap=kind==='local'?Math.floor(690-(req.maxWalkM??500)):260;
    const starts=choices(view,ground,used,a,id+'-from',stationName(names.get(a.settlementId),0,kind==='local'?source:null),cap);
    const origins=[];
    for(const goal of goals){
      const b=view.locate(goal);
      assert(b,goal);
      const slot=(numbers.get(b.settlementId)??0)+1;
      const ends=choices(view,ground,used,b,id+'-to',stationName(names.get(b.settlementId),slot));
      const targets=[];
      // Expand the product one row and column at a time. Exhaust small
      // communities, but put a deterministic cap on dense downtown searches.
      for(let n=0;n<144;n++){
        if(!origins[n]){
          const p=starts.next().value;
          if(p)origins.push(p);
          if(!origins.length)return null;
        }
        const q=ends.next().value;
        if(!q&&!targets.length)break;
        if(q)targets.push(q);
        if(!q&&!origins[n])break;
        for(let i=0;i<=n;i++)for(const [p,q] of [[origins[i],targets[n]],...(i===n?[]:[[origins[n],targets[i]]])]){
          if(!p||!q||p.k===q.k)continue;
          const z=paths.depth(p.lift.shaft,q.lift.shaft,marine,793-Math.max(p.walk,q.walk));
          if(!z)continue;
          const l=regionalLine(metroLine,req,a,b,[p.lift,q.lift],z);
          paths.reserve(l);
          used.add(p.k);used.add(q.k);
          numbers.set(b.settlementId,slot);
          return [kind,a.id,b.id,p.lot.id,q.lot.id,z,slot];
        }
      }
    }
    return null;
  }
  for(const req of demands){
    if(process.env.TRACE_ROUTES)console.error('survey',req.district,req.sourceDoor);
    const row=plan(req);
    if(!row){
      if(!onError)throw Error('no reserved approach '+req.sourceDoor);
      onError(req);
    }else rows.push(row);
  }
  return rows;
}

export function ruralRequests(checked){
  const rows=readFileSync(checked,'utf8').trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(rows.length,5477);
  assert.equal(new Set(rows.map(r=>r.settlement)).size,rows.length);
  return rows.map(r=>{
    assert.ok(r.checked&&r.existingLines.length===0&&r.metroDoors===0&&
      (!r.direct&&r.walkDoors===0||r.direct&&r.walkDoors===r.homes));
    return {kind:'rural',district:r.district,sourceDoor:r.sourceDoor,
      goals:r.direct?[r.direct.goal]:[r.retailDoor,...r.alternatives.map(q=>q.retailDoor)],
      walk:!!r.direct,marine:r.feeder.mode==='渡轮'};
  });
}
export function formatLedger({format,basePin,baseDigests,districts}){
  const body=Object.entries(districts).map(([id,rows])=>
    JSON.stringify(id)+':[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]');
  return '{"format":'+format+',"basePin":'+JSON.stringify(basePin)+',"baseDigests":'+JSON.stringify(baseDigests)+',"districts":{\n'+body.join(',\n')+'\n}}\n';
}
export function writeRegionalSurvey(root,checked,output,more=[]){
  const a=readArtifact(root);
  const {base}=nationalIndex();
  const byDistrict=Map.groupBy([...ruralRequests(checked),...more],r=>r.district);
  const failures=[],ledger={},levels={};
  let done=0,targets=0;
  for(const {districtId:id,payload} of base.shards){
    const requests=byDistrict.get(id)??[];
    if(!requests.length)continue;
    const rows=surveyRegional(a.district(id),payload.boundary,requests,{
      onError:r=>{console.error('unresolved',r.district,r.sourceDoor,r.goals[0]);failures.push(r)}
    });
    ledger[id]=rows;
    for(const r of rows)levels[r[5]??'walk']=(levels[r[5]??'walk']??0)+1;
    targets+=rows.length;
    if(++done%25===0)console.error(done,'districts',targets,'reservations');
  }
  assert.equal(done,byDistrict.size);
  assert.equal(failures.length,0,'unassigned regional routes');
  const baseDigests=Object.fromEntries(a.manifest.districts.map(s=>[s.id,s.digest]));
  const data={format:2,basePin:a.pin,baseDigests,districts:ledger};
  writeFileSync(output,formatLedger(data),{flag:'wx'});
  return {targets,levels,districts:done};
}
export function localRequests(requests,groups){
  const rows=file=>readFileSync(file,'utf8').trim().split('\n').map(line=>JSON.parse(line));
  const members=new Map(rows(groups).filter(g=>g.sourceDoor&&!g.reason).map(g=>[g.sourceDoor,g]));
  const more=rows(requests);
  assert.equal(more.length,members.size);
  for(const req of more){
    const g=members.get(req.sourceDoor);
    assert(req.kind==='local'&&g&&g.district===req.district&&g.maxWalkM>=0&&g.maxWalkM<=500);
    req.maxWalkM=g.maxWalkM;
    members.delete(req.sourceDoor);
  }
  return more;
}
if(import.meta.main){
  const [root,checked,output,...local]=process.argv.slice(2);
  assert.ok(national&&output&&local.length%2===0,'expected pre-regional root, checked rural rows, output, optional pairs of local requests and memberships');
  const more=[];
  while(local.length)more.push(...localRequests(local.shift(),local.shift()));
  console.log(JSON.stringify(writeRegionalSurvey(root,checked,output,more)));
}
