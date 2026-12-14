// Primary private D1 checkpoint/catalog adapter. This module is never routed
// publicly and never accepts voter rows or key material.
import {MAP_VERSION_V3,PHYSICAL_V3} from './official-national-station-v3.mjs';
import {decodeStationRowsV3} from './official-station-compact-rows-v3.mjs';
import {LIVE_ROLL_V3} from './official-national-station-authority-v3.mjs';

const ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,H=/^[a-f0-9]{64}$/;
const enc=new TextEncoder(),F=Object.freeze,cap=32768;
const pred='election_id=? AND plan_digest=? AND npc_manifest=? AND crosswalk_root=? AND directory_root=?';
const cols='election_id,plan_digest,npc_manifest,crosswalk_root,directory_root';
const ct='xile_ref_station_v3_projection_checkpoint',mt='xile_ref_station_v3_projection_candidate';
const is=(x,r)=>typeof x==='string'&&r.test(x);
const n=(x,l,h)=>Number.isSafeInteger(x)&&l<=x&&x<=h;
const need=(x,m)=>{if(!x)throw Error('v3-private-projection-store:'+m);};
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
function key(k,part=false){
 need(k&&is(k.id,ID)&&[k.planDigest,k.npcManifest,k.crosswalkRoot,k.directoryRoot].every(x=>is(x,H))&&
  (!part||n(k.part,0,1999)),'input-key');
 const a=[k.id,k.planDigest,k.npcManifest,k.crosswalkRoot,k.directoryRoot];return part?[...a,k.part]:a;
}
function checkpoint(row,k){
 need(same(row,k,['part','npcManifest','crosswalkRoot'])&&(Object.keys(row).length===6&&!Object.hasOwn(row,'sourceSealRoot')||Object.keys(row).length===7&&is(row.sourceSealRoot,H))&&row.mappingVersion===MAP_VERSION_V3&&
  is(row.memberRoot,H),'checkpoint-shape');
 decodeStationRowsV3(row.packed,{mode:'registered',source:'political-npc'});return row;
}
function candidate(row,k){
 need(same(row,k,['id','planDigest','npcManifest','crosswalkRoot','directoryRoot'])&&Object.keys(row).length===13&&
  row.mappingVersion===MAP_VERSION_V3&&row.rollKind===LIVE_ROLL_V3&&is(row.partitionRoot,H)&&is(row.distributionDigest,H)&&
  n(row.parts,500,2000)&&row.physicalStations===PHYSICAL_V3&&n(row.npcRegistered,0,100000000)&&Array.isArray(row.counts)&&
  row.counts.length===PHYSICAL_V3&&row.counts.every(x=>n(x,0,row.npcRegistered))&&
  row.counts.reduce((a,b)=>a+b,0)===row.npcRegistered,'candidate-shape');
 return row;
}
async function unwrap(row,k,validate){
 if(!row)return null;
 need(typeof row.body==='string'&&enc.encode(row.body).length<=cap&&is(row.digest,H)&&await hash(row.body)===row.digest,'digest-drift');
 const x=validate(JSON.parse(row.body),k);
 if(validate===candidate)need(await hash(JSON.stringify(x.counts))===x.distributionDigest,'distribution-digest');
 return x;
}
export function createPrivateV3ProjectionStore({db,artifactStore}={}){
 need(typeof db?.prepare==='function'&&[artifactStore?.readArtifact,artifactStore?.storeArtifact].every(x=>typeof x==='function'),'private-store-bindings');
 const q=(s,...a)=>(typeof db.withSession==='function'?db.withSession('first-primary'):db).prepare(s).bind(...a);
 async function put(s,keys,row,get){
  const b=JSON.stringify(row);need(enc.encode(b).length<=cap,'checkpoint-body-size');
  const out=await q(s,...keys,await hash(b),b).run();
  need(out?.success===true&&JSON.stringify(await get())===b,'immutable-checkpoint-or-candidate-drift');
 }
 const getCheckpoint=async k=>unwrap(await q(`SELECT body,digest FROM ${ct} WHERE ${pred} AND part=?`,...key(k,true)).first(),k,checkpoint);
 const getCandidate=async k=>unwrap(await q(`SELECT body,digest FROM ${mt} WHERE ${pred}`,...key(k)).first(),k,candidate);
 function bounded(first,end,size){need(n(first,0,2000)&&n(end,first,Math.min(2000,first+size)),'bounded-checkpoint-page');}
 return F({
  getCheckpoint,getCandidate,
  readArtifact:artifactStore.readArtifact,
  storeArtifact:artifactStore.storeArtifact,
  async listCheckpoints(k,first,end){
   bounded(first,end,16);
   const r=await q(`SELECT part,body,digest FROM ${ct} WHERE ${pred} AND part>=? AND part<? ORDER BY part`,...key(k),first,end).all();
   need(r?.success===true&&Array.isArray(r.results)&&r.results.length<=end-first,'checkpoint-page-rows');
   return Promise.all(r.results.map(x=>unwrap(x,{...k,part:x.part},checkpoint)));
  },
  async listCompleted(k,first,end){
   bounded(first,end,32);
   const r=await q(`SELECT part FROM ${ct} WHERE ${pred} AND part>=? AND part<? ORDER BY part`,...key(k),first,end).all();
   need(r?.success===true&&Array.isArray(r.results)&&r.results.length<=end-first,'checkpoint-page-keys');
   return r.results.map(x=>x.part);
  },
  async putCheckpoint(k,row){
   return put(`INSERT INTO ${ct}(${cols},part,digest,body) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`,
    key(k,true),checkpoint(row,k),()=>getCheckpoint(k));
  },
  async putCandidate(k,row){
   return put(`INSERT INTO ${mt}(${cols},partition_root,digest,body) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`,
    [...key(k),row?.partitionRoot],candidate(row,k),()=>getCandidate(k));
  },
 });
}

