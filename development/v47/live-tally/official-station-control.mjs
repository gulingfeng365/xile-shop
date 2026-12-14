// Privileged service adapter; never expose these methods as a public route.
import {stationStoreMessage} from './official-station-read-store.mjs';
const HEX=/^[a-f0-9]{64}$/,SIG=/^[a-f0-9]{128}$/,CID=/^c38-ref-[A-Za-z0-9_-]{1,54}$/,SID=/^[A-Za-z0-9_-]{1,64}$/;
const W=new TextEncoder(),roles=['directory','roll-witness','tally-auditor'];
const int=(n,cap=200000000)=>Number.isSafeInteger(n)&&n>=0&&n<=cap;
const ok=(v,m)=>{if(!v)throw Error('station-control:'+m);};
const is=(s,re)=>typeof s==='string'&&re.test(s);
const raw=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const digest=async val=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',W.encode(val))),v=>v.toString(16).padStart(2,'0')).join('');
const electionSQL=`SELECT e.id,e.registry,e.commitment,e.player_roll,e.npc_roll,e.start_ms,e.end_ms,e.closed_by_ms,json_extract(w.manifest_json,'$.worldMs') AS frozen_world_ms,
 json_extract(w.manifest_json,'$.text') AS proposal_text,w.manifest_digest AS world_authority
 FROM xile_new_referendum e JOIN xile_ref_publication_seal s ON s.election_id=e.id
 JOIN xile_ref_publication_approval a ON a.election_id=e.id AND a.plan_digest=s.plan_digest
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 LEFT JOIN xile_ref_npc_v2_authority_revoked wr ON wr.contest_id=w.contest_id
 LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id
 WHERE e.id=? AND r.election_id IS NULL AND wr.contest_id IS NULL`;
export function createOfficialStationControl({db,signers,readFrozenStations,readAuditedTally,readWorldClock,readApprovedPreset}={}){
 ok(typeof db?.prepare==='function'&&Array.isArray(signers)&&signers.length===3
  &&[readFrozenStations,readAuditedTally,readWorldClock,readApprovedPreset].every(f=>typeof f==='function'),'unconfigured');
 const S=new Map(),seen=new Set(),ids=new Set();
 for(const k of signers){
  ok(roles.includes(k.role)&&!S.has(k.role)&&is(k.keyId,SID)&&!ids.has(k.keyId)&&is(k.publicKey,HEX)&&!seen.has(k.publicKey)&&typeof k.sign==='function','signer-config');
  const key=crypto.subtle.importKey('raw',raw(k.publicKey),'Ed25519',false,['verify']);key.catch(()=>{});
  S.set(k.role,{...k,key});seen.add(k.publicKey);ids.add(k.keyId);
 }
 const primary=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 async function sign(role,kind,electionId,planRoot,serial,payloadRoot){
  const s=S.get(role), bytes=stationStoreMessage({kind,role,keyId:s.keyId,electionId,planRoot,serial,payloadRoot});
  const signature=await s.sign(bytes);
  ok(is(signature,SIG)&&await crypto.subtle.verify('Ed25519',await s.key,raw(signature),bytes),'signer-invalid-response');
  return [s.keyId,signature];
 }
 async function event(q,electionId){
  ok(is(electionId,CID),'invalid-election');
  const e=await q(electionSQL,electionId).first();
  ok(e?.id===electionId&&is(e.registry,HEX)&&is(e.commitment,HEX)&&int(e.start_ms,253402271999999)&&int(e.end_ms,253402271999999)&&e.start_ms<e.end_ms
    &&int(e.player_roll)&&int(e.npc_roll),'unsealed-or-revoked');
  return e;
 }
 return Object.freeze({
  async freeze(electionId){
   const d=primary(),q=(s,...x)=>d.prepare(s).bind(...x),e=await event(q,electionId);
   const clock=await readWorldClock();
   ok(clock?.rate===50&&int(clock.worldMs,253402271999999)&&clock.worldMs<e.start_ms&&e.closed_by_ms===null,'freeze-window');
   const authority=await readApprovedPreset({id:electionId,registry:e.registry,text:e.proposal_text,worldMs:e.frozen_world_ms});
   ok(authority?.verified===true&&authority.authorityPin===e.world_authority&&is(authority.snapshotRoot,HEX),'missing-approved-world-snapshot');
   const source=await readFrozenStations({id:electionId,registry:e.registry,commitment:e.commitment,frozenWorldMs:e.frozen_world_ms,
    authorityPin:authority.authorityPin,snapshotRoot:authority.snapshotRoot});
   ok(source?.scope==='official-frozen-stations'&&source.electionId===electionId&&source.registry===e.registry
    &&source.commitment===e.commitment&&source.frozenWorldMs===e.frozen_world_ms&&source.snapshotRoot===authority.snapshotRoot
    &&source.authorityPin===authority.authorityPin&&Array.isArray(source.stations)
    &&source.stations.length>0&&source.stations.length<=5000,'unverified-station-source');
   const seen=new Set(),totals={player:0,politicalNpc:0}, stations=[];
   for(const v of source.stations){
    ok(is(v?.id,SID)&&!seen.has(v.id)&&is(v.rollRoot,HEX)
      &&int(v.registered?.player)&&int(v.registered?.politicalNpc),'invalid-station-row');
    stations.push({id:v.id,rollRoot:v.rollRoot,registered:{player:v.registered.player,politicalNpc:v.registered.politicalNpc}});
    seen.add(v.id);totals.player+=v.registered.player;totals.politicalNpc+=v.registered.politicalNpc;
   }
   ok(totals.player===e.player_roll&&totals.politicalNpc===e.npc_roll,'incorrect-roster-total');
   stations.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
   const payload=JSON.stringify({electionId,registry:e.registry,commitment:e.commitment,closesAt:e.end_ms,stations});
   const planRoot=await digest(payload);
   const prior=await q('SELECT plan_root FROM xile_ref_station_plan WHERE election_id=?',electionId).first();
   if(prior){ok(prior.plan_root===planRoot,'immutable-plan-mismatch');return {planRoot,replayed:true};}
   const [a,b]=await Promise.all([sign('directory','freeze',electionId,planRoot,0,planRoot),
    sign('roll-witness','freeze',electionId,planRoot,0,planRoot)]);
   // Recheck revocation and open window atomically with persistence.
   const c=await readWorldClock();
   ok(c?.rate===50&&int(c.worldMs,253402271999999),'clock-unavailable');
   const added=await q(`INSERT INTO xile_ref_station_plan SELECT ?,?,?,?,?,?,? FROM xile_new_referendum e
    WHERE e.id=? AND e.closed_by_ms IS NULL AND e.start_ms>? AND e.commitment=? AND e.registry=?
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=e.id)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=e.id)
    AND NOT EXISTS(SELECT 1 FROM xile_ref_station_plan p WHERE p.election_id=e.id)`,
    electionId,planRoot,payload,...a,...b,electionId,c.worldMs,e.commitment,e.registry).run();
   ok(added.meta?.changes===1,'freeze-raced-or-revoked');
   return {planRoot,replayed:false};
  },
  async publishCount(electionId){
   const d=primary(),q=(s,...x)=>d.prepare(s).bind(...x),e=await event(q,electionId);
   const clock=await readWorldClock();
   ok(int(e.closed_by_ms,253402271999999)&&e.closed_by_ms>=e.end_ms&&clock?.rate===50
    &&int(clock.worldMs,253402271999999)&&clock.worldMs>=e.closed_by_ms,'voting-not-closed');
   const plan=await q('SELECT plan_root,payload FROM xile_ref_station_plan WHERE election_id=?',electionId).first();
   ok(is(plan?.plan_root,HEX)&&typeof plan.payload==='string'&&await digest(plan.payload)===plan.plan_root,'missing-frozen-plan');
   const frozen=new Map(JSON.parse(plan.payload).stations.map(v=>[v.id,v]));
   const last=await q('SELECT serial,payload FROM xile_ref_station_publication WHERE election_id=?',electionId).first();
   const oldRows=last?JSON.parse(last.payload).reports:[];
   const audited=await readAuditedTally({id:electionId,closedAt:e.closed_by_ms,registry:e.registry,commitment:e.commitment,planRoot:plan.plan_root});
   ok(audited?.scope==='official-station-reconciliation'&&audited.id===electionId&&audited.closedAt===e.closed_by_ms
     &&audited.registry===e.registry&&audited.commitment===e.commitment&&audited.planRoot===plan.plan_root
     &&Array.isArray(audited.reports)&&audited.reports.length<=frozen.size,'invalid-audit');
   const checked=new Map();
   for(const r of audited.reports){
    const v=frozen.get(r?.stationId), counts={};
    ok(v&&v.rollRoot===r.rollRoot&&is(r.evidenceRoot,HEX)&&!checked.has(r.stationId)
      &&int(r.verifiedAt,253402271999999)&&r.verifiedAt>=e.closed_by_ms&&r.verifiedAt<=clock.worldMs,'invalid-audit-station');
    for(const k of ['player','politicalNpc']){
     const cap=v.registered[k], bins=r.counts?.[k];
     ok(r.reconciledRegistered?.[k]===cap&&bins&&['yes','no','blank','invalid'].every(f=>int(bins[f],cap))
      &&bins.yes+bins.no+bins.blank+bins.invalid<=cap,'audit-counts-disagree');
     counts[k]={yes:bins.yes,no:bins.no,blank:bins.blank,invalid:bins.invalid};
    }
    checked.set(r.stationId,{stationId:r.stationId,rollRoot:r.rollRoot,evidenceRoot:r.evidenceRoot,verifiedAt:r.verifiedAt,
     reconciledRegistered:v.registered,counts});
   }
   for(const old of oldRows)ok(JSON.stringify(checked.get(old.stationId))===JSON.stringify(old),'completed-station-changed');
   if(checked.size===oldRows.length)return {completed:checked.size,replayed:true};
   const serial=(last?.serial??0)+1;
   ok(int(serial,1000000),'serial-limit');
   const reports=[...checked.values()].sort((a,b)=>a.stationId<b.stationId?-1:a.stationId>b.stationId?1:0);
   const payload=JSON.stringify({serial,registry:e.registry,commitment:e.commitment,closedAt:e.closed_by_ms,reports});
   ok(payload.length<=4194304,'checkpoint-size');
   const proof=await sign('tally-auditor','counted',electionId,plan.plan_root,serial,await digest(payload));
   const notRevoked=' AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=?) AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=?)';
   const saved=last?await q('UPDATE xile_ref_station_publication SET serial=?,payload=?,key_id=?,signature=? WHERE election_id=? AND plan_root=? AND serial=?'+notRevoked,
    serial,payload,...proof,electionId,plan.plan_root,last.serial,electionId,electionId).run():
    await q('INSERT INTO xile_ref_station_publication SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM xile_ref_station_publication WHERE election_id=?)'+notRevoked,
     electionId,plan.plan_root,serial,payload,...proof,electionId,electionId,electionId).run();
   ok(saved.meta?.changes===1,'publication-raced-or-revoked');
   return {completed:reports.length,replayed:false};
  }
 });
}
