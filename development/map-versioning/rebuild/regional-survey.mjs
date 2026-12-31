// Initial allocation only. Run against the sealed, pre-regional district
// book and the checked door survey. Output is a compact, replayable ledger.
// The regular builder consumes it without repeating a nationwide search.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {national} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {readArtifact} from './artifact.mjs';
import {nationalIndex} from './build.mjs';
import {metroLine} from './metro-plan.mjs';
import {clearance} from './regional-clearance.mjs';
import {branchId,regionalLine,stationName,walkBoth} from './regional.mjs';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {surveyStoreId,surveyReferenceId} from './shopping-targets.mjs';
import {choices} from './regional-sites.mjs';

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
    if(walk){
      const shop=view.locate(surveyStoreId(shard.district,goals[0]));
      assert(kind==='rural'&&isRetailStore(shop?.spec),'unverified direct walk');
      return [kind,source,shop.id];
    }
    const id=branchId(kind,a);
    // Reserve enough time and distance for the longest certified end of
    // this catchment, including the deepest possible lift and hall.
    const cap=kind==='local'?Math.floor(690-(req.maxWalkM??500)):260;
    const starts=choices(view,ground,used,a,id+'-from',stationName(names.get(a.settlementId),0,kind==='local'?source:null),cap);
    const origins=[];
    for(const goal of goals){
      // Keep reserved street sites even when the input has already
      // replaced an old hospitality address with the verified market.
      const target=kind==='gap'?goal:surveyStoreId(shard.district,goal);
      const ref=kind==='local'?surveyReferenceId(shard.district,source,goal):goal;
      const shop=view.locate(target),site=ref===target?shop:view.locate(ref);
      assert(shop&&site&&shop.settlementId===site.settlementId,'unverified station site '+goal);
      if(kind!=='gap'&&!isRetailStore(shop.spec))continue;
      const slot=(numbers.get(shop.settlementId)??0)+1;
      const ends=choices(view,ground,used,site,id+'-to',stationName(names.get(shop.settlementId),slot));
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
          if(shop.id!==site.id&&walkBoth(ground,shop.point,q.lift.point,793-z)==null)continue;
          const l=regionalLine(metroLine,req,a,shop,[p.lift,q.lift],z);
          paths.reserve(l);
          used.add(p.k);used.add(q.k);
          numbers.set(shop.settlementId,slot);
          return [kind,a.id,shop.id,p.lot.id,q.lot.id,z,slot];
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
