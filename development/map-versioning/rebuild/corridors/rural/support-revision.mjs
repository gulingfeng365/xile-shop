// Reuse an isolated land survey only at the same physical stops and on
// the same map. These are anonymous alternatives, never assigned property.
// A wider model has to pass the road and frontage survey in its own right.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {put,load,readArtifact} from '../../artifact.mjs';
import {retainedWorld,hydrography} from '../../settlement-audit.mjs';
import {ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {approved,checked} from '../evidence.mjs';
import {odDigest} from '../rural-roads.mjs';
import {roadEnvironment} from './ground.mjs';
import {reserveOwners} from './conflicts.mjs';
import {frontage,frontageRun,workshopAccess,supportSummary} from './support.mjs';
import {signedGroup} from './window-build.mjs';
import {recoverTrip} from './airport.mjs';

const byCell=q=>q.i+'/'+q.j;
const byKey=rows=>new Map(rows.map(q=>[q.key,q]));
const ident=p=>p.siteId;
function book(root,digest){
  const scan=checked(join(root,'survey.json'),digest),pin=scan.ruralTablePin;
  assert.deepEqual(pin.pin,approved);assert.equal(scan.inputs.od,odDigest);
  const study=load(join(root,'study.json'),scan.study);
  const manifest=load(join(root,pin.key),pin);
  assert.deepEqual(manifest.pin,approved);assert.deepEqual(manifest.stats,scan.stats);
  const routes=new Map(manifest.routes.map(r=>[r.group,r]));
  const fleets=byKey(study.fleet);
  assert.equal(routes.size,scan.stats.groups);assert.equal(fleets.size,routes.size);
  for(const [key,q] of fleets){
    assert.equal(routes.get(key).tag,q.dispatchTag);
    assert.equal(q.vehicles,q.vehicleIds.length);
  }
  return {root,digest,scan,pin,study,fleets,routes};
}

export function compatibleFleet(before,after){
  assert.equal(before.key,after.key);assert.equal(before.district,after.district);
  assert.equal(before.city,after.city);assert(after.vehicles.length<=before.vehicles.length);
  assert.equal(before.stations.length,after.stations.length);
  for(const [i,p] of before.stations.entries()){
    const {door,...a}=p,{door:changed,...b}=after.stations[i];
    assert.deepEqual(a,b,'re-survey moved curb or platform '+p.siteId);
  }
  assert.equal(before.calls.length,after.calls.length);
  for(const [i,p] of before.calls.entries()){
    const q=after.calls[i];
    for(const k of ['from','to','service','length'])assert.equal(p[k],q[k]);
    assert.equal(p.rows.length,q.rows.length);
    for(let j=0;j<p.rows.length;j++)for(let k=1;k<5;k++)assert.equal(p.rows[j][k],q.rows[j][k]);
  }
  const past=ruralModel(before.fleet),next=ruralModel(after.fleet);
  return next.halfLength<=past.halfLength&&next.halfWidth<=past.halfWidth?'contained':'remeasure';
}

export function stageAssignments(sites,rows){
  const current=new Map(sites.map(s=>[byCell(s),{...s,assignments:[]}]));
  const old=new Map(sites.map(s=>[byCell(s),s]));
  assert.equal(current.size,sites.length);
  const occupied=new Set(),reassignments=[];
  for(const q of rows)for(const path of q.paths){
    const id=byCell(path),before=old.get(id),site=current.get(id);
    assert(site&&site.district===q.district&&path.ids.length>0);
    const model=ruralModel(q.fleet);
    const next=site.assignments.length;
    const reserved=path.priorIds??path.ids;
    assert.equal(reserved.length,path.ids.length);
    for(const [i,vehicle] of path.ids.entries()){
      assert(!occupied.has(vehicle));occupied.add(vehicle);
      const bay=site.bays[next+i];
      assert(bay[2]>=2*model.halfWidth&&bay[3]>=2*model.halfLength);
      const p=before.assignments[path.bayStart+i];
      assert.deepEqual(p,{group:q.key,vehicle:reserved[i]});
      if(p.vehicle!==vehicle||path.bayStart!==next)reassignments.push(
        {group:q.key,cell:id,from:path.bayStart+i,to:next+i,prior:p.vehicle,vehicle});
      site.assignments.push({group:q.key,vehicle});
    }
    assert(site.assignments.length<=site.capacity);
    assert(site.capacity<site.bays.length);
    path.bayStart=next;delete path.priorIds;
  }
  const active=[...current.values()].filter(s=>s.assignments.length);
  return {active,reassignments};
}

function checkVehicles(q,f){
  assert.equal(q.key,f.key);assert.equal(q.district,f.district);assert.equal(q.fleet,f.fleet);
  assert.equal(q.depotTransferM,null);assert.equal(q.maintenanceM,null);
  const ids=[...q.paths.flatMap(p=>p.ids),...q.missing];
  assert.equal(ids.length,f.vehicles);
  assert.deepEqual(new Set(ids),new Set(f.vehicleIds));
}
function editRow(prior,base,target,stats,context){
  const key=prior.key,old=base.fleets.get(key),now=target.fleets.get(key);
  checkVehicles(prior,old);
  const a=base.routes.get(key),b=target.routes.get(key);
  if(a.digest===b.digest){
    assert.deepEqual(a,b);assert.deepEqual(old,now);stats.identical++;
    return structuredClone(prior);
  }
  const before=signedGroup(base.root,a),after=signedGroup(target.root,b);
  assert.deepEqual(old.vehicleIds,before.vehicles);assert.deepEqual(now.vehicleIds,after.vehicles);
  const mode=compatibleFleet(before,after);
  stats[mode]++;stats.unneeded+=before.vehicles.length-after.vehicles.length;
  const row={...prior,fleet:after.fleet,paths:[],missing:[]};
  const queue=after.vehicles.slice();
  for(const p of prior.paths){
    if(!queue.length)break;
    const n=Math.min(p.ids.length,queue.length);
    recoverTrip(p,before);
    let proof=p;
    if(mode==='remeasure'){
      const {env,sites}=context(),site=sites.get(byCell(p));
      const stop=after.stations.find(s=>ident(s)===p.siteId);
      const entry=frontage(env,site,after.fleet,stop).find(r=>r.dir===p.dir);
      const run=entry&&frontageRun(env,after,stop,entry);
      if(!run){stats.quarantined.push({group:key,site:byCell(p),sign:p.siteId});continue}
      proof={...p,...run};
    }
    recoverTrip(proof,after);
    row.paths.push({...proof,ids:queue.splice(0,n),priorIds:p.ids.slice(0,n)});
  }
  row.missing=queue;
  if(mode==='remeasure'&&prior.workshop){
    const {env,shops}=context();
    row.workshop=workshopAccess(env,after,shops);
    if(!row.workshop)stats.workshopRemoved++;
  }
  if(row.workshop)recoverTrip(row.workshop,after);
  checkVehicles(row,now);
  return row;
}
export function revisedFrontages({root,digest,priorRoot,priorDigest,frontages,frontageDigest,progress=()=>{}}){
  const base=book(priorRoot,priorDigest),now=book(root,digest);
  const old=checked(frontages,frontageDigest);
  assert.equal(old.mode,'candidate-frontage-study-only');assert.deepEqual(old.pin,approved);
  assert.deepEqual(old.ruralTablePin,base.pin);assert.equal(old.digest,priorDigest);
  assert.deepEqual(old.summary,supportSummary(old.sites,old.groups,old.shops));
  assert.equal(old.groups.length,base.fleets.size);
  assert.deepEqual(new Set(base.fleets.keys()),new Set(now.fleets.keys()));
  assert.deepEqual(new Set(old.groups.map(p=>p.key)),new Set(base.fleets.keys()));
  const map=readArtifact(join(import.meta.dirname,'../../rail-map'),approved);
  const groups=[],sites=new Map(old.sites.map(p=>[byCell(p),p]));
  const stats={identical:0,contained:0,remeasure:0,unneeded:0,quarantined:[],workshopRemoved:0};
  let original,owners,water,threshold=500;
  for(const [district,rows] of Map.groupBy(old.groups,q=>q.district)){
    let state;
    const context=()=>{
      if(!state){
        original??=retainedWorld(map);water??=hydrography();owners??=reserveOwners();
        const env={...roadEnvironment(map.district(district),original,water),original,owners};
        state={env,sites,shops:old.shops.filter(s=>s.district===district)};
      }
      return state;
    };
    for(const q of rows)groups.push(editRow(q,base,now,stats,context));
    if(groups.length>=threshold){progress({groups:groups.length,...stats});threshold+=500}
  }
  const {active,reassignments}=stageAssignments(old.sites,groups);
  const summary=supportSummary(active,groups,old.shops);
  assert.equal(summary.vehicles,now.scan.stats.vehicles);
  assert.equal(summary.groups,now.scan.stats.groups);
  assert.equal(summary.vehicles+stats.unneeded,old.summary.vehicles);
  assert.equal(stats.identical+stats.contained+stats.remeasure,summary.groups);
  const comparison={priorDigest,frontageDigest,prior:old.summary,stats,reassignments,formalWrites:0};
  return {mode:old.mode,pin:approved,limits:old.limits,digest,ruralTablePin:now.pin,
    summary,sites:active,groups,shops:old.shops,comparison};
}

if(import.meta.main){
  const [root,digest,priorRoot,priorDigest,frontages,frontageDigest,out]=process.argv.slice(2);
  assert(out,'TABLE SURVEY_SHA PRIOR_TABLE PRIOR_SHA FRONTAGES FRONTAGE_SHA OUT');
  const result=revisedFrontages({root,digest,priorRoot,priorDigest,frontages,frontageDigest,
    progress:q=>console.error(new Date().toISOString(),JSON.stringify(q))});
  console.log(put(out,result),result.summary,result.comparison.stats);
}
