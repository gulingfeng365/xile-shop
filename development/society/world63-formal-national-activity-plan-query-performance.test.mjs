import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {formalActivityOwnerPlan} from './world63-pop-national-activity-owner-control.mjs';
const baselineCTE=`WITH plan AS (SELECT json_extract(value,'$[0]') wi,json_extract(value,'$[1]') district,json_extract(value,'$[2]') first,json_extract(value,'$[3]') last,json_extract(value,'$[4]') pinned_receipt,json_extract(value,'$[5]') pinned_init_hash FROM json_each(?)),
 qualified AS (
 SELECT r.*,ad.approval_id eligibility_approval_id FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=r.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 aa ON aa.approval_id=ad.approval_id AND aa.approval_hash=ad.approval_hash AND aa.origin_district=r.origin_district AND aa.campaign_id=r.campaign_id AND aa.campaign_hash=r.campaign_hash
 WHERE r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.source_identity_root=? AND r.allocation_hash=? AND r.base_range_plan_hash=? AND r.append_tranche_id=?
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)
 ), matches AS (
 SELECT p.*,r.receipt_id,r.reviewed_count,r.observed_world_ms,i.state_id,i.initialization_world_ms,i.initialized_count,i.reserved_count,
 t.sequence,t.through_world_ms,t.active_count,t.tick_hash,t.world_version activity_world_version,
 (p.last-p.first+1) expected_count
 FROM plan p LEFT JOIN qualified r ON r.receipt_id=p.pinned_receipt AND r.origin_district=p.district AND r.first_ordinal=p.first AND r.last_ordinal=p.last
 LEFT JOIN world63_pop_initial_simulation_partition_v1 i ON i.receipt_id=r.receipt_id AND i.initialization_approval_id=? AND i.initialization_approval_hash=p.pinned_init_hash
 LEFT JOIN world63_pop_initial_simulation_approval_v1 ia ON ia.receipt_id=i.receipt_id AND ia.initialization_approval_id=i.initialization_approval_id AND ia.approval_hash=i.initialization_approval_hash
 LEFT JOIN world63_pop_activity_tick_v1 t ON t.state_id=i.state_id AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 z WHERE z.state_id=i.state_id)
 WHERE (i.state_id IS NULL OR ia.approval_hash IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=?)
 )`;

const src=readFileSync(new URL('./world63-pop-national-activity-owner-control.mjs',import.meta.url),'utf8');
const extract=(name,expr='')=>{const start=src.indexOf('const '+name+'='+expr+'`')+('const '+name+'='+expr+'`').length,end=src.indexOf('`;',start);assert.ok(start>0&&end>start);return src.slice(start,end)};
const candidateCTE=extract('manifestCTE'),totalsSuffix=extract('totalsSQL','manifestCTE+'),readySuffix=extract('readySQL','manifestCTE+');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const ddl=filename=>{const sql=readFileSync(new URL(filename,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...sql.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>sql.slice(x,starts[i+1]??sql.length).trim()).filter(s=>/^CREATE (?:TABLE|INDEX) /.test(s))};
test('native D1 national immutable 1322-partition plan exact totals/readiness and query-plan comparison',{timeout:360000},async()=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'fixture'}});try{
 const db=await mf.getD1Database('DB'),schema=['world63-pop-compact-identity-review-candidate.sql','world63-pop-compact-simulation-admission-candidate.sql','world63-pop-initial-simulation-state-candidate.sql','world63-pop-national-daily-activity-candidate.sql'].flatMap(ddl);await db.batch(schema.map(s=>db.prepare(s)));
 // Query-only fixture uses actual table/index shape (no write triggers): all
 // synthetic rows, not a production proof. Native full-proof owner wave test
 // separately exercises every actual trigger and receipt hash.
 const H=x=>x.repeat(64),pins=['national-initial-world.formal.v2',1111111110000,H('a'),H('b'),H('c'),H('d'),H('e')],init=pins[1]+100000,duration=7200000,through=init+duration,initJob='fixture-init',actJob='fixture-activity',plan=formalActivityOwnerPlan().plan;assert.equal(plan.length,1322);
 const tablePlan=[],stmts=[],ins=(table,...values)=>({table,values});
 for(let k=0;k<plan.length;k++){const [wi,district,first,last]=plan[k],count=last-first+1,c='campaign-'+k,elig='elig-'+k,ch=hash(['campaign',k]),ah=hash(['elig',k]),r=hash(['fixture-r',k]),ia=hash(['initial',k]),state=hash(['state',k]),sh=hash(['state-hash',k]),ap=hash(['activity',k]),bitmap=new Uint8Array(Math.ceil(count/8)).fill(255),zero=new Uint8Array(bitmap.length);if(count%8)bitmap[bitmap.length-1]=(1<<(count%8))-1;tablePlan.push([wi,district,first,last,r,ia]);
 stmts.push(ins('world63_pop_compact_review_campaign_v1',c,...pins,district,first,last,'fixture',ch),
 ins('world63_pop_compact_identity_review_v1',r,c,ch,H('1'),...pins,district,first,last,count,bitmap,3,init,H('2'),H('3')),
 ins('world63_pop_simulation_admission_approval_v1',elig,c,ch,district,first,last,'fixture',...pins,ah),
 ins('world63_pop_simulation_admission_v1',r,elig,ah,3,init),
 ins('world63_pop_initial_simulation_approval_v1',initJob,r,'fixture','formal-initial-synthetic-activity-baseline-v1','explicit-approved-national-range',bitmap,count,ia),
 ins('world63_pop_initial_simulation_partition_v1',state,r,initJob,ia,'formal-initial-synthetic-activity-baseline-v1',H('4'),sh,3,init,3,init,bitmap,bitmap,zero,count,count,0));
 if(k<Math.floor(plan.length/2)){stmts.push(ins('world63_pop_activity_approval_v1',actJob,initJob,'fixture','formal-population-daily-activity-v1',...pins,district,first,last,init,through,1,1000000,ap),
 ins('world63_pop_activity_tick_v1',state,r,sh,actJob,ap,1,sh,hash(['tick',k]),init,through,4,through,through,1,10,count,0,'[]',H('5'),JSON.stringify([count*duration,0,0,0,0,0,0]),JSON.stringify([count,0,0,0,0,0,0])))}
 }
 const byTable=new Map();for(const {table,values} of stmts){const rows=byTable.get(table)??[];rows.push(values);byTable.set(table,rows)}
 for(const [table,rows] of byTable){for(let i=0;i<rows.length;i+=64){const chunk=rows.slice(i,i+64),n=chunk[0].length,cols=chunk[0].map((v,j)=>v instanceof Uint8Array?"unhex(json_extract(value,'$["+j+"]'))":"json_extract(value,'$["+j+"]')"),payload=JSON.stringify(chunk.map(row=>row.map(v=>v instanceof Uint8Array?Buffer.from(v).toString('hex'):v)));await db.prepare('INSERT INTO '+table+' SELECT '+cols.join(',')+' FROM json_each(?)').bind(payload).run()}}
 
 const args=[JSON.stringify(tablePlan),...pins,initJob,initJob],ta=[...args,duration,duration,duration,duration,through,duration,through,init,duration,duration,through,init],ra=[...args,duration,duration,through,duration,through,init,12];
 async function compare(suffix,values){const b=await db.prepare(baselineCTE+suffix).bind(...values).all(),c=await db.prepare(candidateCTE+suffix).bind(...values).all();assert.deepEqual(c.results,b.results);const plans={baseline:(await db.prepare('EXPLAIN QUERY PLAN '+baselineCTE+suffix).bind(...values).all()).results.map(x=>x.detail),candidate:(await db.prepare('EXPLAIN QUERY PLAN '+candidateCTE+suffix).bind(...values).all()).results.map(x=>x.detail)};return {rows:b.results,baselineRowsRead:b.meta.rows_read,optimizedRowsRead:c.meta.rows_read,plans}}
 const totals=await compare(totalsSuffix,ta),ready=await compare(readySuffix,ra);assert.equal(totals.rows[0].plan_count,600000);assert.equal(totals.rows[0].eligible,600000);assert.equal(totals.rows[0].initialized,600000);assert.equal(ready.rows.length,12);
 await db.prepare('INSERT INTO world63_pop_compact_review_revocation_v1 VALUES(?,?,?)').bind('campaign-0','fixture',1).run();await db.prepare('INSERT INTO world63_pop_simulation_admission_revocation_v1 VALUES(?,?,?)').bind('elig-1','fixture',1).run();
 const revoked=await compare(totalsSuffix,ta);assert.ok(revoked.rows[0].eligible<600000);await compare(readySuffix,ra);
 const summary=x=>({baselineRowsRead:x.baselineRowsRead,optimizedRowsRead:x.optimizedRowsRead,reductionPct:Math.round((1-x.optimizedRowsRead/x.baselineRowsRead)*100)});
 console.log(JSON.stringify({nativeD1:true,syntheticFullScopePartitions:1322,syntheticPeople:600000,exactTotalsAndSelectedRows:true,revokedParity:true,totals:summary(totals),ready:summary(ready),productionWrites:0}));
 }finally{await mf.dispose()}
});
