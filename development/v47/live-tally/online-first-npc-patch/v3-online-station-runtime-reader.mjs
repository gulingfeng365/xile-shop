// Read-only runtime adapters for the distinct native-release evidence domain.
import {verifyV3OnlineStationProof} from './v3-online-station-attestation.mjs';
import {readV3Phase} from './official-national-station-authority-v3.mjs';
import {stationV3IndexCandidate} from './official-station-evidence-store-v3.mjs';
const F=Object.freeze,H=/^[a-f0-9]{64}$/,te=new TextEncoder();
const keys=['id','registry','commitment','planDigest','npcManifest','authorityPin','snapshotRoot','playerRollRoot','frozenWorldMs',
 'clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount','directoryRoot','crosswalkRoot',
 'publicationSealRoot','publishedAtUtcMs','onlineReleaseIssueDigest','onlineReleasePlanDigest','processingExpiresAtUtcMs'];
const equal=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const need=(ok,m)=>{if(!ok)throw Error('c38-v3-online-station-reader:'+m);};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export function createVerifiedV3OnlineStationEvidenceReader({readNpcBackgroundRelease,readRecord,readArtifact,roleKeys}={}){
 need([readNpcBackgroundRelease,readRecord,readArtifact].every(x=>typeof x==='function'),'private bindings required');
 async function signature(pin,kind,root){
  const x=await readRecord(pin.id,kind);
  need(x?.binding?.kind===kind,'native-derived evidence pending');
  const {planRoot,partitionRoot}=x.binding;
  const candidate={id:pin.id,kind,release:pin,verified:true,
   ...(kind==='crosswalk'?{}:{planRoot}),...(kind==='partitions'?{partitionRoot}:{}),...(kind==='station-plan'?{payload:x.payload}:{})};
  const v=await verifyV3OnlineStationProof({kind,pin,candidate,proofs:x.proofs,roleKeys});
  need(JSON.stringify(v)===JSON.stringify(x),'native-derived evidence changed');
  if(kind==='station-plan'){
   const row=JSON.parse(v.payload),canonical=await stationV3IndexCandidate(pin,row);
   need(canonical.payload===v.payload&&canonical.planRoot===planRoot,'station index disagreement');
   if(root!==undefined)need(planRoot===root,'unexpected station plan');
   return {plan:row,planRoot};
  }
  if(kind==='partitions'){
   need(root===planRoot&&H.test(partitionRoot),'partition is not for exact signed station plan');
   const a=await readArtifact(pin.id,partitionRoot);
   need(typeof a==='string'&&te.encode(a).length<=2000000&&await sha(a)===partitionRoot,'immutable partition receipt missing or damaged');
   const p=JSON.parse(a);
   need(p.format==='xile-frozen-c38-station-partitions/3'&&equal(p,pin,
    ['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin','directoryRoot','crosswalkRoot']),
    'partition member package context');
   return {planRoot,partitionRoot};
  }
  return {};
 }
 async function stable(pin){
  const fresh=await readV3Phase(readNpcBackgroundRelease,pin.id,'npc-background');
  need(equal(pin,fresh,keys)&&fresh.nowUtcMs>=pin.nowUtcMs&&fresh.activeKeyIds.length===pin.activeKeyIds.length&&
   fresh.activeKeyIds.every(x=>pin.activeKeyIds.includes(x)),'native release changed or revoked');
 }
 async function inspect(kind,id,expectedPlanRoot){
  need(['crosswalk','station-plan','partitions'].includes(kind),'invalid-purpose');
  const pin=await readV3Phase(readNpcBackgroundRelease,id,'npc-background');
  await signature(pin,'crosswalk');
  let planRoot=null,partitionRoot=null,plan=null;
  if(kind!=='crosswalk')({planRoot,plan}=await signature(pin,'station-plan',expectedPlanRoot));
  if(kind==='partitions')({partitionRoot}=await signature(pin,'partitions',planRoot));
  await stable(pin);
  return F({id,kind,verified:true,release:pin,plan,planRoot,partitionRoot});
 }
 return F({
  readProof:inspect,
  async readStationPlan(id,{phase,planRoot}={}){
   need(['npc-background','published','closed'].includes(phase),'no online-derived station plan in legacy prepare phase');
   const r=await inspect('station-plan',id,planRoot);
   return F({...r.plan,verified:true,phase,planRoot:r.planRoot});
  }
 });
}
