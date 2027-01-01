// Candidate supply land and two-way road access to its frontage only.
// No driveway across a pavement, vehicle use, service slot or title is
// created here. Maintenance and deadhead amounts therefore remain null.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {put,load} from '../../artifact.mjs';
import {retainedWorld,hydrography} from '../../settlement-audit.mjs';
import {walkLine} from '../../../../../site/city2d-rebuild-block.js';
import {ruralBerth,checkedRuralBerth} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {checked,approved} from '../evidence.mjs';
import {ruralSource,districtAt} from '../rural-roads.mjs';
import {verifyRuralStop,ruralDirectory,ruralSiteId} from './reader.mjs';
import {availableCell,serviceLand,nearCells,workshopDoors} from './land.mjs';
import {roadEnvironment} from './ground.mjs';
import {reserveOwners,pathLimits,sweeps} from './conflicts.mjs';
import {directedLeg} from './survey.mjs';
import {berthChoices} from './berth.mjs';
import {trace} from './trace.mjs';

const round=n=>Math.round(n*1000)/1000;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/24;
const sum=(q,f)=>q.reduce((a,b)=>a+f(b),0);
const touch=(a,b)=>a.left<=b.right&&b.left<=a.right&&a.top<=b.bottom&&b.top<=a.bottom;
const limits={gridRings:15,probes:5,shareRangeM:1400};
export function frontage(env,cell,fleet,stop){
  const [x,y,w,h]=cell.cell,m=cell.inner[0]+cell.inner[2]/2,n=y+h/2;
  const sides=[[[m,y+96],[m,y+walkLine]],[[x+w-96,n],[x+w-walkLine,n]],
    [[m,y+h-96],[m,y+h-walkLine]],[[x+96,n],[x+walkLine,n]]];
  const candidates=[];
  for(const [dir,[street,anchor]] of sides.entries()){
    // The longer road face opens onto the full 8 m aisle. Sites sharing a
    // frontage cannot silently move their only proposed street crossing.
    if(dir%2||cell.entryDir!=null&&cell.entryDir!==dir)continue;
    const q=ruralBerth(fleet,dir,street);
    if(!q||districtAt(q.axisPoint)!==env.district||
      !checkedRuralBerth(env.g,{...q,anchor},fleet))continue;
    if(env.grid.edge(q.prev,q.next).width<24)continue;
    candidates.push({anchor,...q});
  }
  return candidates.sort((a,b)=>distance(a.axisPoint,stop.axisPoint)-distance(b.axisPoint,stop.axisPoint));
}

export function frontageRun(env,group,station,entry){
  const {fleet}=group;
  const steps=[];
  for(const [from,to] of [[entry,station],[station,entry]]){
    const trip=directedLeg(env,fleet,from,to,{tries:4});
    if(trip.reason)return null;
    const leg=trace(from,to,trip.turns);
    const route={fleet,period:leg.travel+9000,vehicles:[group.vehicleId],calls:[{...leg,offset:0}]};
    const path=pathLimits(route),owners=env.owners.filter(r=>touch(path,r));
    if(owners.length)for(const p of sweeps(route))if(owners.some(b=>touch(p,b)))return null;
    steps.push({turns:trip.turns,m:round(trip.length/24),ms:trip.travel});
  }
  const {dir,axisPoint}=entry;
  return {dir,axisPoint,siteId:station.siteId,street:station.street,steps,
    roundM:round(sum(steps,q=>q.m)),roundMs:sum(steps,q=>q.ms)};
}
function choices(env,group,anchors,sites){
  const candidates=[],shared=[];
  for(const s of group.stations){
    for(const site of sites){
      if(site.assignments.length>=site.capacity)continue;
      const [x,y,w,h]=site.cell,gap=distance([x+w/2,y+h/2],s.street);
      if(gap<=limits.shareRangeM)shared.push({s,site,gap});
    }
    const id=anchors.get(s.anchorId);
    assert(id);
    let available=0;
    for(const [i,j] of nearCells(s.street,limits.gridRings)){
      const cell=availableCell(env,id,i,j);if(!cell)continue;
      const [x,y,w,h]=cell.cell,gap=distance([x+w/2,y+h/2],s.street);
      candidates.push({s,site:{settlement:id,district:env.district,...cell,assignments:[]},gap});
      if(++available>=limits.probes)break;
    }
  }
  const sort=(a,b)=>a.gap-b.gap;
  return [shared.sort(sort),candidates.sort(sort)];
}
function assign(env,group,anchors,sites){
  const waiting=group.vehicles.slice(),paths=[];
  const assignTo=(site,trip)=>{
    const room=site.capacity-site.assignments.length;
    const count=Math.min(room,waiting.length);
    const ids=waiting.splice(0,count);
    const bayStart=site.assignments.length;
    for(const vehicle of ids)site.assignments.push({group:group.key,vehicle});
    paths.push({i:site.i,j:site.j,bayStart,ids,...trip});
  };
  for(const list of choices(env,group,anchors,sites)){
    if(!waiting.length)break;
    let examined=0;
    for(const {site,s} of list){
      if(!waiting.length||examined>=limits.probes)break;
      const shared=site.assignments.length>0;
      if(!shared&&!env.land.vacant(site.i,site.j,1,1))continue;
      if(site.assignments.length>=site.capacity)continue;
      const entries=frontage(env,site,group.fleet,s);
      if(!entries.length)continue;
      examined++;
      for(const entry of entries){
        const run=frontageRun(env,group,s,entry);
        if(!run)continue;
        if(!shared){
          env.land.reserve(site.i,site.j,1,1);
          site.entryDir=entry.dir;
          if(entry.dir===2)for(const bay of site.bays)bay[1]=site.inner[1];
          sites.push(site);
        }
        assignTo(site,run);break;
      }
    }
  }
  return {key:group.key,district:group.district,fleet:group.fleet,paths,missing:waiting,
    depotTransferM:null,maintenanceM:null};
}

export function workshopAccess(env,group,shops){
  if(!shops.length)return null;
  const ranking=shops.flatMap(t=>group.stations.map(s=>({s,t,d:distance(s.street,t.sidewalk)})))
    .sort((a,b)=>a.d-b.d);
  const attempts=new Set();
  for(const {s,t} of ranking){
    if(attempts.has(t.id))continue;
    attempts.add(t.id);
    if(!env.g.clear(t.sidewalk,t.point,9))continue;
    const [entry]=berthChoices(env.g,env.district,{id:t.id,point:t.sidewalk},{fleet:group.fleet,limit:1});
    if(!entry)continue;
    const result=frontageRun(env,group,s,entry);
    if(result)return {door:t.id,...result};
  }
  return null;
}

export function supportSummary(sites,groups,shops){
  const routes=groups.flatMap(q=>q.paths);
  const assigned=sum(routes,p=>p.ids.length);
  const missing=sum(groups,q=>q.missing.length);
  const total=sum(routes,p=>p.roundM*p.ids.length);
  const ids=sites.flatMap(s=>s.assignments.map(v=>v.vehicle)).sort();
  assert.equal(new Set(ids).size,assigned);assert.equal(ids.length,assigned);
  assert.deepEqual(ids,routes.flatMap(q=>q.ids).sort());
  assert.equal(new Set(sites.map(s=>[s.i,s.j].join('/'))).size,sites.length);
  const expected=new Set([...ids,...groups.flatMap(g=>g.missing)]);
  assert.equal(expected.size,assigned+missing);
  assert(sites.every(s=>s.assignments.length<=s.capacity));
  return {groups:groups.length,vehicles:assigned+missing,assigned,missing,
    groupsComplete:groups.filter(q=>!q.missing.length).length,
    lots:sites.length,sharedLots:sites.filter(s=>new Set(s.assignments.map(v=>v.group)).size>1).length,
    grossM2:sum(sites,s=>s.grossM2),padM2:sum(sites,s=>s.padM2),
    candidateRoundKm:round(total/1000),meanRoundM:assigned?round(total/assigned):null,
    maxRoundM:Math.max(0,...routes.map(q=>q.roundM)),workshops:shops.length,
    workshopFrontage:groups.filter(q=>q.workshop).length,verifiedServiceBays:0,
    authorizedLots:0,maintenanceM:null,depotTransferM:null};
}
export async function supportStudy({od,root,digest,progress=()=>{},limit}){
  const scan=checked(join(root,'survey.json'),digest),{ruralTablePin}=scan;
  assert.deepEqual(ruralTablePin.pin,approved);
  const table=ruralDirectory({ruralTablePin,pin:approved,view:{pin:approved},read:k=>readFileSync(join(root,k))});
  const study=load(join(root,'study.json'),scan.study);
  const {a,rows}=ruralSource(od);
  const original=retainedWorld(a),water=hydrography(),lands=serviceLand(),owners=reserveOwners();
  const anchors=new Map();
  for(const q of rows)if(!q.protect.length){
    const [r]=q.pairs;
    anchors.set(r.entry,r.from);anchors.set(r.exit,r.to);
  }
  const sites=[],groups=[],shops=[];
  const refs=Map.groupBy(limit?study.fleet.slice(0,limit):study.fleet,q=>q.district);
  for(const ref of a.manifest.districts){
    if(limit&&!refs.has(ref.id))continue;
    const s=a.district(ref.id),workshops=workshopDoors(s);
    shops.push(...workshops);
    if(!refs.has(ref.id))continue;
    const env={...roadEnvironment(s,original,water),original,owners,land:lands(s)};
    const at=Object.assign(async()=>env.g,{districtAt:(x,y)=>districtAt([x,y])});
    const local=[];
    for(const f of refs.get(ref.id).slice().sort((a,b)=>b.vehicles-a.vehicles)){
      const group=await table.group(ruralSiteId(f.key,0));
      assert(group?.dispatchTag===f.dispatchTag&&group.district===ref.id);
      for(const s of group.stations)assert(await verifyRuralStop(original,s,at,group));
      const row=assign(env,group,anchors,local);
      row.workshop=workshopAccess(env,group,workshops);
      groups.push(row);
    }
    sites.push(...local);progress(groups,sites,ref.id);
  }
  const summary=supportSummary(sites,groups,shops);
  if(!limit){
    assert.equal(summary.vehicles,scan.stats.vehicles);
    assert.equal(summary.groups,scan.stats.groups);
  }
  return {mode:limit?'diagnostic':'candidate-frontage-study-only',pin:approved,limits,digest,
    ruralTablePin,summary,sites,groups,shops};
}
if(import.meta.main){
  const [od,root,digest,out,n]=process.argv.slice(2);
  assert(out,'supply OD ROOT TRUSTED_SURVEY_SHA256 OUT [limit]');
  let next=0;
  const result=await supportStudy({od,root,digest,limit:n?+n:0,progress:(rows,sites,id)=>{
    if(rows.length>=next){
      console.error(new Date().toISOString(),id,rows.length,sites.length,sum(rows,q=>q.missing.length));
      next=rows.length+100;
    }
  }});
  console.log(put(out,result),result.summary);
}
