import {v3RosterSource,bindVerifiedV3Roster} from './c38-v3-verified-roster-binding.mjs';
// Private bridges to the V3 turnout coordinator. The published context can
// prepare only before cutoff; the observation context never supplies a roll
// reader and cannot generate, append, or re-open ballots after closing.
import {MAP_VERSION_V3,SCOPE_V3,PHYSICAL_V3,stationIdsV3} from './official-national-station-v3.mjs';
import {decodeStationRowsV3,PART_CAP_V3} from './official-station-compact-rows-v3.mjs';
import {npcV2AuthorityDigest} from './npc-v2-snapshot-authority.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {LIVE_ROLL_V3} from './official-national-station-authority-v3.mjs';
const K=/^[A-Za-z0-9_-]{1,64}$/,H=/^[a-f0-9]{64}$/,format='xile-frozen-c38-station-partitions/3',enc=new TextEncoder();
const ids=stationIdsV3(),pos=new Map(ids.map((id,i)=>[id,i])),PAGE=128,F=Object.freeze;
const is=(s,r)=>typeof s==='string'&&r.test(s);
const n=(v,a,b)=>Number.isSafeInteger(v)&&a<=v&&v<=b;
const need=(p,m)=>{if(!p)throw Error('published-v3-turnout-authority:'+m);};
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const proofKeys=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin','planDigest','playerRollRoot',
 'directoryRoot','crosswalkRoot','planRoot','partitionRoot','publishedAtUtcMs','opensAtUtcMs','closesAtUtcMs','publicationSealRoot','onlineReleasePlanDigest','onlineReleaseIssueDigest','processingExpiresAtUtcMs'];
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
async function checked(read,root,cap){
 const t=await read(root);
 need(is(root,H)&&typeof t==='string'&&enc.encode(t).length<=cap&&await sha(t)===root,'immutable-private-document');
 return JSON.parse(t);
}
export function createV3TurnoutAuthorityBridge({authority,readPrivatePackage,readPrivateArtifact,readPrivateIssuePolicy,readVerifiedV3StationPlan,readTurnoutPhasePin}={}){
 need([authority?.readPublishedPhasePin,authority?.readCountPhasePin,readPrivatePackage,readPrivateArtifact,readPrivateIssuePolicy,readVerifiedV3StationPlan]
  .every(x=>typeof x==='function'),'private-bridge-bindings');
 async function issue(pin,requireManifest){
  // This server-side reader verifies the private seed and policy against the
  // same immutable authorized issue; callers do not get to submit policy.
  const a=await readPrivateIssuePolicy(pin.id,{planDigest:pin.planDigest,npcManifest:pin.npcManifest,authorityPin:pin.authorityPin,phase:pin.phase});
  need(a?.verified===true&&a.rollKind===LIVE_ROLL_V3&&same(a,pin,['id','planDigest','npcManifest','authorityPin'])&&
   is(a.privateSeed,H)&&Array.isArray(a.optionIds)&&a.optionIds.length>=2&&a.optionIds.length<=20&&
   a.optionIds.every(x=>is(x,K))&&new Set(a.optionIds).size===a.optionIds.length,'approved-private-issue');
  if(requireManifest){
   const m=a.profileManifest;
   const source=v3RosterSource(pin);
   need(m&&await npcV2AuthorityDigest(m)===pin.authorityPin&&same(m,{...source,snapshotRoot:pin.snapshotRoot,clockRevision:pin.sourceClockRevision??pin.clockRevision},['id','registry','snapshotRoot','clockRevision'])&&
    m.worldMs===pin.frozenWorldMs&&typeof a.policyJson==='string'&&enc.encode(a.policyJson).length<=64000&&
    JSON.parse(a.policyJson).options===a.optionIds.length,'bound-profile-manifest');
  }
  return a;
 }
 const basic=(pin,a)=>F({verified:true,id:pin.id,kind:'referendum',mapVersion:MAP_VERSION_V3,directoryRoot:pin.directoryRoot,
  planDigest:pin.planDigest,npcManifest:pin.npcManifest,timing:F({clock:'wall',publishedAt:pin.publishedAtUtcMs,
  opensAt:pin.opensAtUtcMs,closesAt:pin.closesAtUtcMs}),totalParts:pin.partCount,optionIds:F([...a.optionIds]),privateSeed:a.privateSeed,
  ...(pin.phase==='npc-background'?{phase:'npc-background',processingOnly:true,publicationSealRoot:pin.publicationSealRoot,
   onlineReleaseIssueDigest:pin.onlineReleaseIssueDigest,onlineReleasePlanDigest:pin.onlineReleasePlanDigest,
   processingExpiresAtUtcMs:pin.processingExpiresAtUtcMs}:{})});
 function pinCheck(pin,id,phase){
  need(pin?.verified===true&&pin.id===id&&pin.phase===phase&&[pin.planRoot,pin.partitionRoot,pin.npcManifest].every(x=>is(x,H)),
    'wrong-runtime-phase');
 }
 const memo=new Map();
 async function registrations(pin,refresh){
  const key=JSON.stringify([pin.id,pin.planRoot,pin.crosswalkRoot,pin.phase,[...pin.activeKeyIds].sort()]);
  let entry=memo.get(key);
  if(!entry){
   entry=(async()=>{
    const p=await readVerifiedV3StationPlan(pin.id,{phase:pin.phase,planRoot:pin.planRoot});
    need(p?.verified===true&&p.mappingVersion===MAP_VERSION_V3&&same(p,pin,
      ['id','planRoot','npcManifest','crosswalkRoot','directoryRoot'])&&Array.isArray(p.stations)&&p.stations.length===PHYSICAL_V3+1,'signed-station-registration');
    return p.stations.slice(0,PHYSICAL_V3).map((s,i)=>{
     need(s?.id===ids[i]&&n(s.registered?.politicalNpc,0,pin.npcRegistered)&&s.registered.player===0,'signed-registration-row');
     return s.registered.politicalNpc;
    });
   })();
   entry.catch(()=>{if(memo.get(key)===entry)memo.delete(key);});
   if(memo.size>=6)memo.delete(memo.keys().next().value);
   memo.set(key,entry);
  }
  const r=await entry,z=await refresh();pinCheck(z,pin.id,pin.phase);need(same(z,pin,proofKeys),'signed-registration-phase-changed');return r;
 }
 function registrationFor(pin,refresh){
  return async station=>{
   const i=pos.get(station);need(i!==undefined,'physical-station-only');
   return (await registrations(pin,refresh))[i];
  };
 }
 const chooseTurnoutPin=readTurnoutPhasePin??authority.readPublishedPhasePin;
 async function readSealedContext(id){
  const pin=await chooseTurnoutPin(id);need(pin?.phase==='published'||pin?.phase==='npc-background','wrong-turnout-context');
  pinCheck(pin,id,pin.phase);
  if(pin.phase==='npc-background')need(pin.processingOnly===true&&pin.onlineReleasePlanDigest===pin.planDigest&&
    is(pin.publicationSealRoot,H)&&is(pin.onlineReleaseIssueDigest,H),'invalid-background-marker');
  const a=await issue(pin,true), base=basic(pin,a);
  return F({...base,readVerifiedStationRegistration:registrationFor(pin,()=>chooseTurnoutPin(id)),async readVerifiedPart(part){
   need(n(part,0,pin.partCount-1),'source-part-range');
   const fresh=await chooseTurnoutPin(id);pinCheck(fresh,id,pin.phase);need(same(fresh,pin,proofKeys),'published-proof-changed');
   const t=await readPrivatePackage(pin.npcManifest);
   need(typeof t==='string'&&enc.encode(t).length<=524288&&await sha(t)===pin.npcManifest,'new-contest-package-digest');
   const p=JSON.parse(t);
   const source=v3RosterSource(pin);
   need(same(p,{...source,snapshotRoot:pin.snapshotRoot,authorityPin:pin.authorityPin},['id','registry','commitment','snapshotRoot','authorityPin'])&&p.fence?.contestId===source.id&&
     p.fence.cutoffWorldMs===pin.frozenWorldMs&&p.parts?.length===pin.partCount&&(await encodeC38RollPackage(p)).text===t,
     'wrong-new-contest-frozen-roster');
   const get=root=>readPrivateArtifact(id,root),m=await checked(get,pin.partitionRoot,2000000);
   need(m?.format===format&&m.scope===SCOPE_V3&&m.mappingVersion===MAP_VERSION_V3&&same(m,pin,proofKeys.slice(0,7))&&
    same(m,pin,['directoryRoot','crosswalkRoot'])&&m.stationIds?.length===PHYSICAL_V3&&m.stationIds.every((x,i)=>x===ids[i]),'partition-manifest-context');
   let row;
   if(Array.isArray(m.rows)){
    need(!Object.hasOwn(m,'pages')&&m.rows.length===pin.partCount,'inline-layout');row=m.rows[part];
   }else{
    const i=Math.floor(part/PAGE),first=i*PAGE;
    need(!Object.hasOwn(m,'rows')&&Array.isArray(m.pages)&&m.pages.length===Math.ceil(pin.partCount/PAGE)&&
      new Set(m.pages).size===m.pages.length&&m.pages.every(x=>is(x,H)),'paged-layout');
    const page=await checked(get,m.pages[i],2000000);
    need(Array.isArray(page)&&page.length===5&&page[0]===format&&page[1]==='page'&&page[2]===pin.crosswalkRoot&&page[3]===first&&
      Array.isArray(page[4])&&page[4].length===Math.min(PAGE,pin.partCount-first),'part-page');row=page[4][part-first];
   }
   need(Array.isArray(row)&&row.length===2&&is(row[0],H),'part-members-root');
   const s=p.parts[part];
   const r=decodeStationRowsV3(row[1],{mode:'registered',source:'political-npc',max:PART_CAP_V3});
   need(s?.part===part&&is(s.rollRoot,H)&&r.reduce((t,x)=>t+x.registered,0)===s.registered,'station-count-vs-frozen-part');
   const latest=await chooseTurnoutPin(id);pinCheck(latest,id,pin.phase);need(same(latest,pin,proofKeys),'published-proof-changed');
   return F({verified:true,digest:s.rollRoot,sourcePart:F({...s}),manifest:F({...a.profileManifest}),
    counts:F(r.map(x=>F([ids[x.ordinal],x.registered]))),binding:F({election_id:id,seed:a.privateSeed,policy_json:a.policyJson})});
  }});
 }
 async function readCountContext(id,observedAt){
  const pin=await authority.readCountPhasePin(id,observedAt);
  need(pin?.phase==='published'||pin?.phase==='closed','wrong-count-phase');pinCheck(pin,id,pin.phase);
  const a=await issue(pin,false);
  return F({...basic(pin,a),phase:pin.phase,closureSealRoot:pin.closureSealRoot,
   readVerifiedStationRegistration:registrationFor(pin,()=>authority.readCountPhasePin(id,observedAt))});
 }
 return F({readSealedContext,readCountContext});
}