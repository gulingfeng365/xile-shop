// Source-only migration candidate. No DB connection, no execution.
// Output statement arrays must be used only after exact production metadata,
// backup, release lock and explicit migration authorization are independently verified.
import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const expected={
 'world63-pop-initial-simulation-state-candidate.sql':'fa8f79bea648eee7b224ee636b08ca3c6edf7d483d1f358da14bb0444c7c88cc',
 'world63-pop-initial-simulation-control-candidate.sql':'ae5502dc676582ed60b7f7bdb7b13351ca16ce2da94628838eab6dfffb5d059b',
 'world63-pop-national-daily-activity-candidate.sql':'1c8a3f08c9ab2ee06a1e1a4718895cc64bd5d9eb20675467eae2c80741c55e89'};
const norm=s=>s.trim().replace(/;$/,'');
const split=s=>{const src=s.replace(/^\s*--.*$/gm,''),starts=[...src.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>src.slice(x,starts[i+1]??src.length).trim())};
export function prepareFormalNationalActivityMigration(repoRoot,actualMetadata,{expectedMetadataSHA,actualCanonicalMemberAggregate,expectedCanonicalMemberAggregate}={}){
 if(!Array.isArray(actualMetadata)||sha(JSON.stringify(actualMetadata))!==expectedMetadataSHA||!Number.isSafeInteger(actualCanonicalMemberAggregate)||actualCanonicalMemberAggregate<0||actualCanonicalMemberAggregate!==expectedCanonicalMemberAggregate)throw Error('independently verified exact current schema metadata and canonical aggregate required');
 const map=new Map(actualMetadata.map(x=>[x.name,x]));if(map.size!==actualMetadata.length)throw Error('duplicate metadata name');
 for(const k of ['society_world','society_receipts','society_pop_members','society_pop_generated_policy','world63_pop_compact_identity_review_v1','world63_pop_simulation_admission_v1','world63_pop_compact_review_campaign_v1','world63_pop_simulation_admission_approval_v1','world63_c38_allocation_manifest','society_pop_append_tranche_scope'])if(map.get(k)?.type!=='table')throw Error('required formal schema missing '+k);
 const groups=Object.entries(expected).map(([file,hash])=>{const raw=readFileSync(resolve(repoRoot,'development/society',file));if(sha(raw)!==hash)throw Error('candidate DDL changed '+file);const statements=split(raw.toString('utf8'));return {file,sha256:hash,statements:statements.map(sql=>{const m=sql.match(/^CREATE (TABLE|INDEX|TRIGGER) ([A-Za-z0-9_]+)(?:\s|\()/);if(!m)throw Error('unexpected DDL');return {type:m[1].toLowerCase(),name:m[2],sql}})}});
 const names=groups.flatMap(g=>g.statements.map(x=>x.name));if(new Set(names).size!==33||groups.some((g,i)=>g.statements.length!==[11,11,11][i]))throw Error('candidate schema object count drift');
 let seenAbsent=false;const pending=[],installed=[];
 for(const g of groups){
  const existing=g.statements.map(x=>map.get(x.name)),present=existing.filter(Boolean).length;
  if(present!==0&&present!==g.statements.length)throw Error('some objects present: manual reconciliation required '+g.file);
  if(present){if(seenAbsent||g.statements.some((x,i)=>x.type!==existing[i].type||norm(x.sql)!==norm(existing[i].sql)))throw Error('mismatching or out-of-order existing object '+g.file);installed.push(g.file)}
  else{seenAbsent=true;pending.push(g)}
 }
 return {proposalOnly:true,executed:false,actualWrites:0,currentMetadataSHA:expectedMetadataSHA,actualCanonicalMemberAggregate,preexistingExactGroups:installed,pendingGroups:pending.map(g=>({file:g.file,sha256:g.sha256,objectCount:g.statements.length})),oneAtomicBatch:pending.flatMap(g=>g.statements.map(x=>x.sql)),expectedNewTables:pending.flatMap(g=>g.statements.filter(x=>x.type==='table').map(x=>x.name)),expectedAddedObjects:pending.reduce((n,g)=>n+g.statements.length,0),rollback:'Atomic DB batch on verified backup; any partial or unknown response stops. Re-read exact schema and row counts before next authorized action. Never automatically DROP populated tables.'};
}
