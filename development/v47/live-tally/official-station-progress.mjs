// Server-side adapter. Processing batches, shard numbers and individual votes
// are never public. A station is complete only on an independent attestation.
const H=/^[a-f0-9]{64}$/,ID=/^[A-Za-z0-9_-]{1,64}$/;
const n=(x,min=0,max=100_000_000)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const is=(r,x)=>typeof x==='string'&&r.test(x);
const need=(ok,e)=>{if(!ok)throw Error('official-station-progress:'+e);};
const keys=['player','politicalNpc'];
const post=['counting','counted-awaiting-certification','certified'];
const counters=['registered','yes','no','invalid','blank'];
const minimumPublicVotes=10;
function aggregate(v,min=minimumPublicVotes){
 if(!v||!is(ID,v.id)||!counters.every(k=>n(v[k],0,200_000_000)))return null;
 const {registered,yes,no,invalid,blank}=v,valid=yes+no,cast=valid+invalid+blank;
 if(cast>registered||valid<min)return null;
 const yesShareBp=valid?Math.round(10000*yes/valid):null;
 return {id:v.id,registered,cast,valid,yes,no,invalid,blank,abstain:registered-cast,
  turnoutBp:registered?Math.round(10000*cast/registered):null,yesShareBp,noShareBp:valid?10000-yesShareBp:null};
}
export function publicStationProgress(s,phase){
 if(!s||!n(s.total,1,5000))return null;
 if(!post.includes(phase))return {total:s.total,completed:null,results:[]};
 if(!n(s.completed,0,s.total))return null;
 const results=[],seen=new Set();
 if(Array.isArray(s.results)){
  if(s.results.length>s.completed)return null;
  for(const raw of s.results){
   const verified=aggregate(raw);
   if(!verified)continue;
   if(seen.has(verified.id))return null;
   seen.add(verified.id);results.push(verified);
  }
 }
 return {total:s.total,completed:s.completed,results};
}
export function newOfficialStationProgress({readVerifiedPlan,readCertifiedStationReports}={}){
 need(typeof readVerifiedPlan==='function'&&typeof readCertifiedStationReports==='function','unconfigured');
 return async function read({id,phase,closedAt,asOfGameMs,playerRegistered,politicalNpcRegistered}={}){
  need(is(ID,id)&&n(playerRegistered)&&n(politicalNpcRegistered),'invalid-contest-context');
  const plan=await readVerifiedPlan(id);
  if(!plan)return null;
  need(plan.verified===true&&plan.scope==='official-frozen-stations'&&plan.electionId===id
    &&is(H,plan.registry)&&is(H,plan.commitment)&&is(H,plan.planRoot)&&Array.isArray(plan.stations)
    &&n(plan.stations.length,1,5000)
    &&n(plan.disclosureMin??minimumPublicVotes,minimumPublicVotes,1000),'unverified-station-plan');
  const stations=new Map(),expected={player:0,politicalNpc:0};
  for(const v of plan.stations){
   need(is(ID,v?.id)&&!stations.has(v.id)&&is(H,v.rollRoot)&&keys.every(k=>n(v.registered?.[k])),'invalid-station-plan');
   stations.set(v.id,Object.freeze({rollRoot:v.rollRoot,player:v.registered.player,politicalNpc:v.registered.politicalNpc}));
   for(const k of keys)expected[k]+=v.registered[k];
  }
  need(expected.player===playerRegistered&&expected.politicalNpc===politicalNpcRegistered,'station-roster-total-mismatch');
  if(!post.includes(phase))return Object.freeze({total:stations.size,completed:null,results:[]});
  need(n(closedAt,1,253402271999999)&&n(asOfGameMs,closedAt,253402271999999)
    &&n(plan.closesAt,1,closedAt),'unclosed-stations');
  const context=Object.freeze({id,registry:plan.registry,commitment:plan.commitment,planRoot:plan.planRoot,closedAt,asOfGameMs});
  const reports=await readCertifiedStationReports(context);
  need(Array.isArray(reports)&&reports.length<=stations.size,'missing-or-duplicate-station-witnesses');
  const completed=new Set(),results=[];
  for(const x of reports){
   const v=stations.get(x?.stationId);
   need(v&&x.verified===true&&x.reconciled===true&&x.id===id&&x.planRoot===context.planRoot&&x.registry===context.registry&&x.commitment===context.commitment
     &&!completed.has(x.stationId)&&x.rollRoot===v.rollRoot&&is(H,x.evidenceRoot)
     &&n(x.verifiedAt,closedAt,asOfGameMs)&&keys.every(k=>x.reconciledRegistered?.[k]===v[k]),'uncertified-station');
   const counts={id:x.stationId,registered:v.player+v.politicalNpc,yes:0,no:0,invalid:0,blank:0};
   for(const k of keys){
    const official=x.counts?.[k];
    const bins=counters.slice(1);
    need(official&&bins.every(field=>n(official[field],0,v[k]))
     &&bins.reduce((sum,field)=>sum+official[field],0)<=v[k],'invalid-station-tally');
    for(const field of bins)counts[field]+=official[field];
   }
   const report=aggregate(counts,plan.disclosureMin??minimumPublicVotes);
   if(report)results.push(report);
   completed.add(x.stationId);
  }
  return Object.freeze({total:stations.size,completed:completed.size,results:Object.freeze(results)});
 };
}
