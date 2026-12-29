// Initial allocation only. Run against the sealed, pre-regional district
// book and the checked door survey. Output is a compact, replayable ledger.
// The regular builder consumes it without repeating a nationwide search.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {metre as m,national} from '../../../site/city2d-grid.js';
import {openDistrict,stationLift} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {readArtifact} from './artifact.mjs';
import {nationalIndex} from './build.mjs';
import {metroLine} from './metro-plan.mjs';
import {clearance} from './regional-clearance.mjs';
import {branchId,regionalLine,stationName,walkBoth} from './regional.mjs';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const key=b=>b.i+','+b.j;
const order=(a,b)=>a.cost-b.cost||(a.lot.id<b.lot.id?-1:a.lot.id>b.lot.id?1:0);

// Keep one free sidewalk lift per block, preserve every old bay and avoid
// another traveller's door. Prefer the closest available frontage with a
// measured path in both directions. Never infer a path from a radius.
function* choices(view,ground,used,door,id,name){
  const seen=new Set(),[x,y]=door.point;
  for(const radius of [35,100,260,550,750]){
    const r=m*radius,list=[];
    for(const b of view.around([x-r,y-r,2*r,2*r])){
      const k=key(b);
      if(used.has(k)||seen.has(k)||b.stations?.length)continue;
      seen.add(k);
      for(const lot of b.lots){
        if(lot.bays.length<2||lot.settlementId!==door.settlementId||!lot.id.startsWith('xlb-'))continue;
        const lift=stationLift(lot,id,name),cost=distance(lift.point,door.point);
        list.push({lot,lift,k,cost});
      }
    }
    for(const site of list.sort(order)){
      const walk=walkBoth(ground,site.lift.point,door.point,775);
      if(walk!=null)yield {...site,walk};
    }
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
    const starts=choices(view,ground,used,a,id+'-from',stationName(names.get(a.settlementId)));
    const origins=[];
    for(const goal of goals){
      const b=view.locate(goal);
      assert(b,goal);
      const slot=(numbers.get(b.settlementId)??0)+1;
      const ends=choices(view,ground,used,b,id+'-to',stationName(names.get(b.settlementId),slot));
      const targets=[];
      // Expand the product one row and column at a time. Exhaust small
      // communities, but put a deterministic cap on dense downtown searches.
      for(let n=0;n<40;n++){
        if(!origins[n]){
          const p=starts.next().value;
          if(p)origins.push(p);
        }
        const q=ends.next().value;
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
export function formatLedger({format,basePin,districts}){
  const body=Object.entries(districts).map(([id,rows])=>
    JSON.stringify(id)+':[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]');
  return '{"format":'+format+',"basePin":'+JSON.stringify(basePin)+',"districts":{\n'+body.join(',\n')+'\n}}\n';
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
  const data={format:1,basePin:a.pin,districts:ledger};
  writeFileSync(output,formatLedger(data),{flag:'wx'});
  return {targets,levels,districts:done};
}
if(import.meta.main){
  assert.ok(national&&process.argv.length===5,'expected pre-regional root, checked rural rows and output');
  console.log(JSON.stringify(writeRegionalSurvey(...process.argv.slice(2))));
}
