// Exact R862 guard composition for one stationary historical generated target.
// Existing player/static/region/family fences remain untouched.
const marker='static-npc-reverify-v1:',table='world63_formal_motion_npc_static_intent_v1';
const H=x=>/^[a-f0-9]{64}$/.test(x);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
const route=`(NEW.subject_kind='generated-npc' AND NEW.kind='hold' AND NEW.expected_seq=0 AND NEW.source_receipt='${marker}'||NEW.request_id)`;
const once=(s,a,b)=>{if(typeof s!=='string'||s.split(a).length!==2)throw Error('unique exact guard anchor absent');return s.replace(a,()=>b)};
export async function composeNpcStaticReverifyMigration(guard,{verifiedGuardSHA256}={}){
 if(!H(verifiedGuardSHA256)||await sha(guard)!==verifiedGuardSHA256)throw Error('exact verified currently installed guard required');
 if(guard.includes(marker))throw Error('already modified');
 // Can compose after independently verified #1505: insert new exception next
 // to the sole NPC-only family/routine branch, not replace its routing.
 const familyAnchor="NEW.subject_kind<>'player' AND ";
 let next=once(guard,familyAnchor,familyAnchor+'NOT '+route+' AND ');
 const topologyAnchor="(h.topology_hash=NEW.topology_hash OR (NEW.kind='hold' AND NEW.source_receipt='static-reanchor-v2:'||NEW.request_id))";
 next=once(next,topologyAnchor,topologyAnchor.slice(0,-1)+' OR '+route+')');
 const ddl=`CREATE TABLE ${table}(
 request_id TEXT PRIMARY KEY,epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,revision INTEGER NOT NULL CHECK(revision>0),approval_id TEXT NOT NULL,
 actor_uid TEXT NOT NULL,actor_cid TEXT NOT NULL,actor_generation INTEGER NOT NULL CHECK(actor_generation>0),actor_seq INTEGER NOT NULL CHECK(actor_seq>0),
 actor_request TEXT NOT NULL,actor_payload TEXT NOT NULL CHECK(length(actor_payload)=64),ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 25000000),
 cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation=1),old_seq INTEGER NOT NULL CHECK(old_seq=0),old_request TEXT NOT NULL,old_payload TEXT NOT NULL CHECK(length(old_payload)=64),
 old_topology TEXT NOT NULL CHECK(length(old_topology)=64),new_topology TEXT NOT NULL CHECK(length(new_topology)=64 AND new_topology<>old_topology),
 member_revision INTEGER NOT NULL CHECK(member_revision>0),member_state_hash TEXT NOT NULL CHECK(length(member_state_hash)=64),
 manifest_id TEXT NOT NULL CHECK(length(manifest_id)=64),x INTEGER NOT NULL,y INTEGER NOT NULL,world_version INTEGER NOT NULL CHECK(world_version>0),
 world_ms INTEGER NOT NULL,real_ms INTEGER NOT NULL,payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64))`;
 const guardV=`CREATE TRIGGER world63_npc_static_reverify_guard_v1 BEFORE INSERT ON world63_formal_motion_receipts
 WHEN instr(NEW.source_receipt,'${marker}')=1 BEGIN
 SELECT RAISE(ABORT,'unverified historical NPC reverify') WHERE NOT (${route}) OR NEW.x0<>NEW.x OR NEW.y0<>NEW.y
 OR NEW.real_ms NOT BETWEEN CAST(unixepoch('subsec')*1000 AS INTEGER)-2000 AND CAST(unixepoch('subsec')*1000 AS INTEGER)+1000
 OR NOT EXISTS(SELECT 1 FROM ${table} i
 JOIN world63_formal_motion_static_revision_v1 a ON a.epoch_id=i.epoch_id AND a.epoch_at=i.epoch_at AND a.revision=i.revision AND a.topology_hash=i.new_topology
 JOIN world63_formal_motion_heads h ON h.epoch_id=i.epoch_id AND h.epoch_at=i.epoch_at AND h.subject_kind='generated-npc' AND h.subject_key=CAST(i.ordinal AS TEXT)
 JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request
 JOIN world63_formal_motion_heads p ON p.epoch_id=i.epoch_id AND p.epoch_at=i.epoch_at AND p.subject_kind='player' AND p.subject_key=i.actor_uid
 JOIN world63_formal_motion_receipts pr ON pr.epoch_id=p.epoch_id AND pr.epoch_at=p.epoch_at AND pr.subject_kind=p.subject_kind AND pr.subject_key=p.subject_key AND pr.request_id=p.last_request
 JOIN users u ON u.id=i.actor_uid JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 JOIN society_pop_members m ON m.epoch_id=i.epoch_id AND m.epoch_at=i.epoch_at AND m.ordinal=i.ordinal
 JOIN world63_c38_allocation_manifest f ON f.manifest_id=i.manifest_id AND f.epoch_id=i.epoch_id AND f.epoch_at=i.epoch_at
 WHERE (i.request_id,i.epoch_id,i.epoch_at,CAST(i.ordinal AS TEXT),i.cid,i.generation,i.old_seq,i.new_topology,i.x,i.y,i.world_version,i.world_ms,i.real_ms,i.payload_hash)=(NEW.request_id,NEW.epoch_id,NEW.epoch_at,NEW.subject_key,NEW.cid,NEW.generation,NEW.expected_seq,NEW.topology_hash,NEW.x,NEW.y,NEW.world_version,NEW.world_ms,NEW.real_ms,NEW.payload_hash)
 AND a.revision=(SELECT MAX(z.revision) FROM world63_formal_motion_static_revision_v1 z WHERE z.epoch_id=a.epoch_id AND z.epoch_at=a.epoch_at)
 AND EXISTS(SELECT 1 FROM world63_formal_motion_static_revision_v1 z WHERE z.epoch_id=a.epoch_id AND z.epoch_at=a.epoch_at AND z.revision<=a.revision AND (z.prior_topology_hash=i.old_topology OR z.topology_hash=i.old_topology))
 AND (h.cid,h.generation,h.seq,h.last_request,h.topology_hash,h.x,h.y)=(i.cid,i.generation,i.old_seq,i.old_request,i.old_topology,i.x,i.y)
 AND (r.cid,r.generation,r.expected_seq+1,r.request_id,r.topology_hash,r.x,r.y,r.real_ms,r.world_ms,r.world_version,r.payload_hash)=(h.cid,h.generation,h.seq,h.last_request,h.topology_hash,h.x,h.y,h.real_ms,h.world_ms,h.world_version,i.old_payload)
 AND r.kind='generated-scene-anchor' AND r.expected_seq=-1 AND r.x0=r.x AND r.y0=r.y AND NEW.real_ms>h.real_ms
 AND (p.cid,p.generation,p.seq,p.last_request,p.topology_hash)=(i.actor_cid,i.actor_generation,i.actor_seq,i.actor_request,i.new_topology)
 AND (pr.cid,pr.generation,pr.expected_seq+1,pr.request_id,pr.topology_hash,pr.x,pr.y,pr.real_ms,pr.world_ms,pr.world_version,pr.payload_hash)=(p.cid,p.generation,p.seq,p.last_request,p.topology_hash,p.x,p.y,p.real_ms,p.world_ms,p.world_version,i.actor_payload)
 AND pr.kind='hold' AND pr.x0=pr.x AND pr.y0=pr.y AND NEW.real_ms-p.real_ms BETWEEN 0 AND 2000
 AND (p.x-h.x)*(p.x-h.x)+(p.y-h.y)*(p.y-h.y)<=176400
 AND json_extract(e.body,'$.cid')=i.actor_cid AND json_extract(e.body,'$.generation')=i.actor_generation
 AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(e.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept') AND COALESCE(json_extract(e.body,'$.tram'),0)=0 AND COALESCE(json_extract(e.body,'$.railJourney'),0)=0 AND COALESCE(json_extract(e.body,'$.suspended'),0)=0
 AND COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND m.source_kind='generated-npc' AND (m.cid,m.generation,m.revision,m.state_hash)=(i.cid,i.generation,i.member_revision,i.member_state_hash)
 AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.attendance.duty') IS NOT 'on-duty'
 AND NOT EXISTS(SELECT 1 FROM society_npc_economic_principals ep WHERE ep.epoch_id=i.epoch_id AND ep.epoch_at=i.epoch_at AND ep.ordinal=i.ordinal)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=i.manifest_id));
 END`;
 const stops=['UPDATE','DELETE'].map(op=>`CREATE TRIGGER ${table}_no_${op.toLowerCase()} BEFORE ${op} ON ${table} BEGIN SELECT RAISE(ABORT,'immutable NPC static intent'); END`);
 stops.push(`CREATE TRIGGER ${table}_no_replace BEFORE INSERT ON ${table} WHEN EXISTS(SELECT 1 FROM ${table} WHERE request_id=NEW.request_id) BEGIN SELECT RAISE(ABORT,'immutable NPC static intent'); END`);
 return Object.freeze({candidateOnly:true,requiresSchemaApproval:true,requiresExactScopeActivation:true,oldGuardSHA256:verifiedGuardSHA256,newGuardSHA256:await sha(next),statements:[ddl,...stops,guardV,'DROP TRIGGER world63_formal_motion_guard',next],newGuard:next})
}
