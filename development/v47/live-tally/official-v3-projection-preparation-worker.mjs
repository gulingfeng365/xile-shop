
import {WorkerEntrypoint} from 'cloudflare:workers';
import catalog from './verified-c38-origin-catalog.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialOwnerCustodyV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {createV3C38ReleaseProvider,validateV3RoleScope} from './official-c38-release-source-v3.mjs';
import {createApprovedV3ProjectionPreparation} from './official-v3-projection-preparation.mjs';
import {createPrivateV3ProjectionStore} from './official-v3-projection-checkpoint-store.mjs';
import {createV3StationAuthority} from './official-national-station-authority-v3.mjs';
import {createV3StationEvidenceStore,createVerifiedStationV3IndexReader} from './official-station-evidence-store-v3.mjs';
const unavailable=async()=>{throw Error('wrong phase for preopening projection');};
const denied=()=>new Response(null,{status:403,headers:{'cache-control':'no-store'}});
const need=(x,m)=>{if(!x)throw Error('v3-private-projection:'+m);};
const known=/^c38-ref-[0-9a-f-]{36}$/;
async function runtime(env){
 need(env.ENVIRONMENT==='production'&&env.XILE_C38_V3_STATION_CONTROL==='verified-owner-v3-live-release-only/1'&&!env.C38_CROSSWALK_PRIVATE_KEY,'private staging only');
 const caps=JSON.parse(env.XILE_C38_CUSTODY_PINS),scope=await validateV3RoleScope(JSON.parse(env.XILE_C38_STATION_PINS),JSON.parse(env.XILE_C38_V3_STATION_ROLE_SCOPE));
 const ownerPin=(await custodyOwnerPinsV2(caps,env.XILE_OWNER_UID)).owner;
 const owner=await createOfficialOwnerCustodyV2({env,publicPins:caps,buildDigest:env.XILE_C38_BUILD_DIGEST,readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const db=env.XILE_ELECTION_DB,evidence=createV3StationEvidenceStore(db);
 const release=createV3C38ReleaseProvider({db,draftService:env.XILE_OWNER_DRAFT_READ,rollEvidence:env.XILE_C38_ROLL_EVIDENCE,
  readVerifiedC38OwnerRelease:id=>owner.readVerifiedRelease(id),readOwnerV3Extension:id=>env.XILE_C38_V3_OWNER_EXTENSION_READ.readOwnerV3Extension(id),
  readVerifiedWallClosure:unavailable,readPrivateIssuePolicy:(id,pin)=>env.XILE_C38_V3_ISSUE_POLICY_READ.readPrivateIssuePolicy(id,pin),ownerPin,roleScope:scope});
 const readBoundRelease=release.readBoundRelease;
 const readVerifiedV3StationPlan=createVerifiedStationV3IndexReader({readBoundRelease,readIndex:evidence.readIndex,roleKeys:scope.pins});
 const authority=createV3StationAuthority({readBoundRelease,readAttestation:evidence.readAttestation,readVerifiedV3StationPlan,
  verifyPartitionCandidate:unavailable,storeAttestation:evidence.storeAttestation,roleKeys:scope.pins});
 const eligibility=newC38EligibilityFreezeReader({db:env.XILE_WORLD_DB,source:catalog,readClock:unavailable});
 const projection=createApprovedV3ProjectionPreparation({readBoundRelease,authority,readPrivatePackage:r=>env.XILE_C38_ROLL_EVIDENCE.readPrivatePackage(r),
  eligibility,store:createPrivateV3ProjectionStore({db,artifactStore:evidence}),readVerifiedV3StationPlan});
 return {...projection,authority};
}
export class C38V3ProjectionPreparation extends WorkerEntrypoint{
 async fetch(){return denied();}
 async missingParts(id,options){need(arguments.length===2&&known.test(id),'exact private contest');return (await runtime(this.env)).missingParts(id,options);}
 async projectPart(id,part){need(arguments.length===2&&known.test(id)&&Number.isInteger(part),'exact contest and part');return (await runtime(this.env)).projectPart(id,part);}
 async assemble(id){need(arguments.length===1&&known.test(id),'one private contest');return (await runtime(this.env)).assemble(id);}
 async readCandidateRoot(binding){need(arguments.length===1&&known.test(binding?.id??''),'exact candidate binding');return (await runtime(this.env)).readCandidateRoot(binding);}
}
export class C38V3CrosswalkAuthority extends WorkerEntrypoint{
 async fetch(){return denied();}
 async prepareCrosswalk(id){
  need(arguments.length===1&&known.test(id),'one verified V3 draft ID');
  return (await runtime(this.env)).authority.prepare('crosswalk',id);
 }
 async registerCrosswalk(id,proofs){
  need(arguments.length===2&&known.test(id)&&Array.isArray(proofs)&&proofs.length===2,'two independent attestations for exact V3 draft');
  const {authority}=await runtime(this.env);
  const pin=await authority.prepare('crosswalk',id);
  try{const old=await authority.readApprovedFutureCrosswalk(pin);if(old?.verified===true)return {id,kind:'crosswalk',verified:true,replayed:true};}catch{}
  return authority.register('crosswalk',id,proofs);
 }
}
export default {fetch:denied};
