import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {tmpdir} from 'node:os';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
const [metadataPath,repoRoot]=process.argv.slice(2);if(!metadataPath||!repoRoot)throw Error('explicit actual schema metadata JSON and repository root required');
const schema=JSON.parse(readFileSync(metadataPath,'utf8'));
const candidateFiles=['world63-pop-initial-simulation-state-candidate.sql','world63-pop-initial-simulation-control-candidate.sql','world63-pop-national-daily-activity-candidate.sql'];
const split=s=>{const parts=s.replace(/^\s*--.*$/gm,''),starts=[...parts.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>parts.slice(x,starts[i+1]??parts.length).trim())};
const groups=candidateFiles.map(f=>split(readFileSync(resolve(repoRoot,'development/society',f),'utf8'))),ddl=groups.flat(),activityDDL=groups[2];
const names=ddl.map(s=>s.match(/^CREATE (?:TABLE|INDEX|TRIGGER) (\S+)\(?/)[1].split('(')[0]);assert.equal(new Set(names).size,names.length);assert.ok(!schema.some(s=>names.includes(s.name)));
const folder=mkdtempSync(join(tmpdir(),'formal-activity-schema-only-clone-'));const mf=new Miniflare({host:'127.0.0.1',port:0,modules:true,compatibilityDate:'2025-04-01',script:"export default {fetch(){return new Response('schema-only fixture')}}",d1Databases:{DB:'activity-schema-only'},d1Persist:folder,telemetry:{enabled:false}});
try{
 const db=await mf.getD1Database('DB'),run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
 // All 19 exact existing table definitions; seed four entirely synthetic
 // member sentinels before installing exact production triggers. No real
 // identity, member field or production row copied to this clone.
 await db.batch(schema.filter(x=>x.type==='table').map(x=>db.prepare(x.sql)));
 const epoch='fixture-local-schema-only',epochAt=1111111110000;await run('INSERT INTO society_pop_registry_meta VALUES(?,?,?,?,?,?,?)',epoch,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,4,4,0);
 for(let i=1;i<=4;i++)await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epoch,epochAt,i,'fixture-pop-'+i,'generated-npc','fixture-member-'+i,0,'fixture-cid-'+i,1,'fixture-register-'+i,'fixture-admission-'+i,'1'.repeat(64),3,1,JSON.stringify({fixture:i}),'2'.repeat(64),epochAt,null);
 await db.batch(schema.filter(x=>x.type!=='table').map(x=>db.prepare(x.sql)));
 const oldSchema=await all("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type,name"),oldMembers=await all('SELECT * FROM society_pop_members ORDER BY ordinal');
 assert.equal(oldMembers.length,4);const actualNames=new Set(schema.map(x=>x.name)),localInternal=oldSchema.filter(x=>!actualNames.has(x.name)).map(x=>x.name);assert.deepEqual(oldSchema.filter(x=>actualNames.has(x.name)).map(x=>x.name).sort(),schema.map(x=>x.name).sort());
 const bad=db.prepare('CREATE TABLE society_pop_members(duplicate TEXT)');let rolled=false;try{await db.batch([...ddl.map(s=>db.prepare(s)),bad])}catch{rolled=true}
 assert.equal(rolled,true);assert.deepEqual(await all("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type,name"),oldSchema);assert.deepEqual(await all('SELECT * FROM society_pop_members ORDER BY ordinal'),oldMembers);
 const prerequisites=groups.slice(0,2).flat();for(const g of groups.slice(0,2)){const ok=await db.batch(g.map(s=>db.prepare(s)));assert.equal(ok.length,g.length);assert.ok(ok.every(r=>r.success===true))}
 const preActivitySchema=await all("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type,name");
 assert.equal(preActivitySchema.length,oldSchema.length+prerequisites.length);
 let activityRolled=false;try{await db.batch([...activityDDL.map(s=>db.prepare(s)),db.prepare('CREATE TABLE society_pop_members(duplicate TEXT)')])}catch{activityRolled=true}
 assert.equal(activityRolled,true);assert.deepEqual(await all("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type,name"),preActivitySchema);assert.deepEqual(await all('SELECT * FROM society_pop_members ORDER BY ordinal'),oldMembers);
 const ok=await db.batch(activityDDL.map(s=>db.prepare(s)));assert.equal(ok.length,activityDDL.length);assert.ok(ok.every(r=>r.success===true));
 const after=await all("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type,name"),existing=after.filter(x=>oldSchema.some(y=>y.name===x.name));assert.deepEqual(existing,oldSchema);assert.deepEqual(await all('SELECT * FROM society_pop_members ORDER BY ordinal'),oldMembers);assert.equal(after.length,oldSchema.length+ddl.length);
 const checks=await db.batch([db.prepare('SELECT count(*) n FROM world63_pop_initial_simulation_partition_v1'),db.prepare('SELECT count(*) n FROM world63_pop_initial_simulation_job_v1'),db.prepare('SELECT count(*) n FROM world63_pop_initial_simulation_wave_v1'),db.prepare('SELECT count(*) n FROM world63_pop_activity_tick_v1'),db.prepare('SELECT count(*) n FROM world63_pop_activity_approval_v1'),db.prepare('SELECT count(*) n FROM world63_pop_activity_revocation_v1')]);assert.ok(checks.every(x=>x.results[0].n===0));
 console.log(JSON.stringify({nativeWorkerdD1:true,exactActualSchemaMetadataObjects:schema.length,localD1InternalObjects:localInternal,exactCloneTables:schema.filter(x=>x.type==='table').length,additiveObjects:ddl.length,addedNames:names,forcedCombinedRollback:true,forcedActivityRollback:true,prerequisiteObjects:prerequisites.length,activityObjects:activityDDL.length,successfulMigrationOnClone:true,syntheticSentinelMembersBeforeAfter:4,priorDDLUnchanged:true,newDomainRows:0,productionWrites:0,productionRowsCopied:0,metadataSHA256:createHash('sha256').update(JSON.stringify(schema)).digest('hex'),candidateDDLHashes:Object.fromEntries(candidateFiles.map(f=>[f,createHash('sha256').update(readFileSync(resolve(repoRoot,'development/society',f))).digest('hex')]))}));
}finally{await mf.dispose().catch(()=>{});rmSync(folder,{recursive:true,force:true})}
