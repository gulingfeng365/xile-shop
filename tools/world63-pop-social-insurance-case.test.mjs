import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {realm,mode,insuranceSchema,socialInsurancePilot} from '../development/society/world63-pop-social-insurance-case.mjs';
const owner=s=>socialInsurancePilot({prepare:q=>({bind:(...v)=>({first:async()=>s.prepare(q).get(...v)??null,run:async()=>({meta:s.prepare(q).run(...v)})})})});
function seed(s){s.exec(insuranceSchema);s.prepare('INSERT INTO social_insurance_pilot_marker VALUES(?,?)').run(realm,mode);return owner(s)}
test('three actual map routes, synthetic contribution verification, independent review and notice receipt',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'social-insurance-')),file=join(dir,'pilot.sqlite');let s=new DatabaseSync(file),p=seed(s);t.after(()=>{s.close();rmSync(dir,{recursive:true,force:true})});
 let v=await p.initialize();assert.equal(v.department,'YD-XL-02/labor/3');assert.equal(v.site,'云埠市市政厅');assert.equal(v.grantsFormalBenefit,false);
 const act=async(op,actor,claim)=>{const r=await p.action({op,actor,claim,rev:v.seq});if(r.ok)v=r;return r;};
 assert.equal((await act('file','resident','qualified')).reason,'role-or-attendance-required');
 for(const k of ['clerk','reviewer','resident']){for(let i=0;i<140&&v.people[k].phase!=='arrived';i++)assert.ok((await act('walk',k)).ok);assert.equal(v.people[k].doors,2);assert.ok(v.people[k].walkedMetres>15)}
 for(const k of ['clerk','reviewer'])assert.ok((await act('sign-in',k)).ok);
 const cases=['qualified','missingMonths','duplicateMonth','wrongClaimant'];
 for(const f of cases)assert.ok((await act('file','resident',f)).ok);
 assert.equal((await act('review','reviewer','qualified')).reason,'independent-review-required');
 for(const f of cases)assert.ok((await act('assess','clerk',f)).ok);
 assert.equal((await act('review','clerk','qualified')).reason,'role-or-attendance-required');
 for(const f of cases)assert.ok((await act('review','reviewer',f)).ok);
 assert.equal(v.cases.qualified.assessment.months,6);assert.equal(v.cases.qualified.assessment.contribution,60);assert.equal(v.cases.qualified.state,'training-eligibility-notice');
 assert.deepEqual(cases.slice(1).map(f=>v.cases[f].assessment.reason),['insufficient-training-months','duplicate-period','claimant-mismatch']);
 for(const f of cases.slice(1))assert.ok((await act('collect','resident',f)).ok);
 const q={op:'collect',actor:'resident',claim:'qualified',rev:v.seq},z=await Promise.all([p.action(q),p.action(q)]);assert.equal(z.filter(x=>x.ok&&!x.replayed).length,1);s.close();s=new DatabaseSync(file);p=owner(s);v=await p.get();assert.ok((await p.action(q)).replayed);
 assert.ok(Object.values(v.cases).every(c=>c.collected&&c.formalRights===false&&c.payout===0));assert.equal(v.events.length,16);assert.equal(new Set(v.events.map(e=>e.id)).size,16);assert.equal(v.administrativeCost,12);assert.equal(v.staffMinutes,20);
 t.diagnostic(JSON.stringify({department:v.department,people:v.people,events:v.events.length,cost:v.administrativeCost,minutes:v.staffMinutes}));
});
test('foreign schema and provider impersonation fail closed',async t=>{const s=new DatabaseSync(':memory:');t.after(()=>s.close());const p=seed(s);s.exec('CREATE VIEW _cf_KV AS SELECT 1 AS key');assert.equal((await p.initialize()).reason,'wrong-realm');s.exec('DROP VIEW _cf_KV; CREATE TABLE _cf_KV(key TEXT,value TEXT); INSERT INTO _cf_KV VALUES(\'probe\',\'intact\')');assert.ok((await p.initialize()).ok);assert.equal(s.prepare('SELECT value FROM _cf_KV').get().value,'intact');s.exec('CREATE TABLE users(id)');assert.equal((await p.get()).reason,'uninitialized');assert.equal((await p.action({op:'review',actor:'reviewer',rev:0,claim:'qualified',payout:100})).reason,'invalid-request')});
