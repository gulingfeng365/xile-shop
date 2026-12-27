import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {realm,judicialPilot,judicialSchema} from '../development/society/world63-pop-judicial-case.mjs';
function owner(s){return judicialPilot({prepare:q=>({bind:(...v)=>({first:async()=>s.prepare(q).get(...v)??null,run:async()=>({meta:s.prepare(q).run(...v)})})})});}
test('three base-map journeys, two on-duty professions, one archive and two explained returns; durable restart',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'judicial-')),file=join(dir,'pilot.sqlite');let s=new DatabaseSync(file),p=owner(s);t.after(()=>{s.close();rmSync(dir,{recursive:true,force:true});});
 s.exec(judicialSchema);s.prepare('INSERT INTO judicial_seed VALUES(?,?)').run(realm,'isolated-nonplayer');let v=await p.initialize();
 assert.equal(v.site,'云埠市司法中心');const act=async(op,actor,dossier)=>{const r=await p.action({op,actor,dossier,rev:v.seq});if(r.ok)v=r;return r;};
 assert.equal((await act('sign-in','clerk')).reason,'cannot-sign-in');assert.equal((await act('lodge','clerk','complete')).reason,'visitor-not-present');
 for(const k of ['clerk','reviewer','visitor']){for(let i=0;i<160&&v.people[k].phase!=='arrived';i++)assert.ok((await act('walk',k)).ok);assert.equal(v.people[k].doors,2);assert.ok(v.people[k].walkedMetres>15);}
 assert.ok((await act('sign-in','clerk')).ok);assert.equal((await act('sign-in','visitor')).reason,'cannot-sign-in');
 for(const k of ['complete','incomplete','mismatch'])assert.ok((await act('lodge','clerk',k)).ok);
 assert.equal((await act('archive','clerk','complete')).reason,'record-not-archivable');assert.equal((await act('review','clerk','complete')).reason,'independent-review-required');assert.equal((await act('review','reviewer','complete')).reason,'independent-review-required');assert.ok((await act('sign-in','reviewer')).ok);
 for(const k of ['complete','incomplete','mismatch'])assert.ok((await act('review','reviewer',k)).ok);
 assert.equal(v.docket.incomplete.reason,'statement-not-signed');assert.equal(v.docket.mismatch.reason,'source-mismatch');assert.equal((await act('archive','clerk','incomplete')).reason,'record-not-archivable');
 const q={op:'archive',actor:'clerk',dossier:'complete',rev:v.seq};const z=await Promise.all([p.action(q),p.action(q)]);assert.equal(z.filter(x=>x.ok&&!x.replayed).length,1);s.close();s=new DatabaseSync(file);p=owner(s);v=await p.get();
 assert.ok((await p.action(q)).replayed);assert.equal(v.docket.complete.state,'archived-training-transcript');assert.notEqual(v.docket.complete.recordedBy,v.docket.complete.reviewedBy);assert.equal(v.caseSlots,0);assert.equal(v.events.length,7);assert.equal(new Set(v.events.map(e=>e.id)).size,7);assert.equal(v.events.reduce((a,e)=>a+e.staffMinutes,0),16);assert.equal(v.events.every(e=>!e.hasLegalEffect),true);
 t.diagnostic(JSON.stringify({walk:Object.values(v.people).map(p=>[p.role,p.walkedMetres]),minutes:16,events:7}));
});
test('source realm, role and request shape are checked',async t=>{const s=new DatabaseSync(':memory:');t.after(()=>s.close());s.exec(judicialSchema);s.prepare('INSERT INTO judicial_seed VALUES(?,?)').run(realm,'isolated-nonplayer');s.exec('CREATE TABLE users(id)');const p=owner(s);assert.equal((await p.initialize()).reason,'wrong-realm');assert.equal((await p.action({op:'review',actor:'reviewer',rev:0,dossier:'complete',grantsPermit:true})).reason,'invalid-request');});
