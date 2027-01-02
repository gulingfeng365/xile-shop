import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const originalR1260RuralRightsSHA='b6088703e897500a8cfb9b1ec36b56a2e21da5e63b40fd161eeb8038ed57fd9a';
export const typedTenureRawPairs=Object.freeze([
  [
    "\n pop_hits AS MATERIALIZED",
    "\n typed_rights AS MATERIALIZED(SELECT t.principal_key,t.epoch_id,t.epoch_at,t.ordinal,t.cid,t.generation,t.actor_revision,j.key kind,j.value v,j.type\n FROM society_npc_economic_principals t CROSS JOIN head CROSS JOIN json_each(json_object('birth',json_extract(t.actor_json,'$.birthHome'),'lease',json_extract(t.actor_json,'$.lease'),'title',json_extract(t.actor_json,'$.homeTitle'))) j WHERE json_valid(t.actor_json) AND j.type<>'null'),\n typed_safe_objects AS MATERIALIZED(SELECT * FROM typed_rights WHERE type='object'),\n typed_objects AS MATERIALIZED(SELECT t.*,EXISTS(SELECT 1 FROM h WHERE h.marketExact=1 AND json_type(t.v,'$.door')='text' AND json_extract(t.v,'$.door')=h.door AND json_type(t.v,'$.floor')='integer' AND json_extract(t.v,'$.floor') BETWEEN 1 AND 999 AND json_extract(t.v,'$.floor')=h.floor AND json_type(t.v,'$.unit')='integer' AND json_extract(t.v,'$.unit')=h.unit AND json_type(t.v,'$.home')='text' AND json_extract(t.v,'$.home')=h.home AND json_type(t.v,'$.room')='text' AND json_extract(t.v,'$.room')=CAST(h.floor AS TEXT)||'01' AND json_type(t.v,'$.city')='integer' AND json_extract(t.v,'$.city')=CAST(h.unit/30 AS INTEGER)) exactAddress FROM typed_safe_objects t),\n typed_unknown AS(SELECT count(*) unknownAddressRights FROM typed_rights t WHERE NOT EXISTS(SELECT 1 FROM typed_objects o WHERE o.principal_key=t.principal_key AND o.kind=t.kind AND o.exactAddress=1)),\n typed_hits AS MATERIALIZED(SELECT h.*,t.principal_key,t.epoch_id,t.epoch_at,t.ordinal,t.cid,t.generation,t.actor_revision,t.kind,t.v FROM h JOIN typed_objects t ON ((t.exactAddress=1 AND (json_extract(t.v,'$.home')=h.home OR h.whole=1 AND json_extract(t.v,'$.door')=h.door)) OR ((t.exactAddress=0 OR json_extract(t.v,'$.door')<>h.door) AND (json_extract(t.v,'$.door')=h.door OR json_extract(t.v,'$.unit')=h.unit OR json_extract(t.v,'$.home')=h.door OR substr(json_extract(t.v,'$.home'),1,length(h.door)+1) IN (h.door||'#',h.door||':'))))),\n typed AS(SELECT t.home,count(*) typedRights,\n sum(t.kind='lease' AND json_type(t.v,'$.until')='integer' AND json_extract(t.v,'$.until')>head.tick) typedActiveLeases,\n sum(t.kind='lease' AND NOT COALESCE(json_type(t.v,'$.until')='integer' AND json_extract(t.v,'$.until')>head.tick,0)) typedOtherLeases,\n sum(t.kind<>'lease') typedOtherRights,\n sum(t.kind='lease' AND json_type(t.v,'$.until')='integer' AND json_extract(t.v,'$.until')>head.tick AND t.marketExact=1 AND json_extract(t.v,'$.home')=t.home AND json_extract(t.v,'$.door')=t.door AND json_extract(t.v,'$.floor')=t.floor AND json_extract(t.v,'$.room')=CAST(t.floor AS TEXT)||'01' AND json_extract(t.v,'$.unit')=t.unit AND json_extract(t.v,'$.city')=CAST(t.unit/30 AS INTEGER) AND (t.epoch_id,t.epoch_at)=(head.epoch_id,head.epoch_at)\n AND EXISTS(SELECT 1 FROM society_pop_members m JOIN world63_c38_allocation_manifest c ON (c.epoch_id,c.epoch_at)=(m.epoch_id,m.epoch_at) JOIN world63_c38_alias_index alias ON alias.manifest_id=c.manifest_id AND (alias.formal_ordinal,alias.formal_cid,alias.generation)=(m.ordinal,m.cid,m.generation) JOIN society_npc_economic_authorizations a ON a.principal_key=t.principal_key AND a.kind='npc-rent' AND a.delta<0\n JOIN society_receipts r ON r.actor=a.principal_key AND r.request_id=a.request_id AND r.command='npc-rent' AND r.delta=a.delta AND r.version=a.world_version+1 AND r.world_ms=a.world_ms\n WHERE (m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation)=(t.epoch_id,t.epoch_at,t.ordinal,t.cid,t.generation) AND m.source_kind='generated-npc' AND m.generation=1 AND m.world_version<=head.version AND a.world_version+1<=head.version AND a.actor_revision<t.actor_revision AND a.firm_key=CAST(CAST(t.unit/30 AS INTEGER)*12+9 AS TEXT) AND json_type(a.firm_old,'$.cash')='integer' AND json_type(a.firm_next,'$.cash')='integer' AND json_extract(a.firm_next,'$.cash')-json_extract(a.firm_old,'$.cash')=-a.delta\n AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=c.manifest_id)\n AND (a.member_revision=m.revision AND a.member_hash=m.state_hash OR a.member_revision<m.revision AND EXISTS(SELECT 1 FROM society_pop_events e WHERE (e.epoch_id,e.epoch_at,e.ordinal,e.cid,e.generation,e.revision,e.next_state_hash)=(m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation,a.member_revision,a.member_hash)))\n AND (json_extract(a.actor_next,'$.lease.home'),json_extract(a.actor_next,'$.lease.door'),json_extract(a.actor_next,'$.lease.floor'),json_extract(a.actor_next,'$.lease.room'),json_extract(a.actor_next,'$.lease.unit'),json_extract(a.actor_next,'$.lease.city'),json_extract(a.actor_next,'$.lease.until'))=(json_extract(t.v,'$.home'),json_extract(t.v,'$.door'),json_extract(t.v,'$.floor'),json_extract(t.v,'$.room'),json_extract(t.v,'$.unit'),json_extract(t.v,'$.city'),json_extract(t.v,'$.until')))) typedVerifiedActiveLeases FROM typed_hits t CROSS JOIN head GROUP BY t.home),\n pop_hits AS MATERIALIZED"
  ],
  [
    "\n COALESCE(p.popResidents,0) popResidents,",
    "\n COALESCE(t.typedRights,0) typedRights,COALESCE(t.typedActiveLeases,0) typedActiveLeases,COALESCE(t.typedOtherLeases,0) typedOtherLeases,COALESCE(t.typedOtherRights,0) typedOtherRights,COALESCE(t.typedVerifiedActiveLeases,0) typedVerifiedActiveLeases,u.unknownAddressRights typedUnknownAddressRights,\n COALESCE(p.popResidents,0) popResidents,"
  ],
  [
    "FROM h CROSS JOIN head LEFT JOIN native n USING(home) LEFT JOIN pop p USING(home)",
    "FROM h CROSS JOIN head CROSS JOIN typed_unknown u LEFT JOIN native n USING(home) LEFT JOIN typed t USING(home) LEFT JOIN pop p USING(home)"
  ],
  [
    "\"births\", \"popResidents\"",
    "\"births\", \"typedRights\", \"typedActiveLeases\", \"typedOtherLeases\", \"typedOtherRights\", \"typedVerifiedActiveLeases\", \"typedUnknownAddressRights\", \"popResidents\""
  ],
  [
    "row3.nativeRights !== row3.titles + row3.activeLeases + row3.otherLeases + row3.births || row3.marketProviderOpen",
    "row3.nativeRights !== row3.titles + row3.activeLeases + row3.otherLeases + row3.births || row3.typedRights !== row3.typedActiveLeases + row3.typedOtherLeases + row3.typedOtherRights || row3.typedVerifiedActiveLeases > row3.typedActiveLeases || row3.marketProviderOpen"
  ],
  [
    "const protectedNative = row3.nativeRights > 0;",
    "const protectedNative = row3.nativeRights > 0, protectedTyped = row3.typedRights > 0 || row3.typedUnknownAddressRights > 0;"
  ],
  [
    "if (row3.titles > 1 || row3.activeLeases > 1",
    "if (row3.typedRights > 1 || row3.typedRights > 0 && (protectedNative || row3.publicAssignments || row3.popResidents) || row3.titles > 1 || row3.activeLeases > 1"
  ],
  [
    "else if (row3.publicAssignments) tenure =",
    "else if (row3.typedVerifiedActiveLeases) tenure = \"preserve-existing-typed-npc-receipt-backed-lease-reference\";\n  else if (row3.typedActiveLeases) tenure = \"preserve-existing-typed-npc-active-lease-unverified\";\n  else if (row3.typedRights) tenure = \"preserve-unresolved-typed-npc-right-reference\";\n  else if (row3.publicAssignments) tenure ="
  ],
  [
    "else if (home.nativeMarketListingExact) tenure =",
    "else if (row3.typedUnknownAddressRights) tenure = \"typed-npc-address-unresolved\";\n  else if (home.nativeMarketListingExact) tenure ="
  ],
  [
    "const vacantRights = !protectedNative && !row3.popResidents",
    "const vacantRights = !protectedNative && !protectedTyped && !row3.popResidents"
  ],
  [
    "existingNativeRights: row3.nativeRights, existingPopResidents:",
    "existingNativeRights: row3.nativeRights, existingTypedRights: row3.typedRights, existingTypedActiveLeaseReferences: row3.typedActiveLeases, existingTypedReceiptBackedLeaseReferences: row3.typedVerifiedActiveLeases, unresolvedTypedAddressReferences: row3.typedUnknownAddressRights, existingPopResidents:"
  ]
].map(Object.freeze));
export function stageR1260TypedNpcTenure(raw){
 if(typeof raw!=='string'||hash(raw)!==originalR1260RuralRightsSHA)throw Error('wrong current original owner');
 const edits=typedTenureRawPairs.map(([old,replacement])=>{let start=raw.indexOf(old);if(start<0||raw.lastIndexOf(old)!==start)throw Error('nonunique original span '+old);return {start,end:start+old.length,old,replacement,originalSHA256:hash(old),replacementSHA256:hash(replacement)}}).sort((a,b)=>a.start-b.start);
 if(edits.some((e,i)=>i&&edits[i-1].end>e.start))throw Error('overlap');
 let candidate=raw;for(const e of [...edits].reverse())candidate=candidate.slice(0,e.start)+e.replacement+candidate.slice(e.end);
 let inverse=candidate;for(const e of edits){if(inverse.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse span');inverse=inverse.slice(0,e.start)+e.old+inverse.slice(e.start+e.replacement.length)}
 if(inverse!==raw)throw Error('inverse mismatch');
 return {candidate,originalSHA256:hash(raw),candidateSHA256:hash(candidate),inverseSHA256:hash(inverse),edits};
}
