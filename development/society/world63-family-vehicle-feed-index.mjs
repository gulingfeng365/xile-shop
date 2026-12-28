// Explicit server opt-in. No DDL is executed here. The two player indexes
// are the original #997 definitions and must not be created a second time.
export const indexedFamilyVehicleRead=Symbol('indexed national family vehicle owner');
const memberIndex='world63_family_vehicle_household_v1';
export const indexedMembers='CROSS JOIN society_pop_members p INDEXED BY '+memberIndex;
const expressions=['vehicleInstanceId','plate'];
const indexName=(npc,i)=>'world63_family_vehicle_'+(npc?'npc_':'')+(i?'plate':'instance')+'_v1';
const source=npc=>npc?'society_npc_economic_principals':'society_entities';
const column=(npc,i)=>"json_extract("+(npc?'actor_json':'body')+",'$.caravan."+expressions[i]+"')";
const where=(npc,i)=>(npc?'':"kind='people' AND ")+column(npc,i)+' IS NOT NULL';
const indexes=npc=>expressions.map((_,i)=>
 'CREATE INDEX '+indexName(npc,i)+' ON '+source(npc)+'('+column(npc,i)+') WHERE '+where(npc,i));
export const playerTitlePrerequisites=Object.freeze(indexes(false));
export const familyFeedIndexCandidates=Object.freeze([
 "CREATE INDEX "+memberIndex+" ON society_pop_members(epoch_id,epoch_at,json_extract(current_json,'$.household'),ordinal)",
 ...indexes(true)
]);

// A single record matches both keys. Deduplicate within each source, never
// across the player and NPC namespaces. Two conflicting holders suffice.
function holders(npc){
 const key=npc?'principal_key':'entity_id';
 const terms=expressions.map((_,i)=>'SELECT actor FROM (SELECT '+key+' actor FROM '+source(npc)+
  ' INDEXED BY '+indexName(npc,i)+' WHERE '+where(npc,i)+' AND '+column(npc,i)+'=?'+(i+1)+' LIMIT 2)');
 return '(SELECT count(*) FROM ('+terms.join(' UNION ')+'))';
}
export const indexedTitleCount='SELECT '+holders(false)+' + '+holders(true)+' AS n';
