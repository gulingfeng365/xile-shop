
import {createPrivateStationFrontier,joinPrivateStationFrontiers,turnoutAt,stationOptionTotals} from './station-turnout-policy.mjs';
import {stationIdsV3,directoryRootV3,MAP_VERSION_V3} from './official-national-station-v3.mjs';
import {modelFrozenStationV3,stationResourceV3} from './c38-v3-poll-behavior.mjs';
import {prepareC38RealisticPolicyPart} from './c38-v3-political-policy-adapter.mjs';
const ids=stationIdsV3(), stationIndex=new Map(ids.map((s,i)=>[s,i]));
const H=/^[a-f0-9]{64}$/;
const yes=(p,m)=>{if(!p)throw Error('v3-turnout:'+m);};
const positive=(v,n=1)=>Number.isSafeInteger(v)&&v>=n;
// No public API: these trust adapters must come from the installed private
// V3 proof/gate and immutable D1 receipt store. No direct sign or publish method.
export function createV3TurnoutCoordinator({env,readSealedContext,readCountContext=readSealedContext,store,now=Date.now,preparePoliticalPart=prepareC38RealisticPolicyPart}={}){
 yes(typeof readSealedContext==='function'&&typeof readCountContext==='function'&&store?.commitPart&&store?.getStationThroughParts&&env,'private bindings');
 async function context(electionId,observedAt){
  const c=await (observedAt===undefined?readSealedContext(electionId):readCountContext(electionId,observedAt)),t=c?.timing;
  yes(c?.verified===true&&c.kind==='referendum'&&c.id===electionId&&c.mapVersion===MAP_VERSION_V3
   &&c.directoryRoot===await directoryRootV3()&&H.test(c.planDigest)&&H.test(c.npcManifest)&&
   c.timing?.clock==='wall'&&positive(t.publishedAt,0)&&positive(t.opensAt,t.publishedAt)&&positive(t.closesAt,t.opensAt+1)&&
   positive(c.totalParts)&&c.totalParts<=2000&&Array.isArray(c.optionIds)&&c.optionIds.length>=2&&H.test(c.privateSeed)&&typeof c.readVerifiedStationRegistration==='function','authorized future V3 evidence only');
  return c;
 }
 const evaluationAllowed=(c)=>c.phase==='npc-background'?
  c.processingOnly===true&&c.onlineReleasePlanDigest===c.planDigest&&H.test(c.onlineReleaseIssueDigest)&&H.test(c.publicationSealRoot):
  now()<c.timing.closesAt;
 function setting(c,station){return {station,opensAt:c.timing.opensAt,closesAt:c.timing.closesAt,seed:c.privateSeed,optionIds:c.optionIds,stationKit:stationResourceV3(station,'referendum')};}
 async function openPart(id,part){
  const c=await context(id);
  yes(positive(part,0)&&part<c.totalParts&&evaluationAllowed(c),'turnout window expired');
  const {verified,digest,manifest,sourcePart,counts,binding}=await c.readVerifiedPart(part);
  yes(verified===true&&H.test(digest)&&digest===sourcePart?.rollRoot&&sourcePart.part===part&&Array.isArray(counts)&&
   counts.every(x=>Array.isArray(x)&&stationIndex.has(x[0])&&positive(x[1]))&&
   new Set(counts.map(x=>x[0])).size===counts.length&&counts.reduce((n,x)=>n+x[1],0)===sourcePart.registered,'part station proof missing');
  const approved=new Map(counts);
  const privateModel=await preparePoliticalPart(env,{manifest,part,binding,optionIds:c.optionIds,sourcePart,verified});
  const frontiers=new Map();
  const seen=new Map();let done=false;
  return {
   visit(row,station){
    yes(!done&&row?.eligible===true&&approved.has(station),'row outside authorized station');
    const n=(seen.get(station)??0)+1;yes(n<=approved.get(station),'station coverage overflow');seen.set(station,n);
    let t=frontiers.get(station);if(!t){t=createPrivateStationFrontier(setting(c,station));frontiers.set(station,t);}
    const behavior=modelFrozenStationV3({row,station,political:privateModel(row),
     plan:{verified:true,clock:'wall',ballotType:'referendum',privateSeed:c.privateSeed,optionIds:c.optionIds,...c.timing}});
    t.visit(behavior);
   },
   async commit({rollRoot}={}){
    yes(!done&&rollRoot===digest&&evaluationAllowed(c)&&seen.size===approved.size&&[...approved].every(([s,n])=>seen.get(s)===n),'incomplete or late station projection');
    const fresh=await context(id);
    yes(fresh.planDigest===c.planDigest&&fresh.npcManifest===c.npcManifest&&fresh.timing.opensAt===c.timing.opensAt&&
      fresh.timing.closesAt===c.timing.closesAt&&fresh.privateSeed===c.privateSeed&&fresh.phase===c.phase&&
      fresh.onlineReleaseIssueDigest===c.onlineReleaseIssueDigest&&fresh.publicationSealRoot===c.publicationSealRoot&&evaluationAllowed(fresh),'release changed or closed');
    const rows=[...frontiers].sort(([a],[b])=>stationIndex.get(a)-stationIndex.get(b)).map(([,v])=>v.snapshot());
    await store.commitPart({electionId:id,manifest:c.npcManifest,planDigest:c.planDigest,part,rollRoot:digest,rows});
    done=true;return {part,stations:rows.length,registered:sourcePart.registered};
   }
  };
 }

 async function readPrivateStationPlan(c,station){
  const chunks=await store.getStationThroughParts({electionId:c.id,manifest:c.npcManifest,planDigest:c.planDigest,station});
  if(!Array.isArray(chunks)||chunks.length!==c.totalParts)return null;
  yes(chunks.every((x,i)=>x.part===i&&H.test(x.rollRoot)&&(x.frontier===null||x.frontier?.station===station)),'checkpoint merge evidence invalid');
  const p=joinPrivateStationFrontiers(setting(c,station),chunks.map(x=>x.frontier).filter(Boolean));
  const expected=await c.readVerifiedStationRegistration(station);
  yes(positive(expected,0)&&expected===p.registered,'independent station registration proof did not match');
  return p;
 }
 // For a private warehouse only. Never expose this method through a route.
 async function preparePrivateStation(id,station){
  yes(stationIndex.has(station),'not a physical station');
  const c=await context(id);
  if(!evaluationAllowed(c))return null;
  const p=await readPrivateStationPlan(c,station);if(!p||!evaluationAllowed(c))return null;
  return {electionId:id,planDigest:c.planDigest,npcManifest:c.npcManifest,...p};
 }
 async function checkStation(id,station,observedAt){
  yes(stationIndex.has(station)&&positive(observedAt,0),'authorized wall observation required');
  const c=await context(id,observedAt),result=await readPrivateStationPlan(c,station);
  if(!result)return {station,status:'waiting-for-verified-roster'};
  return {station,status:observedAt>=c.timing.closesAt?'ready-for-certification':'voting',participation:turnoutAt(result,observedAt),
   stationResult:stationOptionTotals(result,{at:observedAt,verified:true})};
 }
 return {openPart,checkStation,preparePrivateStation};
}