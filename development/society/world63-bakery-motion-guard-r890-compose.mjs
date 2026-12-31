// Exact candidate-only composition for the installed R890 guard.
// Scope and all original bakery proof predicates are unchanged; no DDL runs here.
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
export const currentBakeryMotionGuardR890SHA='0cf29462c855a29ec5d59a8ff143a879490d2d3187810272e148b3981c925b1b';
const motionPermit="EXISTS(SELECT 1 FROM world63_npc_bakery_commute_intents i JOIN world63_npc_bakery_commute_trips t USING(trip_id) WHERE i.request_id=NEW.request_id AND t.epoch_id=NEW.epoch_id AND t.epoch_at=NEW.epoch_at AND CAST(t.ordinal AS TEXT)=NEW.subject_key AND NEW.subject_kind='generated-npc' AND t.cid=NEW.cid AND t.generation=NEW.generation AND i.expected_seq=NEW.expected_seq AND i.kind=NEW.kind AND i.world_version=NEW.world_version AND i.world_ms=NEW.world_ms AND i.real_ms=NEW.real_ms AND t.topology_hash=NEW.topology_hash AND i.x0=NEW.x0 AND i.y0=NEW.y0 AND i.x=NEW.x AND i.y=NEW.y AND i.source_receipt=NEW.source_receipt)";
const entry="OR (NEW.expected_seq=-1 AND EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=NEW.epoch_id AND p.epoch_at=NEW.epoch_at AND p.ordinal=CAST(NEW.subject_key AS INTEGER)))";
const continuation="(NEW.subject_kind<>'player' AND NOT (NEW.subject_kind='generated-npc' AND NEW.kind='hold' AND NEW.expected_seq=0 AND NEW.source_receipt='static-npc-reverify-v1:'||NEW.request_id) AND NOT EXISTS(SELECT 1 FROM world63_family_npc_steps_v1";
const nextEntry=entry.slice(0,-1)+" AND NOT "+motionPermit+")";
const nextContinuation=continuation.replace("AND NOT (NEW.subject_kind","AND NOT "+motionPermit+" AND NOT (NEW.subject_kind");
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('unique exact guard anchor required');return s.replace(a,b)};
export async function composeBakeryMotionGuardR890(before){
 if(typeof before!=='string'||await sha(before)!==currentBakeryMotionGuardR890SHA)throw Error('exact installed R890 motion guard required');
 const after=once(once(before,entry,nextEntry),continuation,nextContinuation);
 if(once(once(after,nextContinuation,continuation),nextEntry,entry)!==before)throw Error('inverse guard mismatch');
 return {candidateOnly:true,requiresSeparateSchemaApproval:true,guard:after,oldSha:await sha(before),newSha:await sha(after)};
}
