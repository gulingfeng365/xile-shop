// Cloudflare private role entrypoint. Mount only as a tightly scoped service
// binding after legitimate V3 role/owner/source provisioning. No HTTP operation.
import {createPrimaryV3OwnerExtensionReader} from './official-c38-v3-owner-extension-reader.mjs';
import {WorkerEntrypoint} from 'cloudflare:workers';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialOwnerCustodyV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {validateV3RoleScope,createV3C38ReleaseProvider} from './official-c38-release-source-v3.mjs';
import {createV3StationEvidenceStore,createVerifiedStationV3IndexReader} from './official-station-evidence-store-v3.mjs';
import {createV3StationAuthority} from './official-national-station-authority-v3.mjs';
import {createV3PreOpenPartitionReview,createV3PartitionVerifier} from './official-r-launch-partition-reader-v3.mjs';
import {createC38V3RoleSigner,PRIVATE_V3_MODE} from './official-c38-station-role-v3.mjs';

const need=(p,m)=>{if(!p)throw Error('c38-private-v3-role-entry:'+m);};
const disabled=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const unpack=s=>{need(typeof s==='string'&&s.length>0&&s.length<=16000,'strict-server-config');return JSON.parse(s);};
export function verifyRestrictedRoleEnvironment(env){
 need(env?.ENVIRONMENT==='production'&&env.XILE_C38_STATION_CONTROL==='verified-owner-release-only/1'&&
   env.XILE_C38_V3_STATION_CONTROL===PRIVATE_V3_MODE&&
   !env.XILE_DB&&!env.OWNER_APPROVAL_ED25519_PKCS8&&!env.CUSTODY_ED25519_PKCS8,'explicit-private-v3-only');
 const named={extension:env.XILE_C38_V3_OWNER_EXTENSION_READ,closure:env.XILE_C38_V3_WALL_CLOSURE_READ,
  policy:env.XILE_C38_V3_ISSUE_POLICY_READ,index:env.XILE_C38_V3_INDEX_REVIEW,projection:env.XILE_C38_V3_PROJECTION_SELECTION};
 need(typeof named.extension?.readOwnerV3Extension==='function'&&typeof named.closure?.readV3WallClose==='function'&&
   typeof named.policy?.readPrivateIssuePolicy==='function'&&typeof named.index?.readIndependentlyVerifiedIndexCandidate==='function'&&
   typeof named.projection?.readCandidateRoot==='function','missing-private-v3-control-bindings');return named;
}
export async function resolvePrivateC38V3Role(env){
 const v=verifyRestrictedRoleEnvironment(env);
 const old=unpack(env.XILE_C38_STATION_PINS),v3=unpack(env.XILE_C38_V3_STATION_ROLE_SCOPE);
 const roleScope=await validateV3RoleScope(old,v3),caps=unpack(env.XILE_C38_CUSTODY_PINS);
 const ownerPin=(await custodyOwnerPinsV2(caps,env.XILE_OWNER_UID)).owner;
 const custody=await createOfficialOwnerCustodyV2({env,publicPins:caps,buildDigest:env.XILE_C38_BUILD_DIGEST,
   readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const store=createV3StationEvidenceStore(env.XILE_ELECTION_DB);
 const released=createV3C38ReleaseProvider({db:env.XILE_ELECTION_DB,draftService:env.XILE_OWNER_DRAFT_READ,rollEvidence:env.XILE_C38_ROLL_EVIDENCE,
  readVerifiedC38OwnerRelease:id=>custody.readVerifiedRelease(id),readOwnerV3Extension:id=>v.extension.readOwnerV3Extension(id),
  readVerifiedWallClosure:id=>v.closure.readV3WallClose(id),readPrivateIssuePolicy:(id,pin)=>v.policy.readPrivateIssuePolicy(id,pin),
  ownerPin,roleScope});
 const readBoundRelease=released.readBoundRelease;
 const readVerifiedV3StationPlan=createVerifiedStationV3IndexReader({readBoundRelease,readIndex:store.readIndex,roleKeys:roleScope.pins});
 const verifyPartition=createV3PartitionVerifier({readPrivatePackage:d=>env.XILE_C38_ROLL_EVIDENCE.readPrivatePackage(d),readPrivateArtifact:store.readArtifact});
 const verifyPartitionCandidate=createV3PreOpenPartitionReview({verifyPartition,readCandidateRoot:r=>v.projection.readCandidateRoot(r)});
 const authority=createV3StationAuthority({readBoundRelease,readAttestation:store.readAttestation,
  readVerifiedV3StationPlan,verifyPartitionCandidate,roleKeys:roleScope.pins}); // absent writer by design
 const signer=createC38V3RoleSigner({env,roleScope,readBoundRelease,authority,
  readIndependentlyVerifiedIndexCandidate:(id,pin)=>v.index.readIndependentlyVerifiedIndexCandidate(id,pin)});
 return signer; // only these exact-purpose methods leave the resolver
}
export class C38V3StationRole extends WorkerEntrypoint {
 async fetch(){return disabled();}
 async attestCrosswalk(id){need(arguments.length===1,'one-exact-contest');return (await resolvePrivateC38V3Role(this.env)).attestCrosswalk(id);}
 async attestStationPlan(id){need(arguments.length===1,'one-exact-contest');return (await resolvePrivateC38V3Role(this.env)).attestStationPlan(id);}
 async attestPartitions(id){need(arguments.length===1,'one-exact-contest');return (await resolvePrivateC38V3Role(this.env)).attestPartitions(id);}
}

// This can be exported on a dedicated private read-only Worker. It serves no
// HTTP action and has no owner signing secret or access to private profiles.
export class C38V3OwnerExtensionRead extends WorkerEntrypoint {
 async fetch(){return disabled();}
 async readOwnerV3Extension(id){
  need(arguments.length===1&&this.env.ENVIRONMENT==='production'&&this.env.XILE_C38_V3_STATION_CONTROL===PRIVATE_V3_MODE,
   'private-owner-extension-read');
  return createPrimaryV3OwnerExtensionReader(this.env.XILE_ELECTION_DB)(id);
 }
}
