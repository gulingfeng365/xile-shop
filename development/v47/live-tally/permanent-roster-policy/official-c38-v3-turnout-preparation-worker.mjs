import {v3RosterSource,bindVerifiedV3Roster} from './c38-v3-verified-roster-binding.mjs';

import {WorkerEntrypoint} from 'cloudflare:workers';
import catalog from './verified-c38-origin-catalog.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialOwnerCustodyV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {createV3C38ReleaseProvider,validateV3RoleScope} from './official-c38-release-source-v3.mjs';
import {createV3StationAuthority} from './official-national-station-authority-v3.mjs';
import {createV3StationEvidenceStore,createVerifiedStationV3IndexReader} from './official-station-evidence-store-v3.mjs';
import {createV3TurnoutAuthorityBridge} from './official-station-turnout-authority-v3.mjs';
import {createV3TurnoutCoordinator} from './c38-v3-turnout-coordinator.mjs';
import {createV3TurnoutBlockStore} from './c38-v3-turnout-store.mjs';
import {createV3ForecastWarehouse} from './c38-v3-forecast-warehouse.mjs';
import {prepareV3FrozenTimeline} from './c38-v3-live-progress.mjs';
import {PHYSICAL_V3,MAP_VERSION_V3,SCOPE_V3,projectFrozenNationalSubdivisionV3} from './official-national-station-v3.mjs';
import {createV3OnlineStationEvidenceWarehouse} from './v3-online-station-evidence-d1.mjs';
import {createVerifiedV3OnlineStationEvidenceReader} from './v3-online-station-runtime-reader.mjs';
const denied=()=>new Response(null,{status:403,headers:{'cache-control':'no-store'}});
const unavailable=async()=>{throw Error('pre-close-turnout-worker has no signing or closure authority');};
const need=(x,m)=>{if(!x)throw Error('2080-authorized-turnout:'+m);};
const valid=/^c38-ref-[a-f0-9-]{36}$/;
async function service(env){
 need(env.ENVIRONMENT==='production'&&env.XILE_C38_V3_STATION_CONTROL==='verified-owner-v3-live-release-only/1','private process only');
 const db=env.XILE_ELECTION_DB,caps=JSON.parse(env.XILE_C38_CUSTODY_PINS);
 const ownerPin=(await custodyOwnerPinsV2(caps,env.XILE_OWNER_UID)).owner;
 const scope=await validateV3RoleScope(JSON.parse(env.XILE_C38_STATION_PINS),JSON.parse(env.XILE_C38_V3_STATION_ROLE_SCOPE));
 const custody=await createOfficialOwnerCustodyV2({env,publicPins:caps,buildDigest:env.XILE_C38_BUILD_DIGEST,readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const p=createV3C38ReleaseProvider({db,draftService:env.XILE_OWNER_DRAFT_READ,rollEvidence:env.XILE_C38_ROLL_EVIDENCE,
  readPermanentSource:(id,m)=>env.XILE_V3_PERMANENT_SOURCE_READ?.readVerified?.(id,m),
  readVerifiedC38OwnerRelease:id=>custody.readVerifiedRelease(id),readOwnerV3Extension:id=>env.XILE_C38_V3_OWNER_EXTENSION_READ.readOwnerV3Extension(id),
  readVerifiedWallClosure:unavailable,readPrivateIssuePolicy:(id,pin)=>env.XILE_C38_V3_ISSUE_POLICY_READ.readPrivateIssuePolicy(id,pin),ownerPin,roleScope:scope});
 const store=createV3StationEvidenceStore(db);
 const oldIndex=createVerifiedStationV3IndexReader({readBoundRelease:p.readBoundRelease,readIndex:store.readIndex,roleKeys:scope.pins});
 const evidence=createVerifiedV3OnlineStationEvidenceReader({readNpcBackgroundRelease:p.readNpcBackgroundRelease,
   readRecord:createV3OnlineStationEvidenceWarehouse(db).readRecord,readArtifact:store.readArtifact,roleKeys:scope.pins});
 const index=async(id,o)=>o?.phase!=='prepare'&&await p.hasOnlineMarker(id)?evidence.readStationPlan(id,o):oldIndex(id,o);
 const readPrivatePackage=root=>env.XILE_C38_ROLL_EVIDENCE.readPrivatePackage(root);
 const authority=createV3StationAuthority({readBoundRelease:p.readBoundRelease,readNpcBackgroundRelease:p.readNpcBackgroundRelease,readAttestation:store.readAttestation,
  readVerifiedV3StationPlan:index,verifyPartitionCandidate:unavailable,roleKeys:scope.pins,
  hasOnlineMarker:p.hasOnlineMarker,readVerifiedOnlineProof:evidence.readProof});
 const readTurnoutPhasePin=async id=>(await p.hasOnlineMarker(id))?authority.readNpcBackgroundPin(id):authority.readPublishedPhasePin(id);
 const bridge=createV3TurnoutAuthorityBridge({authority,readTurnoutPhasePin,readPrivatePackage,readPrivateArtifact:store.readArtifact,
  readPrivateIssuePolicy:p.readVerifiedPrivateIssuePolicy,readVerifiedV3StationPlan:index});
 const coord=createV3TurnoutCoordinator({env:ELECT(env),...bridge,store:createV3TurnoutBlockStore(db)});
 const w=createV3ForecastWarehouse(db);
 const eligibility=newC38EligibilityFreezeReader({db:env.XILE_WORLD_DB,source:catalog,readClock:unavailable});
 return {
  async preparePart(id,part){
   const pin=await readTurnoutPhasePin(id),q=await coord.openPart(id,part),ctx=await bridge.readSealedContext(id);
   const pack=JSON.parse(await readPrivatePackage(pin.npcManifest)),proof=await ctx.readVerifiedPart(part),rows=[];
   const source=v3RosterSource(pin);
   need(proof?.verified===true&&pack.id===source.id&&pack.commitment===source.commitment&&pack.parts?.[part]?.rollRoot===proof.digest,'exact part not verified');
   const a=await eligibility.readPart({fence:pack.fence,expectedBasis:pack.fence.basisDigest,part,commitment:source.commitment,visit(row){if(row.eligible)rows.push(row);}});
   need(a.rollRoot===proof.digest&&a.registered===rows.length,'actual frozen eligibility differs');
   for(let n=0;n<rows.length;n+=128){
    const s=rows.slice(n,n+128),ids=await Promise.all(s.map(x=>projectFrozenNationalSubdivisionV3({cid:x.cid,parentIndex:x.station,scope:SCOPE_V3,version:MAP_VERSION_V3})));
    for(let j=0;j<s.length;j++)q.visit(s[j],ids[j]);
   }
   return q.commit({rollRoot:a.rollRoot});
  },
  async prepareStation(id,station){
   const a=await coord.preparePrivateStation(id,station);if(!a)return {status:'awaiting verified pieces'};
   const pin=await readTurnoutPhasePin(id);
   need(pin.planDigest===a.planDigest&&pin.npcManifest===a.npcManifest&&pin.closesAtUtcMs===a.closesAt,'forecast authority changed');
   await w.putForecast(a,pin);return {status:'prepared',station};
  },
  async sealAttendance(id){
   const c=await bridge.readSealedContext(id),k={id,npcManifest:c.npcManifest,planDigest:c.planDigest};
   const pin=await readTurnoutPhasePin(id),rows=await w.allForecasts(k);
   if(rows.length!==PHYSICAL_V3)return {status:'waiting',ready:rows.length};
   const plan={...k,...c.timing,mapVersion:MAP_VERSION_V3,registeredPlayers:pin.playerRegistered,registeredNpc:pin.npcRegistered,
      options:c.optionIds.map(x=>({id:x,label:x}))};
   const line=prepareV3FrozenTimeline(plan,rows);
   await w.putTimeline(plan,line,pin);return {status:'sealed',physical:PHYSICAL_V3};
  }
 };
}
const ELECT=env=>({ELECTIONS:env.XILE_ELECTION_DB});
export class C38V3TurnoutPreparation extends WorkerEntrypoint{
 async fetch(){return denied();}
 async preparePart(id,part){need(arguments.length===2&&valid.test(id)&&Number.isSafeInteger(part),'one exact authorized part');return (await service(this.env)).preparePart(id,part);}
 async prepareStation(id,station){need(arguments.length===2&&valid.test(id)&&/^c38-v3-station-[0-9]{3}-[0-9]{2}$/.test(station),'one exact site');return (await service(this.env)).prepareStation(id,station);}
 async sealAttendance(id){need(arguments.length===1&&valid.test(id),'one exact contest');return (await service(this.env)).sealAttendance(id);}
}
export default {fetch:denied};
