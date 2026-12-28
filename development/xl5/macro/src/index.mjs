// Worker-safe, read-only. The integrating statistics service owns the
// switch, authenticated session, consistent head, calendar, source records
// and any publication decisions. No import-time effects or storage binding.
import {canonical,cohorts,fingerprint,inputSource,insist,nat,requireHead,revisionReader,
  validId,validMonth} from './revisions.mjs';
import {geography,timeline,verifyObservation,view} from './observations.mjs';
import {requireInt} from './money.mjs';

export const outputName='macro.period';
export const switchName='xl5_macro_enabled';
export const schema='xl5_macro_view_1';

const safeCount=x=>nat(x)?x:null;
const safeAmount=x=>x===null||!Number.isSafeInteger(x)?null:requireInt(100*x,Number.MIN_SAFE_INTEGER);
const allowed=(answer,right)=>answer?.[right]===true;
function matchHead(head,stamp){
  return stamp?.version===head.worldVersion&&stamp.worldMs===head.worldMs&&
    stamp.elapsedMs===head.worldMs-head.epochAt;
}

// Never blend a seven-game-day payroll sample or the archive's lifetime
// enterprise balances into monthly GDP. Legacy amounts are in whole units.
export function currentStatistics(report,head){
  insist(report?.ok===true&&report.schema==='world63-statistics-v1'&&report.section==='economy'&&
    report.readOnly===true&&matchHead(head,report.asOf),'not a verified statistics report');
  const e=report.economy;
  insist(e?.ok===true&&e.writes===0&&e.worldMs===head.worldMs&&e.worldVersion===head.worldVersion,'economy head');
  const firms=e.business,pay=e.income,labour=e.employment;
  const payroll=pay?.unit==='联邦币'&&pay.recipients>0&&nat(pay.total)?safeAmount(pay.total):null;
  const profit=firms?.unit==='联邦币'&&firms.denominator>0?safeAmount(firms.value):null;
  const m=e.model;
  return {kind:'owner-aggregate',worldMs:head.worldMs,version:head.worldVersion,
    observed:{period:'last-seven-game-days',paidCents:payroll,recipients:safeCount(pay?.recipients),
      appointed:safeCount(labour?.employed),recentApplicants:safeCount(labour?.seeking),
      unemploymentRate:null,enterpriseLifetimeProfitCents:profit,verifiedFirms:safeCount(firms?.denominator)},
    estimate:{period:'opening-model',people:safeCount(m?.income?.people),households:safeCount(m?.income?.households),
      equivalizedMedianCents:m?.income?.model===true?safeAmount(m.income.value):null,
      modelEmployed:m?.employment?.model===true?safeCount(m.employment.employed):null}};
}

const publicKeys=['period','sales','refunds','netSales','employed','payroll','firms','entries','closures',
  'insolvent','output','intermediate','productTax','productSubsidy','valueAdded','gdp'];
function facts(row){
  // A release must also have a separate approval for the exact projection.
  // Do not forward individual prices, C38 estimates or any source event ID.
  if(row?.cohort!=='activity'||row.kind!=='observation'||!row.coverage.complete||
    row.paidWorkers<50||row.employed<50||row.firms<50||row.sample)return null;
  if(!publicKeys.slice(1).every(k=>Number.isSafeInteger(row[k])))return null;
  const payload=Object.fromEntries(publicKeys.map(k=>[k,row[k]]));
  return {...payload,unit:'cent-v2',priceIndex:row.index===null?null:
    {numerator:Math.round(row.index*1e6),denominator:1e6,base:100},coverage:row.coverage};
}
const publicScope=(head,period)=>({period,layer:'federal',id:'YD',cohort:'activity',synthetic:head.isolated});
const unavailable=reason=>({available:false,reason});
const denied=()=>unavailable('not-authorized');

function validateHead(head){
  requireHead(head);
  insist(nat(head.epochAt)&&head.epochAt<=head.worldMs&&nat(head.worldVersion)&&head.worldVersion>0,'world coordinates');
}
export function createMacro({env,host,territories}={}){
  const enabled=()=>env?.[switchName]===true&&!!host;
  let state=null,reading=false;
  async function authorized(right){
    return enabled()&&allowed(await host.access(),right);
  }
  async function stable(right,head){
    return await authorized(right)&&canonical(await host.readHead())===canonical(head);
  }
  async function restoreReleases(saved,head){
    const {releases,projectionDigest,...ledger}=saved;
    insist(Array.isArray(releases)&&projectionDigest===await fingerprint({releases,ledger}),'incomplete projection');
    const latest=new Map(),ids=new Set();
    for(const {period,hash,worldMs,eventId,revision,withdrawn} of releases){
      insist(validMonth(period)&&period<=head.through&&nat(worldMs)&&worldMs>=head.epochAt&&worldMs<=head.worldMs&&
        validId(eventId)&&!ids.has(eventId)&&!latest.has(period)&&nat(revision)&&revision>0&&
        typeof withdrawn==='boolean'&&/^[0-9a-f]{64}$/.test(hash),'invalid release history');
      ids.add(eventId);latest.set(period,{hash,worldMs,eventId,revision,withdrawn});
    }
    return latest;
  }
  async function refresh(checkpoint){
    if(state)state.checkpointReady=false;
    const head=structuredClone(await host.readHead());
    validateHead(head);
    const batch=await host.listSettled(structuredClone(head));
    insist(batch&&canonical(batch.head)===canonical(head)&&batch.complete===true&&Array.isArray(batch.refs),'missing manifests');
    const same=state&&head.worldId===state.head.worldId&&head.epoch===state.head.epoch&&
      head.isolated===state.head.isolated;
    insist(!checkpoint||!state,'restore before first read only');
    if(!same){
      const registry=geography(territories);
      const reader=revisionReader({head,readRevision:q=>host.readRevision(q),
        validatePayload:e=>verifyObservation(e,registry),onAlarm:alert=>host.alarm?.(alert)});
      const saved=checkpoint&&structuredClone(checkpoint);
      const latest=saved?await restoreReleases(saved,head):new Map();
      if(saved)await reader.restore(saved);
      const listed=new Map(saved?.audit?.map(e=>[e.eventId,e.revision]));
      state={reader,registry,head,previous:new Map(),listed,latest,checkpointReady:false};
    }else{
      state.reader.advanceHead(head);
      state.head=head;
    }
    const {reader,listed}=state;
    const next=new Map();
    for(const notice of batch.refs){
      const r=structuredClone(notice);
      insist(!next.has(r.eventId)&&r.source===inputSource&&(!listed.has(r.eventId)||r.revision>=listed.get(r.eventId)),
        'duplicate or stale manifest');
      const result=await reader.sync(r);
      insist(['applied','withdrawn','replay'].includes(result),'source refused');
      next.set(r.eventId,r.revision);
    }
    insist([...listed.keys()].every(id=>next.has(id)),'missing withdrawal');
    state.listed=next;
    return {head,events:reader.snapshot().events};
  }
  function series(events,area,cohort){
    const key=area+'/'+cohort,old=state.previous.get(key);
    const out=timeline(events,state.registry,area,cohort,old);
    state.previous.set(key,out);
    return out;
  }
  async function operation(right,action){
    if(!enabled())return unavailable('disabled');
    if(reading)return unavailable('refreshing');
    reading=true;
    try{
      if(!await authorized(right))return denied();
      const result=await action();
      if(!await stable(right,result.head))return unavailable('changed');
      if(state)state.checkpointReady=true;
      return {available:true,...result.value};
    }catch{
      return unavailable('incomplete');
    }finally{reading=false}
  }
  async function inspect(report,{area='YD',checkpoint}={}){
    return operation('statisticsOwner',async()=>{
      insist(validId(area),'area');
      const {head,events}=await refresh(checkpoint);
      const point=currentStatistics(report,head);
      const groups=cohorts.map(cohort=>{
        const result=series(events,area,cohort);
        return [cohort,{recomputedFrom:result.recomputedFrom,months:result.rows.map(view)}];
      });
      state.reader.acknowledge();
      return {head,value:{schema,area,synthetic:head.isolated,point,groups:Object.fromEntries(groups)}};
    });
  }
  // Trusted owner-side storage only. This is never part of a page reply.
  async function checkpoint(){
    return operation('statisticsOwner',async()=>{
      insist(state?.checkpointReady,'no verified manifest');
      const ledger=await state.reader.checkpoint();
      const releases=Array.from(state.latest,([period,entry])=>({period,...entry}));
      const projectionDigest=await fingerprint({releases,ledger});
      return {head:state.head,value:{checkpoint:{...ledger,releases,projectionDigest}}};
    });
  }
  async function publication(period){
    return operation('releaseReader',async()=>{
      insist(validMonth(period),'period');
      const {head,events}=await refresh();
      insist(period<=head.through,'unclosed release');
      const source=events.find(q=>q.scope.period===period&&q.scope.cohort==='activity');
      const row=series(events,'YD','activity').rows.find(q=>q.period===period);
      const payload=source?.visibility==='public'?facts(row):null;
      const scope=publicScope(head,period);
      // Missing approval, a stale digest and a suppression all withhold
      // the fact. Only the upstream publisher can sign a withdrawal.
      const hash=await fingerprint({scope,payload,sourceRevision:source?.revision??null});
      const release=await host.readRelease({worldId:head.worldId,epoch:head.epoch,period,hash});
      insist(release?.approved===true&&release.hash===hash&&release.worldId===head.worldId&&release.epoch===head.epoch&&
        release.withdrawn===!payload&&release.isolated===head.isolated&&validId(release.eventId)&&
        nat(release.revision)&&release.revision>0&&nat(release.worldMs)&&release.worldMs<=head.worldMs&&
        release.worldMs>=(source?.worldMs??head.epochAt),'no publication');
      const old=state.latest.get(period);
      const reused=[...state.latest].some(([key,v])=>key!==period&&v.eventId===release.eventId);
      if(reused||old&&(release.eventId!==old.eventId||release.revision<old.revision||release.worldMs<old.worldMs||
        (old.withdrawn&&!release.withdrawn)||
        (old.revision===release.revision&&(old.hash!==hash||old.worldMs!==release.worldMs)))){
        host.alarm?.({component:'xl5_macro_releases',reason:'release-conflict',revision:release.revision});
        throw Error('publication conflict');
      }
      state.latest.set(period,{hash,withdrawn:release.withdrawn,eventId:release.eventId,revision:release.revision,worldMs:release.worldMs});
      const event={schemaVersion:1,worldId:head.worldId,epoch:head.epoch,source:'xl5.macro',
        eventId:release.eventId,revision:release.revision,worldMs:release.worldMs,scope,
        visibility:head.isolated?'test':'public',kind:outputName,payload};
      return {head,value:head.isolated?{preview:event}:{event}};
    });
  }
  async function decorate(report){
    if(!enabled()||report?.section!=='economy')return report;
    const projection=await inspect(report);
    if(!projection.available)return report;
    return {...report,xl5_macro:projection};
  }
  return Object.freeze({inspect,publication,checkpoint,decorate});
}
