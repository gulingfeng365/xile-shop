// Source-only isolated extension for the original motion ledger; no
// production DDL, grant, route or second movement table.
export const fixedLegacyFixtureAuthority=Symbol('isolated canonical fixed NPC scene owner');
export const fixedLegacyMark='isolated-fixed-legacy-duty-v1';
const BASE_SQL='cf1ae7faecd391fb1134d52b76967904e44fd5fa',BASE_INTERIOR='a7f810450fd9195e86726f05d6f8a17072e9b88a';
const ascii=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
async function gitBlob(s){
 const body=ascii.encode(s),head=ascii.encode('blob '+body.length+'\0'),bytes=new Uint8Array(head.length+body.length);bytes.set(head);bytes.set(body,head.length);
 return hex(await crypto.subtle.digest('SHA-1',bytes));
}
function replace(s,old,next,expected=1){if(s.split(old).length!==expected+1)throw Error('unrecognized legacy fixture source anchor');return s.split(old).join(next)}
const keySql=a=>`(CAST(CAST(${a}.subject_key AS INTEGER) AS TEXT)=${a}.subject_key AND CAST(${a}.subject_key AS INTEGER)>=0 AND CAST(${a}.subject_key AS INTEGER)<3780 AND CAST(${a}.subject_key AS INTEGER)/5%12=1 AND CAST(${a}.subject_key AS INTEGER)%5 IN (0,2))`;
const legacyRows=a=>`society_pop_legacy_current l JOIN society_pop_members m ON (m.epoch_id,m.epoch_at,m.source_key,m.cid,m.generation)=(l.epoch_id,l.epoch_at,l.source_key,l.cid,l.generation)
 JOIN society_entities n ON n.kind='npcs' AND n.entity_id=l.source_key JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(CAST(l.source_key AS INTEGER)/5 AS TEXT)
 WHERE l.epoch_id=${a}.epoch_id AND l.epoch_at=${a}.epoch_at AND l.source_key=${a}.subject_key AND l.cid=${a}.cid AND l.generation=${a}.generation
 AND m.source_kind='legacy-npc' AND l.current_source_revision=n.revision
 AND json_extract(m.current_json,'$.lifeState')='active'
 AND json_extract(m.current_json,'$.occupation.sector')=1 AND json_extract(m.current_json,'$.occupation.roleKey')='base:'||(CAST(l.source_key AS INTEGER)%5)
 AND json_type(m.current_json,'$.occupation.assignmentId')='text' AND json_type(m.current_json,'$.occupation.employerId')='text'
 AND json_extract(f.body,'$.sector')=1 AND json_extract(f.body,'$.city')=CAST(l.source_key AS INTEGER)/60 AND json_extract(f.body,'$.open')=1
 AND json_extract(f.body,'$.owner') IS NULL AND COALESCE(json_extract(f.body,'$.sealed'),0)=0 AND COALESCE(json_extract(f.body,'$.publicOffice'),0)=0
 AND COALESCE(json_extract(n.body,'$.suspended'),0)=0 AND COALESCE(json_extract(n.body,'$.health'),1)>0
 AND COALESCE(json_extract(n.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept')
 AND COALESCE(json_extract(n.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND COALESCE(json_extract(n.body,'$.knockedOutUntil'),0)<=${a}.world_ms
 AND NOT EXISTS(SELECT 1 FROM json_each(f.body,'$.staff') j LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=j.value
  WHERE j.type<>'text' OR p.entity_id IS NULL OR json_type(p.body,'$.role') IS NOT 'integer' OR json_extract(p.body,'$.role')=CAST(l.source_key AS INTEGER)%5)`;
const legacyGuard=(a,revision=false)=>`(${keySql(a)} AND EXISTS(SELECT 1 FROM ${legacyRows(a)}${revision?' AND m.revision='+a+'.role_revision':''}))`;
const claimTable='isolated_fixed_legacy_patrol_v1';
export const fixedClaimDDL=Object.freeze([
 `CREATE TABLE ${claimTable}(claim_id TEXT PRIMARY KEY,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,source_key TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,assignment_id TEXT NOT NULL,role_key TEXT NOT NULL,city INTEGER NOT NULL,station_id TEXT NOT NULL,shift_start INTEGER NOT NULL,shift_end INTEGER NOT NULL,start_receipt TEXT NOT NULL,start_scene_revision INTEGER NOT NULL,active INTEGER NOT NULL CHECK(active IN (0,1)),end_receipt TEXT,terminal_kind TEXT CHECK(terminal_kind IN ('shift-ended','source-continuity-lost','appointment-revoked','source-unavailable','slot-unavailable')),terminal_world_version INTEGER,terminal_world_ms INTEGER,CHECK((terminal_kind IS NULL AND terminal_world_version IS NULL AND terminal_world_ms IS NULL) OR(active=0 AND end_receipt IS NULL AND terminal_kind IS NOT NULL AND terminal_world_version>0 AND terminal_world_ms>=0)))`,
 `CREATE UNIQUE INDEX isolated_fixed_legacy_patrol_active ON ${claimTable}(epoch_id,epoch_at,source_key) WHERE active=1`
]);
// Existing ledger is modified ONLY as a before-use synthetic schema, never
// on a nonempty or production database; original other kinds unchanged.
export async function buildFixedLegacyFixtureSources({motionSchema,interiorSource}={},authority){
 if(authority!==fixedLegacyFixtureAuthority||await gitBlob(motionSchema)!==BASE_SQL||await gitBlob(interiorSource)!==BASE_INTERIOR)throw Error('exact isolated parent sources required');
 let sql=replace(motionSchema,"subject_kind IN ('player','generated-npc')","subject_kind IN ('player','generated-npc','legacy-npc')",2);
 sql=replace(sql,"'generated-scene-anchor','walk','hold'","'generated-scene-anchor','legacy-duty-scene-anchor','walk','hold'");
 const anchor=" OR (NEW.expected_seq=-1 AND (NEW.kind IN ('walk','hold')";
 sql=replace(sql,anchor,` OR (NEW.kind='legacy-duty-scene-anchor' AND NEW.subject_kind<>'legacy-npc') OR (NEW.subject_kind='legacy-npc' AND (NOT ${legacyGuard('NEW')} OR (NEW.expected_seq=-1 AND (NEW.kind<>'legacy-duty-scene-anchor' OR NOT EXISTS(SELECT 1 FROM ${legacyRows('NEW')} AND NEW.source_receipt='legacy-duty-origin:'||json_extract(m.current_json,'$.occupation.assignmentId')))) OR (NEW.expected_seq>=0 AND NEW.source_receipt<>'interior-v1:'||NEW.request_id)))\n`+anchor);
 // The following current original continuation clause is preserved; the
 // original interior candidate's exact transformation is extended below.
 let source=interiorSource;
 source=replace(source,"const rowRole=(alias)=>","const rowRoleBase=(alias)=>");
 const guardExpression=legacyGuard('ALIAS',true).replaceAll("ALIAS","\${alias}");
 source=replace(source,"const rowWorld=alias=>",`const rowRole=alias=>\`(\${rowRoleBase(alias)} OR (\${alias}.subject_kind='legacy-npc' AND ${guardExpression}))\`;\nconst rowWorld=alias=>`);
 source=replace(source,"subject_kind IN ('player','generated-npc')","subject_kind IN ('player','generated-npc','legacy-npc')");
 source=replace(source,"'street-walk','enter','walk','hold','lease','release','exit'))","'street-walk','patrol-step','enter','walk','hold','lease','release','exit'))");
 source=replace(source,"NEW.operation='street-walk' AND NEW.room_before","NEW.operation IN ('street-walk','patrol-step') AND NEW.room_before");
 source=replace(source,"('street-walk','walk')","('street-walk','patrol-step','walk')");
 source=replace(source,"CASE WHEN f.operation='street-walk' THEN 'walk'","CASE WHEN f.operation IN ('street-walk','patrol-step') THEN 'walk'");
 const oldRouted="(NEW.subject_kind='generated-npc' AND NEW.expected_seq>=0 AND NEW.source_receipt='interior-v1:'||NEW.request_id)";
 source=replace(source,oldRouted,"(NEW.subject_kind IN ('generated-npc','legacy-npc') AND NEW.expected_seq>=0 AND NEW.source_receipt='interior-v1:'||NEW.request_id)");
 // Require actual active same-member duty claim before any patrol movement;
 // only the existing receipt/frame tables carry positions.
 const guardAnchor=" SELECT RAISE(ABORT,'interior held scene lease')";
 source=replace(source,guardAnchor,` SELECT RAISE(ABORT,'fixed patrol claim required') WHERE NEW.operation='patrol-step' AND (NEW.subject_kind<>'legacy-npc' OR NOT EXISTS(SELECT 1 FROM ${claimTable} c JOIN society_pop_members m ON (m.epoch_id,m.epoch_at,m.source_key,m.cid,m.generation)=(c.epoch_id,c.epoch_at,c.source_key,c.cid,c.generation) AND m.source_kind='legacy-npc' WHERE c.epoch_id=NEW.epoch_id AND c.epoch_at=NEW.epoch_at AND c.source_key=NEW.subject_key AND c.cid=NEW.cid AND c.generation=NEW.generation AND c.active=1 AND NEW.world_ms BETWEEN c.shift_start AND c.shift_end AND m.revision=NEW.role_revision AND json_extract(m.current_json,'$.occupation.assignmentId')=c.assignment_id AND json_extract(m.current_json,'$.attendance.duty')='on-duty' AND json_extract(m.current_json,'$.attendance.assignmentId')=c.assignment_id AND json_extract(m.current_json,'$.attendance.siteId')=c.station_id AND json_extract(m.current_json,'$.attendance.worldMs')>=c.shift_start AND json_extract(m.current_json,'$.attendance.worldMs')<=NEW.world_ms));\n`+guardAnchor);
 source=replace(source,"!['player','generated-npc'].includes(p.kind)","!['player','generated-npc','legacy-npc'].includes(p.kind)");
 source=replace(source,"subjects.has(p.kind+':'+p.key)","(p.kind==='legacy-npc'&&(env.WORLD63_FIXED_LEGACY_FIXTURE!=='isolated-fixed-legacy-duty-v1'||!/^([1-9][0-9]*)$/.test(p.key)))||subjects.has(p.kind+':'+p.key)");
 const identityAnchor='  return get(db,"SELECT m.revision,m.current_json body,a.manifest_id';
 const identityQuery=`SELECT m.revision,json_set(n.body,'$.firm',CAST(l.source_key AS INTEGER)/5,'$.role',CAST(l.source_key AS INTEGER)%5,'$.occupation',json_extract(m.current_json,'$.occupation'),'$.lifeState',json_extract(m.current_json,'$.lifeState')) body,NULL manifest_id
 FROM society_pop_legacy_current l JOIN society_pop_members m ON (m.epoch_id,m.epoch_at,m.source_key,m.cid,m.generation)=(l.epoch_id,l.epoch_at,l.source_key,l.cid,l.generation)
 JOIN society_entities n ON n.kind='npcs' AND n.entity_id=l.source_key
 WHERE l.epoch_id=? AND l.epoch_at=? AND l.source_key=? AND l.cid=? AND l.generation=? AND m.source_kind='legacy-npc' AND l.current_source_revision=n.revision`;
 source=replace(source,identityAnchor,'  if(s.kind==="legacy-npc")return get(db,'+JSON.stringify(identityQuery)+',s.epochId,s.epochAt,s.key,s.cid,s.generation);\n'+identityAnchor);
 source=replace(source,"s.kind==='generated-npc'&&p.lifeState!=='active'","['generated-npc','legacy-npc'].includes(s.kind)&&p.lifeState!=='active'");
 source=replace(source,"s.kind==='player'?'verified-arrival-anchor':'generated-scene-anchor'","s.kind==='player'?'verified-arrival-anchor':s.kind==='legacy-npc'?'legacy-duty-scene-anchor':'generated-scene-anchor'");
 source=replace(source,"!['street-walk','enter','walk','hold','lease','release','exit'].includes(input.op)","!['street-walk','patrol-step','enter','walk','hold','lease','release','exit'].includes(input.op)");
 source=replace(source,"input.op==='walk'||input.op==='lease'?","input.op==='walk'||input.op==='lease'||input.op==='patrol-step'?");
 source=replace(source,"['street-walk','walk'].includes(input.op)","['street-walk','patrol-step','walk'].includes(input.op)");
 const spaceAnchor="   if(room!=='street'&&(space.room!==room||current.plot_id!==input.plotId))";
 source=replace(source,spaceAnchor,`   if(s.kind==='legacy-npc'){
    const actual=space.stations.find(t=>t.key==='base-'+c.p.role);
    const departure=room!=='street'&&(['release','hold','exit'].includes(input.op)||input.op==='walk'&&input.target==='exit');
     if(c.p.firm!==space.city*12+space.sector||space.sector!==1||!await permittedStation(s,c,space,actual,departure?'departure':'active'))return fail('fixed-duty-assignment-unverified');
   }\n`+spaceAnchor);
 const patrolAnchor="   }else if(input.op==='enter'){";
 source=replace(source,patrolAnchor,`   }else if(input.op==='patrol-step'){
    const dirs={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]},d=dirs[stationId];
    if(s.kind!=='legacy-npc'||room!=='street'||!d||limit<1)return fail('fixed-patrol-step-invalid');
    const claim=await get(db,"SELECT 1 ok FROM ${claimTable} WHERE epoch_id=? AND epoch_at=? AND source_key=? AND cid=? AND generation=? AND assignment_id=? AND city=? AND active=1 AND ? BETWEEN shift_start AND shift_end",q.epochId,q.epochAt,s.key,s.cid,s.generation,c.p.occupation?.assignmentId,space.city,q.worldMs);
    if(claim?.ok!==1)return fail('fixed-patrol-claim-required');
    to=[position[0]+d[0]*limit,position[1]+d[1]*limit];
    const sameCity=p=>{const t=q.map.at(...p);return (t?.place?.area?.city??t?.place?.city??t?.urbanCity)===space.city};
    if(!intPoint(to)||!Array.from({length:Math.ceil(dist(position,to)/2)+1},(_,i)=>i/Math.ceil(dist(position,to)/2)).every(v=>sameCity([position[0]+(to[0]-position[0])*v,position[1]+(to[1]-position[1])*v]))||!streetSegment(q.map,position,to)||bodies.others.some(o=>o.room==='street'&&dist(o.position,to)<18))return fail('fixed-patrol-route-blocked');
    street=to;\n`+patrolAnchor);
 source=replace(source,"if(input.op==='street-walk'&&fresh.q.nowMs","if(['street-walk','patrol-step'].includes(input.op)&&fresh.q.nowMs");
 source=replace(source,"input.op==='street-walk'?'walk':'hold'","['street-walk','patrol-step'].includes(input.op)?'walk':'hold'");
 source=replace(source,"to=walkAlong(path,limit);","to=walkAlong(path,s.kind==='legacy-npc'&&input.target==='exit'?Math.min(limit,60):limit);");
 source=replace(source,"async function permittedStation(s,c,space,station)","async function permittedStation(s,c,space,station,purpose='active')");
 source=replace(source,"stationId:station.id,roleRevision:c.role.revision}","stationId:station.id,roleRevision:c.role.revision,purpose}");
 const departureAnchor=" // Only an isolated trust domain can use this SQL fence.";
 source=replace(source,departureAnchor,` const departures=new WeakMap();
 async function departureProof(s){
  const c=await context(s),f=c?.current;if(!c||!f||c.room==='street'||f.lease_id||!['walk','hold'].includes(f.operation)||f.request_id!==c.h.last_request||f.expected_seq+1!==c.h.seq||f.world_version!==c.q.worldVersion||f.processed_ms!==c.q.processedMs||f.role_revision!==c.role.revision||f.role_hash!==await rawHash(c.role.body)||c.q.nowMs-f.real_ms>5000)return null;
  const space=publicSpace(c.q,f.plot_id),station=space?.stations.find(v=>v.key==='base-'+c.p.role);
  if(!space||!station||await geoHash(space)!==f.geometry_hash||dist(c.position,station.position)<16||!await permittedStation(s,c,space,station,'departure'))return null;
  const a=await collision(s,c,space);if(!a||a.receipt!==f.source_proof||a.others.some(o=>o.room===space.room&&dist(o.position,c.position)<18))return null;
  const proof=Object.freeze({scope:MARK,kind:'isolated-actual-fixed-departure-v1',subjectKind:s.kind,subjectKey:s.key,cid:s.cid,generation:s.generation,epochId:c.q.epochId,epochAt:c.q.epochAt,worldVersion:c.q.worldVersion,processedMs:c.q.processedMs,worldMs:c.q.worldMs,topologyHash:c.q.topologyHash,staticMapRevision:c.q.staticMapRevision,plotId:space.plotId,room:space.room,stationId:station.id,position:Object.freeze([...c.position]),sceneRevision:c.h.seq,receiptId:f.request_id,formalMutationEligible:false,ownerLeaseHeld:false});
  departures.set(proof,s);return proof;
 }
 async function verifyDeparture(proof,next){
  const s=departures.get(proof);if(!scopeOpen(next)||!s)return false;
  const now=await departureProof(s);return !!now&&now.receiptId===proof.receiptId&&now.sceneRevision===proof.sceneRevision&&now.worldVersion===proof.worldVersion&&now.worldMs===proof.worldMs&&now.topologyHash===proof.topologyHash&&now.staticMapRevision===proof.staticMapRevision;
 }
`+departureAnchor);
 const method="  async readNpcEvidence(cap,next,ordinal)";
 source=replace(source,method,`  async actLegacyNpc(cap,next,index,input){return cap===schedulerCapability&&scopeOpen(next)&&env.WORLD63_FIXED_LEGACY_FIXTURE==='isolated-fixed-legacy-duty-v1'?execute(subjects.get('legacy-npc:'+index),input,null):fail('fixed-scheduler-closed')},
  async readLegacyDepartureEvidence(cap,next,index){const s=cap===schedulerCapability&&scopeOpen(next)&&env.WORLD63_FIXED_LEGACY_FIXTURE==='isolated-fixed-legacy-duty-v1'&&subjects.get('legacy-npc:'+index);return s?departureProof(s):null},
  verifyLegacyDeparture:verifyDeparture,
  async readLegacyNpcEvidence(cap,next,index){const s=cap===schedulerCapability&&scopeOpen(next)&&env.WORLD63_FIXED_LEGACY_FIXTURE==='isolated-fixed-legacy-duty-v1'&&subjects.get('legacy-npc:'+index);return s?sceneProof(s,null):null},\n`+method);
 return {scope:fixedLegacyMark,motionSchema:sql,interiorSource:source,claimDDL:fixedClaimDDL,isolatedOnly:true,formalMutationEligible:false};
}
