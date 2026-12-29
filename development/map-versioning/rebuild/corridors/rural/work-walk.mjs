// Reconcile public model catchments with signed treatment arms. A walking
// limit is a study budget. Excluded points are unknown, not inaccessible.
import assert from 'node:assert/strict';
import {openDistrict} from '../../../../../site/city2d-rebuild-district.js';
import {put} from '../../artifact.mjs';
import {checkedGround} from '../../station-reuse.mjs';
import {retainedWorld,hydrography} from '../../settlement-audit.mjs';
import {approved} from '../evidence.mjs';
import {ruralSource} from '../rural-roads.mjs';
import {week} from './phases.mjs';
import {activeStudy,pairKey,phaseBook,phaseDigest,sum} from './weekly.mjs';
import {workNetwork} from './work-network.mjs';
import {matchProfile,approachLimitM} from './work-geometry.mjs';

const keyFor=v=>v.origin+'>'+v.destination+(v.field?'/field':'/other');
const weight=entries=>sum(entries,q=>q.workers);
const count=events=>sum(events,q=>q[1]);
const failed=o=>!!o.reason;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const worst=o=>Math.max(...o.times.map(t=>t.worstMs));

export function choosePair(options){
  const valid=options.filter(o=>!failed(o));
  const sort=(a,b)=>worst(a)-worst(b)||a.maxM-b.maxM||cmp(a.from,b.from)||cmp(a.to,b.to);
  return valid.sort(sort)[0]??null;
}
export function scopeSummary(records){
  const unknown={},bases={};
  let workers=0,scheduled=0,housing=0,matchedReceipt=0,physical=0,profiles=0,alternatives=0;
  const pressure=week.rates.map(rate=>({rate,fastest:0,assured:0,
    bothFastest:0,bothAssured:0,proximity:[400,800,approachLimitM].map(radiusM=>({radiusM,workers:0,fastest:0,assured:0}))}));
  for(const r of records){
    const n=r.workers,events=r.events;
    workers+=n;scheduled+=events[0]+events[1];
    if(r.home.basis==='housing-landing')housing+=n;
    if(r.home.correspondence==='public-door-receipt')matchedReceipt+=n;
    const key=r.home.basis+'/'+r.work.basis;
    bases[key]=(bases[key]??0)+n;
    const v=choosePair(r.options);
    if(!v){
      const reason=r.options.length===1?r.options[0].reason:'no-complete-walk';
      unknown[reason]=(unknown[reason]??0)+n;
      continue;
    }
    profiles++;physical+=n;
    if(r.options.filter(o=>!o.reason).length>1)alternatives+=n;
    for(const p of pressure){
      const window=r.walkMinutes*60000/p.rate;
      const fast=v.times.map(q=>q.fastestMs<=window),sure=v.times.map(q=>q.worstMs<=window);
      const a=events[0]*fast[0]+events[1]*fast[1],b=events[0]*sure[0]+events[1]*sure[1];
      p.fastest+=a;p.assured+=b;
      if(fast.every(Boolean))p.bothFastest+=n;
      if(sure.every(Boolean))p.bothAssured+=n;
      for(const tier of p.proximity)if(v.maxM<=tier.radiusM){
        tier.workers+=n;tier.fastest+=a;tier.assured+=b;
      }
    }
  }
  assert.equal(physical+sum(Object.values(unknown),q=>q),workers);
  return {workers,scheduled,records:records.length,bases,housing,matchedReceipt,profiles,
    physical,alternatives,unknown,pressure};
}
export function matchWeek(source,network,model,{progress=()=>{}}={}){
  const {a}=source,original=retainedWorld(a),water=hydrography(),records=[],keys=new Set();
  let unmatched=0;
  for(const {id} of a.manifest.districts){
    const raw=model.district(id).entries;
    const matches=raw.filter(v=>network.index.has(pairKey(v.origin,v.destination)));
    unmatched+=weight(raw)-weight(matches);
    if(!matches.length)continue;
    const view=openDistrict(a.district(id),{cacheLimit:512});
    const env={view,g:checkedGround(view,original,water),cache:new Map()};
    for(const v of matches){
      const choices=network.index.get(pairKey(v.origin,v.destination));
      assert(choices.every(q=>q.district===id));
      const key=keyFor(v);assert(!keys.has(key));keys.add(key);
      const {walkMinutes,workers}=v;
      const events=[count(v.out),count(v.back)];
      records.push({key,district:id,workers,walkMinutes,events,...matchProfile(env,v,choices)});
    }
    progress(id,records);
  }
  assert.equal(unmatched+weight(records),model.data.summary.available);
  return {records,unmatched};
}
export async function workWalk({od,phases,root,digest,progress}){
  const source=ruralSource(od),model=phaseBook(phases),ref=activeStudy(root,digest);
  const network=await workNetwork({root,source,...ref});
  const {records,unmatched}=matchWeek(source,network,model,{progress});
  const scope=scopeSummary(records);
  return {mode:'public-catchment-approaches',pin:approved,ruralTablePin:ref.scan.ruralTablePin,
    digest,phaseDigest,week,approachLimitM,network:network.info,scope,unmatched,records,
    sections:[...network.sections.values()],
    actualTickets:null,actualWorkDoors:null,formalWrites:0};
}
export function weeklyProfiles(model,report){
  const byId=new Map();
  for(const [id,rows] of Map.groupBy(report.records,v=>v.district)){
    const district=model.district(id);
    const data=new Map(district.entries.map(q=>[keyFor(q),q]));
    for(const r of rows){
      const q=data.get(r.key);
      assert(q?.workers===r.workers&&q.walkMinutes===r.walkMinutes);
      assert.deepEqual(r.events,[count(q.out),count(q.back)]);
      assert(!byId.has(r.key));byId.set(r.key,q);
    }
  }
  return byId;
}
if(import.meta.main){
  const [od,phases,root,digest,out]=process.argv.slice(2);assert(out,'OD PHASES TABLE SURVEY_SHA256 OUT');
  let k=0;
  const r=await workWalk({od,phases,root,digest,progress:(id,records)=>{
    if(records.length>=k){
      console.error(new Date().toISOString(),id,records.length,scopeSummary(records).physical);k=records.length+30;
    }
  }});
  console.log(put(out,r),r.network,r.scope,r.unmatched);
}
