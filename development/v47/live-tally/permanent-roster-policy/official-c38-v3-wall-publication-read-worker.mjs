// Independent read-only source for the V3 wall certifier. Deliberately has
// no dependency on the wall-close receipt reader, and no signing secret.
import {WorkerEntrypoint} from 'cloudflare:workers';
import {createPrimaryOwnerGrantReaderV2} from './official-owner-grant.mjs';
import {createOfficialOwnerCustodyV2,custodyOwnerPinsV2} from './official-custody-v2.mjs';
import {createV3StationAuthority} from './official-national-station-authority-v3.mjs';
import {createV3StationEvidenceStore} from './official-station-evidence-store-v3.mjs';
import {createV3C38ReleaseProvider,validateV3RoleScope} from './official-c38-release-source-v3.mjs';
import {PRIVATE_V3_MODE} from './official-c38-station-role-v3.mjs';
import {createV3OnlineStationEvidenceWarehouse} from './v3-online-station-evidence-d1.mjs';
import {createVerifiedV3OnlineStationEvidenceReader} from './v3-online-station-runtime-reader.mjs';

const ensure=(x,m)=>{if(!x)throw Error('v3-wall-publication-source:'+m);};
const denied=()=>new Response(null,{status:403,headers:{'cache-control':'private,no-store'}});
const config=x=>{ensure(typeof x==='string'&&x.length>0&&x.length<=16000,'private-pins');return JSON.parse(x);};
const unavailable=async()=>{throw Error('v3-wall-publication-source:phase-capability-unavailable');};
export async function makeV3WallPublicationSource(env){
 ensure(env?.ENVIRONMENT==='production'&&env.XILE_C38_STATION_CONTROL==='verified-owner-release-only/1'&&
   env.XILE_C38_V3_STATION_CONTROL===PRIVATE_V3_MODE&&
   ['C38_CROSSWALK_PRIVATE_KEY','OWNER_APPROVAL_ED25519_PKCS8','CUSTODY_ED25519_PKCS8','XILE_DB']
    .every(k=>!Object.hasOwn(env,k))&&typeof env.XILE_C38_V3_OWNER_EXTENSION_READ?.readOwnerV3Extension==='function',
   'read-only-no-role-credentials');
 const caps=config(env.XILE_C38_CUSTODY_PINS),ownerPin=(await custodyOwnerPinsV2(caps,env.XILE_OWNER_UID)).owner;
 const roleScope=await validateV3RoleScope(config(env.XILE_C38_STATION_PINS),config(env.XILE_C38_V3_STATION_ROLE_SCOPE));
 const db=env.XILE_ELECTION_DB,d=env.XILE_OWNER_DRAFT_READ;
 const custody=await createOfficialOwnerCustodyV2({env,publicPins:caps,buildDigest:env.XILE_C38_BUILD_DIGEST,
   readCurrentGrant:createPrimaryOwnerGrantReaderV2(env)});
 const source=createV3C38ReleaseProvider({db,draftService:d,rollEvidence:env.XILE_C38_ROLL_EVIDENCE,
  readPermanentSource:(id,m)=>env.XILE_V3_PERMANENT_SOURCE_READ?.readVerified?.(id,m),
  readVerifiedC38OwnerRelease:id=>custody.readVerifiedRelease(id),readOwnerV3Extension:id=>env.XILE_C38_V3_OWNER_EXTENSION_READ.readOwnerV3Extension(id),
  readVerifiedWallClosure:unavailable,readPrivateIssuePolicy:unavailable,ownerPin,roleScope});
 const store=createV3StationEvidenceStore(db);
 const online=createVerifiedV3OnlineStationEvidenceReader({readNpcBackgroundRelease:source.readNpcBackgroundRelease,
  readRecord:createV3OnlineStationEvidenceWarehouse(db).readRecord,readArtifact:store.readArtifact,roleKeys:roleScope.pins});
 const a=createV3StationAuthority({readBoundRelease:unavailable,readPrecertificateRelease:source.readPrecertificateRelease,
  hasOnlineMarker:source.hasOnlineMarker,readVerifiedOnlineProof:online.readProof,
  readAttestation:store.readAttestation,readVerifiedV3StationPlan:unavailable,verifyPartitionCandidate:unavailable,
  roleKeys:roleScope.pins}); // no writer or closure read available to this object
 return a.readPublicationPinForWallSeal;
}
export class C38V3WallPublicationRead extends WorkerEntrypoint {
 async fetch(){return denied();}
 async readOfficialPublication(id){
  ensure(arguments.length===1,'one-exact-contest');return (await makeV3WallPublicationSource(this.env))(id);
 }
}

export default {fetch(){return new Response(null,{status:403,headers:{'cache-control':'no-store'}});}};
