// Server-only. Compile each full part as a separate budgeted background task,
// never in the request path. The post-close reader checks a compact, independently
// attested matrix, not 25 million raw people. No ballots or approvals are written.
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
const format='xile-frozen-c38-station-partitions/1';
const need=(x,m)=>{if(!x)throw Error('station-partition:'+m)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x);
const n=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const pack=async(read,manifest,id,registry,commitment)=>{
 need(hex(manifest)&&hex(registry)&&hex(commitment)&&key(id)&&id.startsWith('c38-ref-'),'invalid-context');
 const raw=await read(manifest);
 need(typeof raw==='string'&&raw.length<=524288&&await sha(raw)===manifest,'untrusted-roll');
 const p=JSON.parse(raw);
 need(p.id===id&&p.registry===registry&&p.commitment===commitment&&(await encodeC38RollPackage(p)).text===raw,'wrong-roll');
 return p;
};
// readApprovedCrosswalk is a privileged authority: current signed in-game
// territories + an explicit assignment for every internal C38 location in scope.
// Never synthesize a station ID from a shard index or an unapproved map.
export async function createC38StationPartitionCompiler({id,registry,commitment,npcManifest,readPrivatePackage,readApprovedCrosswalk,directory,eligibility}){
 const p=await pack(readPrivatePackage,npcManifest,id,registry,commitment),f=p.fence;
 const ctx={id,registry,commitment,npcManifest,frozenWorldMs:f.cutoffWorldMs,snapshotRoot:p.snapshotRoot,authorityPin:p.authorityPin};
 const x=await readApprovedCrosswalk(Object.freeze(ctx));
 need(x?.verified===true&&Object.keys(ctx).every(k=>x[k]===ctx[k])&&hex(x.directoryRoot)&&hex(x.crosswalkRoot)
    &&Array.isArray(x.assignments)&&x.assignments.length===f.districts.length*16,'crosswalk-not-approved');
 const {directoryRoot,directoryRevision,crosswalkRoot}=x;
 const assignments=x.assignments.map(({station,districtId,stationId})=>[station,districtId,stationId]).sort((a,b)=>a[0]-b[0]);
 need(await sha(JSON.stringify([format,'crosswalk',ctx,directoryRevision,directoryRoot,assignments]))===crosswalkRoot,'crosswalk-drift');
 const geo=await directory.read({revision:directoryRevision,expectedRoot:directoryRoot,frozenWorldMs:f.cutoffWorldMs});
 need(geo?.verifierDirectory?.approved===true&&geo.verifierDirectory.revision===directoryRevision
    &&geo.verifierDirectory.frozenWorldMs===f.cutoffWorldMs,'unverified-directory');
 const assignment=new Map(),homes=new Map();
 for(const [station,districtId,stationId] of assignments){
  const d=geo.readTerritory('district',districtId);
  need(n(station,127)&&f.districts.includes(Math.floor(station/16))&&!assignment.has(station)&&key(stationId)
    &&d?.official===true&&d.root===directoryRoot&&d.lineage.at(-1)?.id===districtId
    &&(!homes.has(stationId)||homes.get(stationId)===districtId),'invalid-crosswalk-location');
  assignment.set(station,stationId);homes.set(stationId,districtId);
 }
 const stationIds=[...homes.keys()].sort(),columns=new Map(stationIds.map((s,i)=>[s,i]));
 const header={format,...ctx,directoryRevision,directoryRoot,crosswalkRoot,stationIds:Object.freeze(stationIds)};
 async function projectPart(part,onProjected){
  need(onProjected===undefined||typeof onProjected==='function','invalid-private-observer');
  need(n(part,p.parts.length-1),'bad-part');
  const expected=p.parts[part],counts=stationIds.map(()=>0),members=[];
  let next=expected.first;
  const actual=await eligibility.readPart({fence:p.fence,expectedBasis:f.basisDigest,part,commitment,visit(row){
   need(row?.ordinal===next++&&typeof row.eligible==='boolean','bad-ordinal');
   if(!row.eligible){if(onProjected)onProjected(row,null);return;}
   const station=assignment.get(row.station);
   need(station&&row.district===Math.floor(row.station/16)&&hex(row.stationSourceRoot)
     &&['birth','census','residence'].includes(row.stationOrigin)
     &&(row.stationOrigin!=='census'||(row.stationSourceRoot===f.censusManifest&&row.ordinal<=25000000))
     &&(row.stationOrigin!=='birth'||row.ordinal>25000000)
     &&typeof row.cid==='string'&&/^PN[0-9]{9}$/.test(row.cid),'missing-authorized-residence');
   const column=columns.get(station);
   counts[column]++;members.push([row.cid,column]);
   if(onProjected)onProjected(row,station);
  }});
  need(next===expected.first+expected.count&&actual.basisDigest===f.basisDigest&&members.length===expected.registered
    &&['part','first','count','registered','rollRoot'].every(k=>actual[k]===expected[k]),'roll-drift');
  const memberRoot=await sha(JSON.stringify([format,'members',npcManifest,crosswalkRoot,part,expected.rollRoot,members]));
  return {part,npcManifest,crosswalkRoot,memberRoot,counts};
 }
 // Merely compacts private checkpoints. Output cannot be used until the
 // independent custodian verifies projection roots and approves the digest.
 async function assemble(checkpoints){
  need(Array.isArray(checkpoints)&&checkpoints.length===p.parts.length,'missing-parts');
  const rows=checkpoints.map((v,i)=>{
   need(v?.part===i&&v.npcManifest===npcManifest&&v.crosswalkRoot===crosswalkRoot&&hex(v.memberRoot)
    &&Array.isArray(v.counts)&&v.counts.length===stationIds.length&&v.counts.every(k=>n(k,p.parts[i].registered))
    &&v.counts.reduce((a,b)=>a+b,0)===p.parts[i].registered,'invalid-checkpoint');
   return [v.memberRoot,v.counts];
  });
  const text=JSON.stringify({...header,rows});
  need(text.length<=2000000,'manifest-too-large');
  return {text,partitionRoot:await sha(text)};
 }
 return Object.freeze({projectPart,assemble});
}
const sql=`SELECT a.player_roll_root,a.npc_manifest,a.player_registered,a.npc_registered,a.political_population,
 a.npc_plan_json,w.manifest_digest
 FROM xile_new_referendum e JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=a.plan_digest AND s.clock_revision=a.clock_revision
 JOIN xile_ref_basis b ON b.election_id=e.id AND b.player_roll_root=a.player_roll_root AND b.npc_manifest=a.npc_manifest
   AND b.political_population=a.political_population AND b.npc_plan_json=a.npc_plan_json
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 JOIN xile_ref_station_plan d ON d.election_id=e.id AND d.plan_root=?
 WHERE e.id=? AND e.registry=? AND e.commitment=? AND e.closed_by_ms=? AND e.closed_by_ms>=e.end_ms
 AND e.registry=a.registry AND e.commitment=a.commitment AND e.player_roll=a.player_registered AND e.npc_roll=a.npc_registered
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)`;
// Use createVerifiedStationReaders(...).readVerifiedPlan (two signatures).
// readApprovedPartitionPin is independent of private storage and verifies
// station roll placement, territory and both sealed source roots.
export function createVerifiedPartitionPlanReader({db,readVerifiedPlan,readApprovedPartitionPin,readPrivatePackage,readPrivatePartitions}){
 return async function readVerifiedPartitionPlan({id,registry,commitment,planRoot,closedAt}){
  need(key(id)&&id.startsWith('c38-ref-')&&[registry,commitment,planRoot].every(hex)&&n(closedAt,253402271999999),'invalid-event');
  const d=db.withSession?db.withSession('first-primary'):db;
  const a=await d.prepare(sql).bind(planRoot,id,registry,commitment,closedAt).first();
  need(a&&hex(a.player_roll_root)&&hex(a.npc_manifest),'unsealed-or-revoked');
  const plan=await readVerifiedPlan(id);
  need(plan?.verified===true&&plan.scope==='official-frozen-stations'&&plan.electionId===id&&plan.planRoot===planRoot
   &&plan.registry===registry&&plan.commitment===commitment&&n(plan.closesAt,closedAt)&&Array.isArray(plan.stations)
   &&plan.stations.length>0&&plan.stations.length<=5000,'wrong-station-plan');
  const scope=Object.freeze({id,registry,commitment,planRoot,npcManifest:a.npc_manifest,playerRollRoot:a.player_roll_root,authorityPin:a.manifest_digest});
  const pin=await readApprovedPartitionPin(scope);
  need(pin?.verified===true&&Object.keys(scope).every(k=>pin[k]===scope[k])&&hex(pin.partitionRoot)&&hex(pin.crosswalkRoot)&&hex(pin.directoryRoot),'unapproved-partitions');
  const {partitionRoot,crosswalkRoot,directoryRoot}=pin;
  const raw=await readPrivatePartitions(partitionRoot);
  need(typeof raw==='string'&&raw.length<=2000000&&await sha(raw)===partitionRoot,'partition-file-drift');
  const m=JSON.parse(raw),p=await pack(readPrivatePackage,a.npc_manifest,id,registry,commitment);
  need(m?.format===format&&m.id===id&&m.registry===registry&&m.commitment===commitment&&m.npcManifest===a.npc_manifest
    &&m.authorityPin===a.manifest_digest&&p.authorityPin===m.authorityPin&&m.frozenWorldMs===p.fence.cutoffWorldMs&&m.snapshotRoot===p.snapshotRoot
    &&m.crosswalkRoot===crosswalkRoot&&m.directoryRoot===directoryRoot&&p.fence.population===a.political_population
    &&JSON.stringify(p.parts.map(({first,count,registered})=>({first,count,registered})))===a.npc_plan_json
    &&Array.isArray(m.rows)&&m.rows.length===p.parts.length&&Array.isArray(m.stationIds)&&m.stationIds.length>=1&&m.stationIds.length<=128
    &&m.stationIds.every((v,i)=>key(v)&&(i===0||m.stationIds[i-1]<v)),'wrong-partitions');
  const seen=new Set(),player=[],total=new Map();
  let players=0,npcs=0;
  for(const s of plan.stations){
   need(key(s?.id)&&!seen.has(s.id)&&hex(s.rollRoot)&&n(s.registered?.player,1000)&&n(s.registered?.politicalNpc,100000000),'invalid-station');
   seen.add(s.id);total.set(s.id,0);
   if(s.registered.player)player.push({id:s.id,registered:s.registered.player});
   players+=s.registered.player;
  }
  need(players===a.player_registered&&m.stationIds.every(k=>seen.has(k)),'wrong-station-set');
  const parts=[{source:'player',part:0,registered:players,rollRoot:a.player_roll_root,stations:player}];
  for(const [part,row] of m.rows.entries()){
   const expected=p.parts[part],stations=[];
   need(Array.isArray(row)&&row.length===2&&hex(row[0])&&Array.isArray(row[1])&&row[1].length===m.stationIds.length,'invalid-row');
   let sum=0;
   for(const [i,count] of row[1].entries()){
    need(n(count,expected.registered),'bad-registration');if(!count)continue;
    const id=m.stationIds[i];total.set(id,total.get(id)+count);sum+=count;
    stations.push({id,registered:count});
   }
   need(sum===expected.registered,'part-mismatch');npcs+=sum;
   parts.push({source:'political-npc',part,registered:sum,rollRoot:expected.rollRoot,memberRoot:row[0],stations});
  }
  need(npcs===a.npc_registered&&plan.stations.every(s=>total.get(s.id)===s.registered.politicalNpc),'station-mismatch');
  return {scope:'official-station-partitions',verified:true,id,registry,commitment,planRoot,partitionRoot,npcManifest:m.npcManifest,crosswalkRoot,directoryRoot,stations:plan.stations,parts};
 };
}

