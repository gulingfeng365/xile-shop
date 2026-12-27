import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {realm,maintenancePilot,constructionSchema} from '../development/society/world63-pop-construction-floor.mjs';
const owner=s=>maintenancePilot({prepare:q=>({bind:(...v)=>({first:async()=>s.prepare(q).get(...v)??null,run:async()=>({meta:s.prepare(q).run(...v)})})})});
function seed(s){s.exec(constructionSchema);s.prepare('INSERT INTO construction_pilot_marker VALUES(?,?)').run(realm,'isolated-nonplayer-v1');return owner(s)}
test('mapped worksite, dual attendance, ordered repair, material costs, independent inspection and durable receipts',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'construction-pilot-')),file=join(dir,'pilot.sqlite');let s=new DatabaseSync(file),p=seed(s);t.after(()=>{s.close();rmSync(dir,{recursive:true,force:true})});
 let v=await p.initialize();assert.equal(v.site,'云埠市营造社');const job='trainingFloorA';
 const act=async(op,actor,k)=>{const r=await p.action({op,actor,rev:v.seq,job:k});if(r.ok)v=r;return r};
 assert.equal((await act('sign-in','worker')).reason,'cannot-sign-in');
 for(const k of ['worker','inspector']){for(let i=0;i<150&&v.people[k].phase!=='arrived';i++)assert.ok((await act('walk',k)).ok);assert.equal(v.people[k].doors,2);assert.ok(v.people[k].walkedMetres>15)}
 assert.ok((await act('sign-in','inspector')).ok);assert.equal((await act('assign','inspector',job)).reason,'worker-or-task-unavailable');assert.ok((await act('sign-in','worker')).ok);
 assert.equal((await act('assign','worker',job)).reason,'wrong-role');assert.ok((await act('assign','inspector',job)).ok);
 assert.equal((await act('assign','inspector','trainingFloorB')).reason,'complete-previous-job');
 assert.equal((await act('lay','worker',job)).reason,'surface-or-material-not-ready');
 assert.ok((await act('clear','worker',job)).ok);assert.ok((await act('prepare','worker',job)).ok);assert.deepEqual(v.stock,{tile:5,adhesive:1});
 assert.ok((await act('lay','worker',job)).ok);assert.equal((await act('inspect','inspector',job)).reason,'incomplete-work');
 assert.ok((await act('lay','worker',job)).ok);assert.ok((await act('lay','worker',job)).ok);
 assert.equal((await act('inspect','worker',job)).reason,'wrong-role');
 const q={op:'inspect',actor:'inspector',rev:v.seq,job},z=await Promise.all([p.action(q),p.action(q)]);
 assert.equal(z.filter(x=>x.ok&&!x.replayed).length,1);
 s.close();s=new DatabaseSync(file);p=owner(s);v=await p.get();assert.ok((await p.action(q)).replayed);assert.equal(v.jobs[job].stage,'accepted');assert.equal(v.jobs[job].affectsProperty,false);assert.notEqual(v.jobs[job].worker,v.jobs[job].acceptedBy);
 assert.deepEqual(v.stock,{tile:2,adhesive:1});assert.equal(v.materialsUsedCost,14);assert.equal(v.staffMinutes,15);
 assert.equal(v.records.length,7);assert.equal(new Set(v.records.map(e=>e.id)).size,7);assert.equal(v.records.reduce((x,e)=>x+e.cost,0),14);
 assert.equal((await act('assign','inspector','trainingFloorB')).reason,'insufficient-materials');assert.equal(v.jobs.trainingFloorB.stage,'unassigned');
 t.diagnostic(JSON.stringify({site:v.site,people:v.people,stock:v.stock,materialCost:v.materialsUsedCost,minutes:v.staffMinutes,records:v.records.length}));
});
test('fail closed for formal tables or external material changes',async t=>{const s=new DatabaseSync(':memory:');t.after(()=>s.close());const p=seed(s);s.exec('CREATE TABLE society_entities(id)');assert.equal((await p.initialize()).reason,'wrong-realm');assert.equal((await p.action({op:'lay',actor:'worker',job:'trainingFloorA',rev:0,materialCost:0})).reason,'invalid-request')});
