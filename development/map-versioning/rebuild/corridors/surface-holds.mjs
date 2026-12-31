// CITY_NATIONAL=1 node corridors/surface-holds.mjs FIRST FIRST_PIN_SHA HOLD HOLD_SHA NEXT NEXT_PIN_SHA OUT [PREVIOUS PREVIOUS_SHA]
// No operator table is activated by this comparison. Keep disabled stop
// addressability, walking, mechanical timing and passenger access separate.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact,put,hash,sha} from '../artifact.mjs';
import {retainedWorld,hydrography} from '../settlement-audit.mjs';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {approved,checked} from './evidence.mjs';
import {linkSources} from './surface-index.mjs';
import {checkProtected} from './surface-proofs.mjs';
import {cityBuses,exclusions,activeStops,changeSet,districtGeometry,siteDigest} from './surface-bundle.mjs';
import {coverRules,walking,compiler,retiredPairs,resolveJourney,unchangedWitness} from './surface-cover.mjs';

const sum=(rows,f)=>rows.reduce((n,q)=>n+f(q),0);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sources=runtime=>{
  const refs=['surface-cover.mjs','surface-time.mjs','surface-bundle.mjs','../../../../site/city2d-rebuild-itinerary.js'];
  const current=Object.fromEntries(Object.entries(runtime.digests)
    .filter(([n])=>!n.endsWith('/bus-seal.mjs')&&!n.endsWith('/bus-survey.mjs')));
  return {...current,...Object.fromEntries(refs.map(n=>[n,sha(readFileSync(join(import.meta.dirname,n)))]))};
};
// Two inspected changes to this exact fixture preserve existing witnesses.
// The first only tries a neighbouring pavement if *no* old connector
// exists. The second guards unpaid visits flagged retired, a state no
// successful timing probe constructs. A new geometry or clock never
// inherits the old positive proofs without another independent review.
const additive=[
  ['site/city2d-rebuild-link-ground.js',
    'b39e8fd1d83c5c2a42b9291a3b696ae2b305313345ebb87c5922bd7b7367512c',
    'dc1069c581adf9a516f95c5fdd440a03ec8990c2057d7a32852c826036b4fbc7',true],
  ['site/city2d-rebuild-link-visit.js',
    '0fc85c93bd576c8f5b1c33231071e86c9794f342843440e2198174a2c752b517',
    '31dad6e91890d452ef99616eb0328e337e517a0bb4715b4442795649be9eed6c',false]
];
export function sourceChanges(current,prior){
  const versions=[{components:current,approaches:false}];
  for(const [name,old,now,approaches] of additive){
    if(current[name]!==now)continue;
    for(const q of versions.slice())
      versions.push({components:{...q.components,[name]:old},approaches:q.approaches||approaches});
  }
  const match=versions.find(v=>hash(v.components)===prior);
  assert(match,'rerun against the original timetable and street source before comparing revisions');
  return match.approaches;
}
export function counts(items){
  const stops=new Set(),complete=new Set(),seen=new Set();
  let legs=0,bare=0,met=0,ride=0,tram=0,resumed=0,faster=0,walkShort=0,near=0;
  let oldMs=0,afterMs=0,allWalkMs=0;
  for(const q of items){
    for(const s of q.stops){assert(!seen.has(s.siteId));seen.add(s.siteId)}
    for(const j of q.journeys)for(const i of [0,1]){
      const foot=j.direct?.[i],transit=j.route?.times?.[i];
      const {meanMs:before}=j.nominal[i];
      const k=i?j.to:j.from;
      legs++;
      if(foot){bare++;if(foot.m<=800)walkShort++;allWalkMs+=foot.ms}
      if(transit){
        ride++;if(j.route.mode==='tram')tram++;if(j.route.resumed)resumed++;
        if(Math.max(transit.firstM,transit.lastM)<=400)near++;
        stops.add(k);
      }
      if(!foot&&!transit)continue;
      complete.add(k);
      const best=Math.min(foot?.ms??Infinity,transit?.meanMs??Infinity);
      met++;if(best<=before)faster++;
      oldMs+=before;afterMs+=best;
    }
  }
  return {groups:items.length,stops:seen.size,directions:legs,walk:bare,walk800:walkShort,
    directRide:ride,approaches400:near,bus:ride-tram,tram,resumed,rideSigns:stops.size,
    completeSigns:complete.size,covered:met,unknown:legs-met,notSlower:faster,
    priorMeanMs:met?Math.ceil(oldMs/met):null,bestWitnessMeanMs:met?Math.ceil(afterMs/met):null,
    walkingMeanMs:bare?Math.ceil(allWalkMs/bare):null};
}
function previousRecords(input,basis,components){
  if(!input)return {prior:new Map(),approaches:false};
  const old=checked(input.path,input.digest);
  assert.equal(old.mode,'withheld-bus-access');
  const approaches=sourceChanges(components,old.basis.source);
  assert.deepEqual(old.basis,{...basis,source:old.basis.source});
  assert.deepEqual(old.summary,counts(old.groups));assert.equal(old.summary.groups,basis.held);
  const groups=new Map(old.groups.map(q=>[q.key,q]));assert.equal(groups.size,basis.held);
  return {prior:groups,approaches};
}
function neighbours(active,signs){
  return active.filter(s=>signs.some(q=>Math.hypot(q.point[0]-s.point[0],q.point[1]-s.point[1])<=coverRules.approachM*24));
}
function revision(book,active){
  return hash(active.map(v=>[v.key,v.siteId,v.point,v.name,v.mode==='bus'?book.routes.get(v.key).digest:null]));
}
export async function compareHolds({base,pin,removed,exclusionDigest,next,selected,previous,progress=()=>{},limit,
    extensionRoot}){
  const runtime=await linkSources();
  let first,current,held,suppressed;
  if(extensionRoot){
    // The additional 12 short turns have a separate group and passenger
    // denominator. Never revisit or duplicate the original 268 groups.
    checkProtected(extensionRoot,{inspect:(audit,prior)=>{
      if(!prior)return;
      first=audit.raw;suppressed=audit.held;current=audit.candidate;
      held=new Set([...suppressed].filter(k=>!prior.held.has(k)));
      exclusionDigest=audit.entry.separation;
    }});
    if(next)current=cityBuses(next,selected,first);
  }else{
    first=cityBuses(base,pin);held=exclusions(first,removed,exclusionDigest);suppressed=held;
    current=cityBuses(next,selected,first);
  }
  assert.equal(runtime.source,first.source);
  const delta=changeSet(first,current,suppressed);
  assert(delta.removed.every(k=>suppressed.has(k)),'new holds require their own address list');
  assert(delta.changed.every(k=>suppressed.has(k)),'other dispatch changes require a separate baseline review');
  const active=activeStops(runtime,current),area=districtGeometry(active,first,held,runtime);
  const components=sources(runtime);
  const basis={pin:approved,first:first.anchor,exclusionDigest,held:held.size,rules:coverRules,source:hash(components)};
  const {prior,approaches}=previousRecords(previous,basis,components);
  const a=readArtifact(join(import.meta.dirname,'../rail-map'),approved);
  const original=retainedWorld(a),water=hydrography(),groups=[];
  const reused={groups:0,pairs:0,retested:0};
  for(const [district,old] of area.old){
    const local=area.byDistrict.get(district)??[];
    let tools;
    function localRuntime(){
      if(tools)return tools;
      const view=openDistrict(a.district(district),{cacheLimit:1024}),g=runtime.ownerGround(view,original,water);
      const walk=walking(runtime,g,[...old,...local]);
      tools={runtime,book:current,walk,offer:compiler(runtime,current)};
      return tools;
    }
    for(const [key,signs] of Map.groupBy(old,g=>g.group)){
      const nearby=neighbours(local,signs),stamp=revision(current,nearby),p=prior.get(key);
      if(p)assert.deepEqual(p.stops,signs);
      if(p&&p.stamp===stamp&&(!approaches||p.journeys.every(q=>q.direct&&q.route))){
        reused.groups++;reused.pairs+=p.journeys.length;groups.push(p);
      }else{
        const jobs=p?p.journeys.map(j=>({a:signs.find(v=>v.siteId===j.from),
          b:signs.find(v=>v.siteId===j.to),nominal:j.nominal,old:j})):
          retiredPairs(runtime,first.group(key),signs);
        const journeys=[],priorSites=new Set(p?.neighbours??[]);
        const resumed=!!current.routes.get(key);
        for(const {a,b,nominal,old:prev} of jobs){
          assert(a&&b&&a.district===district&&b.district===district);
          if(prev&&(!approaches||prev.direct)&&prev.route&&
              (!resumed||prev.route.resumed)&&unchangedWitness(prev,current,nearby,priorSites)){
            reused.pairs++;journeys.push(prev);continue;
          }
          const result=await resolveJourney({...localRuntime(),active:nearby},a,b,{previous:prev});
          reused.retested++;
          journeys.push({from:a.siteId,to:b.siteId,nominal,...result});
        }
        groups.push({key,district,stamp,neighbours:nearby.map(v=>v.siteId),stops:signs,journeys});
      }
      progress(district,groups,reused);
      if(limit&&groups.length>=limit)break;
    }
    if(limit&&groups.length>=limit)break;
  }
  groups.sort((a,b)=>cmp(a.key,b.key));
  const summary=counts(groups);
  if(!limit){
    assert.equal(summary.groups,held.size);
    assert.equal(summary.stops,sum([...held],k=>first.routes.get(k).stops));
    const legs=keys=>sum([...keys],k=>{const n=first.routes.get(k).stops;return n*(n-1)});
    assert.equal(summary.directions,legs(held));
    if(!delta.changed.length&&!delta.added.length)
      assert.equal(legs(suppressed),first.stats.journeys-current.stats.journeys);
  }
  return {mode:limit?'diagnostic':'withheld-bus-access',basis,selected:current.anchor,stationDigest:siteDigest(active),
    retained:delta.kept.length,updated:delta.changed,added:delta.added,previous:previous?.digest??null,reused,approaches,components,
    summary,groups,authority:null,tickets:null,formalWrites:0};
}
if(import.meta.main){
  const args=process.argv.slice(2);
  let base,pin,removed,exclusionDigest,next,selected,out,path,digest,extensionRoot;
  if(args[0]==='--short-turns')[,extensionRoot,out,next,selected,path,digest]=args;
  else [base,pin,removed,exclusionDigest,next,selected,out,path,digest]=args;
  assert(out&&!!next===!!selected&&!!path===!!digest,'supply independently pinned candidate and evidence');
  const limit=Number(process.env.CORRIDOR_PROBE??0);
  assert(Number.isSafeInteger(limit)&&limit>=0);
  const report=await compareHolds({base,pin,removed,exclusionDigest,next,selected,extensionRoot,limit,previous:path&&{path,digest},
    progress:(id,rows,r)=>{
      if(rows.length<4||rows.length%10===0){
        const s=counts(rows);
        console.error(new Date().toISOString(),id,s.groups,s.stops,s.directions,s.walk,s.directRide,s.unknown,r.retested);
      }
    }});
  console.log(put(out,report),report.summary,report.reused);
}
