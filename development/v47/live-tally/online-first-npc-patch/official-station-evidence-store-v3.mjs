// Independent v3 storage adapter. No public route. Stored bytes are candidate
// evidence until the authority verifies the signer receipts on read.
import {MAP_VERSION_V3,PHYSICAL_V3,ONLINE_V3,stationIdsV3} from './official-national-station-v3.mjs';
import {STATION_INDEX_V3,LIVE_ROLL_V3,readV3Phase} from './official-national-station-authority-v3.mjs';

const format='xile-frozen-c38-station-partitions/3',roleIds=['directory','roll-witness'];
const H=/^[a-f0-9]{64}$/,S=/^[a-f0-9]{128}$/,K=/^[A-Za-z0-9_-]{1,64}$/;
const ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const enc=new TextEncoder(),F=Object.freeze,sids=stationIdsV3();
const is=(x,r)=>typeof x==='string'&&r.test(x);
const n=(x,a,b)=>Number.isSafeInteger(x)&&a<=x&&x<=b;
const need=(x,e)=>{if(!x)throw Error('station-v3-evidence-store:'+e);};
const parse=s=>JSON.parse(s);
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const pick=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o?.[k]]));
const equal=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const pinKeys=['id','registry','commitment','npcManifest','frozenWorldMs','snapshotRoot','authorityPin','playerRollRoot','planDigest',
 'clockRevision','opensAtUtcMs','closesAtUtcMs','npcRegistered','playerRegistered','partCount','directoryRoot','crosswalkRoot'];
const planKeys=['id','registry','commitment','npcManifest','playerRollRoot','directoryRoot','crosswalkRoot','closesAtUtcMs'];
function bound(pin){
 need(is(pin?.id,ID)&&is(pin.planDigest,H)&&is(pin.crosswalkRoot,H)&&is(pin.npcManifest,H),'missing-contest-bound-key');
 return {...pick(pin,pinKeys),mappingVersion:MAP_VERSION_V3,rollKind:LIVE_ROLL_V3};
}
function indexPlan(pin,plan){
 const stations=plan?.stations;
 need(Array.isArray(stations)&&stations.length===PHYSICAL_V3+1&&equal(plan,pin,planKeys)&&
  plan.format===STATION_INDEX_V3&&plan.mappingVersion===MAP_VERSION_V3&&
  stations.every((r,i)=>r?.id===(i===PHYSICAL_V3?ONLINE_V3:sids[i])&&is(r.rollRoot,H)&&
   n(r.registered?.politicalNpc,0,pin.npcRegistered)&&n(r.registered?.player,0,pin.playerRegistered)&&
   (i===PHYSICAL_V3?r.registered.politicalNpc===0&&r.registered.player===pin.playerRegistered:r.registered.player===0))&&
  stations.reduce((a,r)=>a+r.registered.politicalNpc,0)===pin.npcRegistered,'station-index-shape');
 return {format:STATION_INDEX_V3,mappingVersion:MAP_VERSION_V3,...pick(plan,planKeys),
  stations:stations.map(s=>({id:s.id,rollRoot:s.rollRoot,registered:{player:s.registered.player,politicalNpc:s.registered.politicalNpc}}))};
}
export async function stationV3IndexCandidate(pin,plan){
 const content=indexPlan(pin,plan),payload=JSON.stringify(content);
 need(enc.encode(payload).length<=1900000,'station-index-size');
 return F({payload,planRoot:await sha(payload)});
}
export function stationV3IndexApprovalBytes({pin,planRoot,role,keyId,signedAtUtcMs}={}){
 need(is(planRoot,H)&&roleIds.includes(role)&&is(keyId,K)&&n(signedAtUtcMs,0,pin.opensAtUtcMs-1),'index-signature-context');
 return enc.encode(JSON.stringify([STATION_INDEX_V3,'freeze',role,keyId,signedAtUtcMs,bound(pin),planRoot]));
}
export function createV3StationEvidenceStore(db){
 need(typeof db?.prepare==='function','private-primary-binding');
 const q=(s,...p)=>(typeof db.withSession==='function'?db.withSession('first-primary'):db).prepare(s).bind(...p);
 const kindWeStore=k=>['crosswalk','partitions','station-plan'].includes(k);
 async function get(id,kind){
  need(is(id,ID)&&kindWeStore(kind),'evidence-key');
  const r=await q('SELECT plan_digest,digest,body FROM xile_ref_station_v3_evidence WHERE election_id=? AND kind=?',id,kind).first();
  if(!r)return null;
  need(typeof r.body==='string'&&enc.encode(r.body).length<=2000000&&await sha(r.body)===r.digest,'evidence-digest');
  const e=parse(r.body);
  need(e?.binding?.id===id&&e.binding.planDigest===r.plan_digest&&e.binding.mappingVersion===MAP_VERSION_V3&&
    e.binding.rollKind===LIVE_ROLL_V3,'private-evidence-context');
  return e;
 }
 async function put(id,kind,binding,data){
  need(id===binding.id&&kindWeStore(kind),'evidence-context');
  const body=JSON.stringify({binding:bound(binding),data}), digest=await sha(body);
  need(enc.encode(body).length<=2000000,'evidence-size');
  const a=await q('INSERT INTO xile_ref_station_v3_evidence(election_id,kind,plan_digest,digest,body) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING',
    id,kind,binding.planDigest,digest,body).run();
  need(a?.success===true&&JSON.stringify(await get(id,kind))===body,'evidence-store-conflict');
 }
 return F({
  async readAttestation(id,kind){
   need(kind==='crosswalk'||kind==='partitions','attestation-kind');
   return (await get(id,kind))?.data??null;
  },
  async storeAttestation({id,kind,approval,proofs}={}){
   need((kind==='crosswalk'||kind==='partitions')&&approval?.kind===kind&&approval.id===id&&
    approval.rollKind===LIVE_ROLL_V3&&approval.mappingVersion===MAP_VERSION_V3&&Array.isArray(proofs)&&proofs.length===2,'attestation-evidence-only');
   await put(id,kind,approval,{approval,proofs});
  },
  async readIndex(id){return get(id,'station-plan');},
  async storeIndex(pin,{planRoot,payload,proofs}={}){
   need(typeof payload==='string'&&is(planRoot,H)&&Array.isArray(proofs)&&proofs.length===2,'private-index-only');
   const canonical=await stationV3IndexCandidate(pin,parse(payload));
   need(canonical.payload===payload&&canonical.planRoot===planRoot,'private-index-root');
   await put(pin.id,'station-plan',pin,{planRoot,payload,proofs});
  },
  async readArtifact(id,root){
   need(is(id,ID)&&is(root,H),'artifact-key');
   const p=await q('SELECT body FROM xile_ref_station_v3_artifact WHERE digest=? AND election_id=?',root,id).first();
   if(!p)return null;
   need(typeof p.body==='string'&&enc.encode(p.body).length<=2000000&&await sha(p.body)===root,'artifact-digest');return p.body;
  },
  async storeArtifact(id,root,text){
   need(is(id,ID)&&is(root,H)&&typeof text==='string'&&enc.encode(text).length<=2000000&&await sha(text)===root,'artifact-bound-key');
   const d=parse(text);
   need(Array.isArray(d)?d.length===5&&d[0]===format&&d[1]==='page'&&is(d[2],H)&&Array.isArray(d[4]):
    d?.id===id&&d.format===format&&d.mappingVersion===MAP_VERSION_V3&&is(d.crosswalkRoot,H)&&
    Array.isArray(d.stationIds)&&d.stationIds.length===PHYSICAL_V3&&d.stationIds.every((id,i)=>id===sids[i])&&
    (Array.isArray(d.rows)!==Array.isArray(d.pages)),'not-a-station-v3-partition-artifact');
   const a=await q('INSERT INTO xile_ref_station_v3_artifact(digest,election_id,body) VALUES(?,?,?) ON CONFLICT DO NOTHING',root,id,text).run();
   need(a?.success===true&&(await q('SELECT body FROM xile_ref_station_v3_artifact WHERE digest=? AND election_id=?',root,id).first())?.body===text,
    'artifact-store-conflict');
  },
 });
}
export function createVerifiedStationV3IndexReader({readBoundRelease,readNpcBackgroundRelease,readIndex,roleKeys}={}){
 need(typeof readBoundRelease==='function'&&typeof readIndex==='function'&&Array.isArray(roleKeys)&&roleKeys.length>=2&&roleKeys.length<=32,
  'index-reader-bindings');
 const ring=new Map(),material=new Set();
 for(const k of roleKeys){
  need(k&&is(k.keyId,K)&&is(k.custodianId,K)&&is(k.publicKey,H)&&roleIds.includes(k.role)&&!ring.has(k.keyId)&&!material.has(k.publicKey)&&
   n(k.notBeforeUtcMs,0,253402271999999)&&n(k.notAfterUtcMs,k.notBeforeUtcMs+1,253402271999999)&&
   (k.revokedAtUtcMs===null||n(k.revokedAtUtcMs,k.notBeforeUtcMs,253402271999999)),'index-trust-pin');
  const imported=crypto.subtle.importKey('raw',bytes(k.publicKey),'Ed25519',false,['verify']);imported.catch(()=>{});
  ring.set(k.keyId,F({...k,imported}));material.add(k.publicKey);
 }
 return async function readVerifiedV3StationPlan(id,{phase,planRoot}={}){
  const source=phase==='npc-background'?readNpcBackgroundRelease:readBoundRelease;
  const pin=await readV3Phase(source,id,phase),r=await readIndex(id),x=r?.data;
  need(r&&equal(r.binding,bound(pin),[...pinKeys,'mappingVersion','rollKind'])&&typeof x?.payload==='string'&&is(x.planRoot,H)&&
   (planRoot===undefined||planRoot===x.planRoot)&&Array.isArray(x.proofs)&&x.proofs.length===2,'index-not-pinned');
  const p=parse(x.payload),canonical=await stationV3IndexCandidate(pin,p);
  need(canonical.planRoot===x.planRoot&&canonical.payload===x.payload,'index-canonical-root');
  const seen=new Set(),owners=new Set();
  for(const v of x.proofs){
   const k=ring.get(v?.keyId);
   need(k&&Object.keys(v).length===4&&v.role===k.role&&!seen.has(k.role)&&!owners.has(k.custodianId)&&pin.activeKeyIds.includes(k.keyId)&&
    n(v.signedAtUtcMs,k.notBeforeUtcMs,pin.nowUtcMs)&&v.signedAtUtcMs<k.notAfterUtcMs&&
    (k.revokedAtUtcMs===null||v.signedAtUtcMs<k.revokedAtUtcMs)&&is(v.signature,S),'index-signature-context');
   const msg=stationV3IndexApprovalBytes({pin,planRoot:x.planRoot,role:k.role,keyId:k.keyId,signedAtUtcMs:v.signedAtUtcMs});
   need(await crypto.subtle.verify('Ed25519',await k.imported,bytes(v.signature),msg),'index-signature');
   seen.add(k.role);owners.add(k.custodianId);
  }
  const now=await readV3Phase(source,id,phase);
  need(phase!=='npc-background'||equal(pin,now,['onlineReleasePlanDigest','onlineReleaseIssueDigest','publicationSealRoot']),'npc-release-marker-changed');
  need(equal(pin,now,[...pinKeys,'phase','closedAtUtcMs','publishedAtUtcMs','closureSealRoot'])&&now.activeKeyIds.length===pin.activeKeyIds.length&&
   now.activeKeyIds.every(k=>pin.activeKeyIds.includes(k)),'index-release-changed');
  return F({...p,verified:true,phase,planRoot:x.planRoot});
 };
}