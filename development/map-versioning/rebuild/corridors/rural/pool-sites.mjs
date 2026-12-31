// Compare the land saved by sharing an existing candidate pad with
// the extra empty running to reach it. This is a geometric comparison,
// not a dispatcher for movements across the pavement or onto a paid lot.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {retainedWorld,hydrography} from '../../settlement-audit.mjs';
import {readArtifact,put} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {ruralDirectory,ruralSiteId} from './reader.mjs';
import {roadEnvironment} from './ground.mjs';
import {frontage,frontageRun,supportSummary} from './support.mjs';
import {reserveOwners} from './conflicts.mjs';

const location=v=>v.i+'/'+v.j;
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sum=(q,f)=>q.reduce((n,v)=>n+f(v),0);
const m=n=>Math.round(n*1000)/1000;
const bands=[3000,5000,8000];
const last=bands.at(-1),span=3;
const delta=(s,x,y)=>Math.hypot(s.axisPoint[0]-x,s.axisPoint[1]-y)/24;
function estimateM(site,s){
  const [,y,,h]=site.cell;
  const x=site.inner[0]+site.inner[2]/2+(site.entryDir===2?36:-36);
  return delta(s,x,y+(site.entryDir===2?h-36:36));
}

// Reserve genuinely unallocated capacity for unmet duties before trying
// to close any candidate site. A lower bound only orders checks. Retain
// the actual two road runs and never count an untested straight line.
export function fillMissing(sites,groups,duties,road){
  const counts=new Map(sites.map(s=>[s,s.assignments.length]));
  const pending=[];
  for(const g of groups.values()){
    const missing=duties.get(g.key).missing;
    if(!missing.length)continue;
    assert(missing.every(id=>g.vehicles.includes(id)));
    const choices=[];
    for(const site of sites){
      if(site.district!==g.district||counts.get(site)>=site.capacity)continue;
      const candidates=g.stations.map(station=>({station,estimate:estimateM(site,station)}))
        .sort((a,b)=>a.estimate-b.estimate);
      if(candidates[0].estimate<=last)choices.push({site,...candidates[0]});
    }
    choices.sort((a,b)=>a.estimate-b.estimate||compare(location(a.site),location(b.site)));
    pending.push({g,missing,choices});
  }
  pending.sort((a,b)=>a.choices.length-b.choices.length||b.missing.length-a.missing.length||
    compare(a.g.key,b.g.key));
  const assigned=[];
  for(const {g,missing,choices} of pending){
    const queue=[...missing];
    let probes=0;
    for(const {site,station} of choices){
      const free=site.capacity-counts.get(site);
      if(!free)continue;
      if(!queue.length||probes++>=span)break;
      const trip=road(site,g,station);
      if(!trip||trip.steps.some(s=>s.m>last))continue;
      assert.equal(trip.dir,site.entryDir);
      const ids=queue.splice(0,free);
      assigned.push({group:g.key,district:g.district,to:location(site),ids,
        vehicleBays:site.capacity,...trip});
      counts.set(site,counts.get(site)+ids.length);
    }
  }
  return assigned;
}

function combinations(sites,groups){
  const choices=[];
  for(const donor of sites){
    const keys=new Set(donor.assignments.map(item=>item.group));
    if(keys.size!==1)continue;
    const g=groups.get(keys.values().next().value);
    const variants=[];
    for(const receiver of sites){
      if(donor===receiver||donor.assignments.length+receiver.assignments.length>receiver.capacity)continue;
      for(const station of g.stations){
        const estimate=estimateM(receiver,station);
        if(estimate<=last)variants.push({donor,receiver,g,station,estimate});
      }
    }
    variants.sort((a,b)=>a.estimate-b.estimate);
    choices.push(...variants.slice(0,span));
  }
  return choices.sort((a,b)=>a.estimate-b.estimate||a.donor.assignments.length-b.donor.assignments.length||
    compare(location(a.donor),location(b.donor)));
}

// Sharing never makes another relocation compulsory. Donor cells can
// only empty once, and a receiving pad is never vacated. This makes it
// safe to report any stricter distance band from the same decision set.
export function combinePads(sites,duties,options,road,filled=[]){
  const dead=new Set(),active=new Map(),arrivals=new Set(),moves=[];
  for(const s of sites)active.set(s,s.assignments.length);
  for(const q of filled){
    const s=sites.find(site=>location(site)===q.to);
    assert(s&&active.get(s)+q.ids.length<=s.capacity);
    active.set(s,active.get(s)+q.ids.length);arrivals.add(s);
  }
  for(const q of options){
    const {donor,receiver,g,station}=q;
    assert(donor.district===receiver.district&&donor.district===g.district&&donor!==receiver);
    if(dead.has(donor)||dead.has(receiver)||arrivals.has(donor))continue;
    const added=active.get(donor),base=active.get(receiver);
    if(added+base>receiver.capacity)continue;
    const trip=road(receiver,g,station);
    if(!trip||trip.steps.some(s=>s.m>last))continue;
    assert.equal(trip.dir,receiver.entryDir);
    const prev=duties.get(g.key).paths.find(p=>location(p)===location(donor));
    assert(prev?.ids.length===added&&donor.assignments.every(v=>prev.ids.includes(v.vehicle)));
    const ids=prev.ids;
    moves.push({group:g.key,district:g.district,from:location(donor),to:location(receiver),ids,
      priorRoundM:prev.roundM,priorRoundMs:prev.roundMs,grossM2:donor.grossM2,padM2:donor.padM2,
      vehicleBays:receiver.capacity,...trip});
    dead.add(donor);arrivals.add(receiver);
    active.set(receiver,base+added);
  }
  return moves;
}
export function measureBand(proof,moves,limitM,filled=[]){
  const placed=filled.filter(t=>t.steps.every(s=>s.m<=limitM));
  const use=moves.filter(t=>t.steps.every(s=>s.m<=limitM));
  const byCell=new Map(proof.sites.map(s=>[location(s),s.assignments.length]));
  const shifted=new Set(),newIds=new Set();
  const remaining=new Set(proof.groups?.flatMap(g=>g.missing)??[]);
  for(const q of placed){
    const n=byCell.get(q.to);
    assert(n&&n+q.ids.length<=q.vehicleBays);
    byCell.set(q.to,n+q.ids.length);
    for(const id of q.ids){assert(remaining.delete(id));newIds.add(id)}
  }
  for(const q of use){
    assert.equal(byCell.get(q.from),q.ids.length);byCell.delete(q.from);
    const first=byCell.get(q.to);
    assert(first&&first+q.ids.length<=q.vehicleBays);byCell.set(q.to,first+q.ids.length);
    for(const id of q.ids){assert(!shifted.has(id));shifted.add(id)}
  }
  const {grossM2,padM2,candidateRoundKm}=proof.summary;
  const changeM=sum(use,q=>(q.roundM-q.priorRoundM)*q.ids.length);
  const extraMs=sum(use,q=>(q.roundMs-q.priorRoundMs)*q.ids.length);
  const accessM=sum(placed,q=>q.roundM*q.ids.length);
  const supplementalKm=m(accessM/1000),supplementalHours=m(sum(placed,q=>q.roundMs*q.ids.length)/3_600_000);
  return {limitM,sites:byCell.size,shifted:shifted.size,savedSites:use.length,
    landM2:grossM2-sum(use,q=>q.grossM2),padM2:padM2-sum(use,q=>q.padM2),
    filled:newIds.size,missing:remaining.size,supplementalKm,supplementalHours,
    extraKm:m(changeM/1000),extraHours:m(extraMs/3_600_000),totalKm:m(candidateRoundKm+(changeM+accessM)/1000)};
}
export async function poolSites({root,proofPath,digest,progress=()=>{}}){
  const evidence=checked(proofPath,digest),{ruralTablePin:pin}=evidence;
  assert.deepEqual(pin.pin,approved);assert.equal(evidence.mode,'candidate-frontage-study-only');
  assert.deepEqual(supportSummary(evidence.sites,evidence.groups,evidence.shops),evidence.summary);
  const table=ruralDirectory({pin:approved,view:{pin:approved},read:k=>readFileSync(join(root,k)),ruralTablePin:pin});
  const a=readArtifact(join(import.meta.dirname,'../../rail-map'),approved);
  const original=retainedWorld(a),water=hydrography(),owners=reserveOwners();
  const duties=new Map(evidence.groups.map(q=>[q.key,q])),moves=[];
  const unmet=Map.groupBy(evidence.groups.filter(g=>g.missing.length),q=>q.district),filled=[];
  let processed=0,probes=0;
  for(const [id,sites] of Map.groupBy(evidence.sites,q=>q.district)){
    const groups=new Map();
    const keys=new Set([...sites.flatMap(s=>s.assignments.map(q=>q.group)),...(unmet.get(id)??[]).map(g=>g.key)]);
    for(const group of keys){
      if(groups.has(group))continue;
      const g=await table.group(ruralSiteId(group,0));
      assert(g.district===id&&g.fleet===duties.get(group).fleet);
      groups.set(group,g);
    }
    const options=combinations(sites,groups);
    if(options.length||unmet.has(id)){
      const env={...roadEnvironment(a.district(id),original,water),owners};
      const road=(receiver,g,s)=>{
        const [entry]=frontage(env,receiver,g.fleet,s);if(!entry)return null;
        probes++;
        return frontageRun(env,g,s,entry);
      };
      const found=fillMissing(sites,groups,duties,road);
      filled.push(...found);moves.push(...combinePads(sites,duties,options,road,found));
    }
    processed+=sites.length;progress({id,processed,probes,saved:moves.length});
  }
  const summary=bands.map(d=>measureBand(evidence,moves,d,filled));
  return {mode:'shared-pad-frontages-only',source:digest,pin:approved,ruralTablePin:pin,
    limitsM:bands,choicesPerPad:span,probes,summary,moves,filled,formalWrites:0};
}
if(import.meta.main){
  const [root,proofPath,digest,out]=process.argv.slice(2);assert(out,'TABLE SUPPORT_JSON SUPPORT_SHA256 OUT');
  let next=0;
  const data=await poolSites({root,proofPath,digest,progress:q=>{
    if(q.processed>=next){
      console.error(new Date().toISOString(),q.id,q.processed,q.probes,q.saved);
      next=q.processed+100;
    }
  }});
  console.log(put(out,data),data.summary);
}
