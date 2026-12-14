// Private: compile off-request with createChamberCidBridge and the approved
// assignment stream. Workers consume only the independently pinned small index.
const need=(x,m)=>{if(!x)throw Error('station-source:'+m)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const n=(v,limit)=>Number.isSafeInteger(v)&&v>=0&&v<=limit;
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const fields=['id','registry','commitment','frozenWorldMs','snapshotRoot','authorityPin','playerRollRoot','npcManifest','directoryRevision','directoryRoot','revision','periodId','rosterRoot','scopeId','tier','players','npcs','onlineStationId'];
const context=p=>Object.fromEntries(fields.map(k=>[k,p[k]]));
const format='xile-official-station-index/1';
async function check(p,directory){
 need(key(p.id)&&p.id.startsWith('c38-ref-')&&n(p.frozenWorldMs,253402271999999)&&n(p.players,1000)&&n(p.npcs,100000000)
   &&['registry','commitment','snapshotRoot','authorityPin','playerRollRoot','npcManifest','directoryRoot','rosterRoot'].every(k=>hex(p[k]))
   &&['revision','directoryRevision','periodId','scopeId'].every(k=>typeof p[k]==='string'&&p[k].length>0&&p[k].length<=96)
   &&['federal','state','city','district'].includes(p.tier),'invalid-pins');
 // One specifically approved nationwide online station is possible only for
 // players. Never collapse a local constituency or infer a national office.
 need(p.onlineStationId===undefined||(p.tier==='federal'&&key(p.onlineStationId)),'invalid-online-scope');
 const places=await directory.read({revision:p.directoryRevision,expectedRoot:p.directoryRoot,frozenWorldMs:p.frozenWorldMs});
 need(places?.verifierDirectory?.approved===true&&places.verifierDirectory.revision===p.directoryRevision
   &&places.verifierDirectory.frozenWorldMs===p.frozenWorldMs,'directory-unverified');
 return (district,stationId)=>{
   if(p.onlineStationId!==undefined&&stationId===p.onlineStationId){need(district===null,'online-station-has-no-district');return;}
   const d=places.readTerritory('district',district);
   need(d?.official===true&&d.root===p.directoryRoot&&d.lineage.at(-1)?.id===district
     &&d.lineage.some(u=>u.id===p.scopeId&&u.tier===p.tier),'outside-approved-directory');
 };
}
function ageOK(birth,now){
 if(!Number.isSafeInteger(birth)||birth< -62135596800000||birth>now)return false;
 const b=new Date(birth+28800000),f=new Date(now+28800000);
 return f.getUTCFullYear()-b.getUTCFullYear()-Number(f.getUTCMonth()*32+f.getUTCDate()<b.getUTCMonth()*32+b.getUTCDate())>=18;
}
// pages: globally CID-sorted private {cid,stationId} batches, <=512.
// Each CID must be attested by the same frozen bridge (not a current user lookup).
export async function compileOfficialStationIndex({pin,directory,stations,readRoster,pages}){
 const p=Object.freeze(context(pin)),validate=await check(p,directory);
 need(Array.isArray(stations)&&stations.length>0&&stations.length<=5000,'station-count');
 const byId=new Map(), uids=new Set();
 for(const {id,district} of stations){
  validate(district,id);need(key(id)&&!byId.has(id),'duplicate-station');
  byId.set(id,{id,district,registered:{player:0,politicalNpc:0},block:[],root:await sha(JSON.stringify([format,p,id,district]))});
 }
 need(p.onlineStationId===undefined||byId.has(p.onlineStationId),'missing-national-station');
 async function flush(s){
  if(s.block.length){s.root=await sha(JSON.stringify([s.root,s.block]));s.block=[];}
 }
 let last='',players=0,npcs=0;
 for await(const batch of pages){
  need(Array.isArray(batch)&&n(batch.length,512)&&batch.length,'invalid-page');
  const entries=batch.map(({cid,stationId})=>({cid,stationId}));
  for(const x of entries){
   need(typeof x.cid==='string'&&x.cid>last&&byId.has(x.stationId),'duplicate-unordered-or-unassigned');
   last=x.cid;
  }
  const req={revision:p.revision,directoryRevision:p.directoryRevision,periodId:p.periodId,frozenWorldMs:p.frozenWorldMs};
  const result=await readRoster({...req,cids:entries.map(x=>x.cid)});
  need(Object.keys(req).every(k=>result?.[k]===req[k])&&Array.isArray(result.rows)&&result.rows.length===entries.length,'incomplete-roster');
  for(let i=0;i<entries.length;i++){
   const x=entries[i],r=result.rows[i],s=byId.get(x.stationId);
   need(r?.cid===x.cid&&r.alive===true&&r.registered===true&&ageOK(r.bornWorldMs,p.frozenWorldMs)
      &&Array.isArray(r.voteTiers)&&r.voteTiers.includes(p.tier),'ineligible-or-wrong-residence');
   if(r.source==='player'&&p.onlineStationId!==undefined){
    need(s.id===p.onlineStationId,'wrong-national-station');
    validate(r.homeUnitId);
   }else need(s.id!==p.onlineStationId&&r.homeUnitId===s.district,'wrong-residence');
   if(r.source==='player'){
    need(typeof r.principalId==='string'&&r.principalId.length&&!uids.has(r.principalId)&&!/^PN[0-9]{9}$/.test(x.cid)&&++players<=p.players,'invalid-player');
    uids.add(r.principalId);s.registered.player++;
   }else{
    need(r.source==='npc'&&r.npcTier==='political'&&r.principalId===x.cid&&/^PN[0-9]{9}$/.test(x.cid)&&++npcs<=p.npcs,'invalid-npc');
    s.registered.politicalNpc++;
   }
   s.block.push([r.source,r.cid,r.principalId]);
   if(s.block.length===512)await flush(s);
  }
 }
 need(players===p.players&&npcs===p.npcs,'incomplete-totals');
 const rows=[];
 for(const s of [...byId.values()].sort((a,b)=>a.id<b.id?-1:1)){
  await flush(s);rows.push({id:s.id,district:s.district,registered:s.registered,rollRoot:s.root});
 }
 const text=JSON.stringify({format,p,rows});
 return {text,indexRoot:await sha(text)};
}
const sql=`SELECT a.player_roll_root,a.npc_manifest,a.player_registered,a.npc_registered
 FROM xile_new_referendum e JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=a.plan_digest AND s.clock_revision=a.clock_revision
 JOIN xile_ref_basis b ON b.election_id=e.id AND b.player_roll_root=a.player_roll_root AND b.npc_manifest=a.npc_manifest
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 WHERE e.id=? AND e.registry=? AND e.commitment=? AND e.closed_by_ms IS NULL
 AND e.registry=a.registry AND e.commitment=a.commitment AND e.player_roll=a.player_registered AND e.npc_roll=a.npc_registered
 AND w.manifest_digest=? AND json_extract(w.manifest_json,'$.snapshotRoot')=? AND json_extract(w.manifest_json,'$.worldMs')=?
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)`;
// Index approval MUST independently attest the station assignments against the
// two actual sealed rolls. Do not use a digest supplied by the index store itself.
export function createOfficialFrozenStations({db,directory,readApprovedIndexPin,readPrivateIndex}){
 return async function readFrozenStations(input){
  const {id,registry,commitment,authorityPin,snapshotRoot,frozenWorldMs}=input;
  const req=Object.freeze({id,registry,commitment,authorityPin,snapshotRoot,frozenWorldMs});
  const d=db.withSession?db.withSession('first-primary'):db;
  const a=await d.prepare(sql).bind(id,registry,commitment,authorityPin,snapshotRoot,frozenWorldMs).first();
  need(a,'unsealed-or-revoked');
  const pin=await readApprovedIndexPin(req);
  need(pin?.verified===true&&hex(pin.indexRoot)&&Object.keys(req).every(k=>pin[k]===req[k]),'unapproved-index');
  const {indexRoot}=pin,p=context(pin);
  need(p.playerRollRoot===a.player_roll_root&&p.npcManifest===a.npc_manifest&&p.players===a.player_registered&&p.npcs===a.npc_registered,'sealed-roll-mismatch');
  const validate=await check(p,directory),raw=await readPrivateIndex(indexRoot);
  need(typeof raw==='string'&&raw.length<=2000000&&await sha(raw)===indexRoot,'private-index-drift');
  const doc=JSON.parse(raw);
  need(doc.format===format&&JSON.stringify(doc.p)===JSON.stringify(p)&&Array.isArray(doc.rows)&&doc.rows.length>0&&doc.rows.length<=5000,'wrong-index');
  let last='',players=0,npcs=0;
  const stations=doc.rows.map(({id,district,registered:{player,politicalNpc},rollRoot})=>{
   validate(district,id);
   need(p.onlineStationId===undefined||(id===p.onlineStationId?politicalNpc===0:player===0),'online-station-mixed');
   need(key(id)&&id>last&&hex(rollRoot)&&n(player,p.players)&&n(politicalNpc,p.npcs),'bad-station');
   last=id;players+=player;npcs+=politicalNpc;
   return {id,rollRoot,registered:{player,politicalNpc}};
  });
  need(p.onlineStationId===undefined||stations.some(s=>s.id===p.onlineStationId),'missing-national-station');
  need(players===p.players&&npcs===p.npcs,'count-drift');
  return {scope:'official-frozen-stations',electionId:id,registry,commitment,authorityPin,snapshotRoot,frozenWorldMs,stations};
 };
}

