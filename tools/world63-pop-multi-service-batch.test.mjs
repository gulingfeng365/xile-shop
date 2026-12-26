// Optional when the matching owner PRs are staged. Real owners, shared gateway,
// isolated physical native-D1 databases, synthetic principals only.
import test from 'node:test';import assert from 'node:assert/strict';import {Miniflare} from 'miniflare';
import {bundle} from './world63-pop-multi-service-build.mjs';import {services,uidKey,flagKey,multiServiceMode} from '../development/society/world63-pop-multi-service-registry.mjs';
import {realm as jr,judicialSchema as js,judicialPilot} from '../development/society/world63-pop-judicial-case.mjs';
import {realm as fr,financeSchema as fs,financePilot} from '../development/society/world63-pop-finance-reconcile.mjs';
import {realm as cr,constructionSchema as cs,maintenancePilot} from '../development/society/world63-pop-construction-floor.mjs';
const src={judicial:[js,'judicial_seed',jr,'isolated-nonplayer',judicialPilot],finance:[fs,'finance_pilot_marker',fr,'isolated-nonplayer-v1',financePilot],construction:[cs,'construction_pilot_marker',cr,'isolated-nonplayer-v1',maintenancePilot]};
test('three isolated sectors complete real native D1 business receipts through one Worker; cross-sector QA denied',async t=>{
 const keys=Object.keys(src),vars={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'},dbs={XILE_DB:'formal-readonly-canary'};
 for(const k of keys){const m=services[k];dbs[m.db]='private-test-'+k;vars[flagKey(m)]=multiServiceMode;for(const r of m.roles)vars[uidKey(m,r)]=k+':'+r;}
 const compiled=await bundle(keys),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,compatibilityDate:'2025-04-01',script:compiled+'\nexport default {fetch:(r,e)=>fetchMultiService(r,e,()=>r.headers.get("X-Fixture"))}',bindings:vars,d1Databases:dbs});t.after(()=>mf.dispose());
 const origin='http://isolated.invalid',formal=await mf.getD1Database('XILE_DB');await formal.prepare("CREATE TABLE canary(id INTEGER)").run();await formal.prepare('INSERT INTO canary VALUES(23)').run();
 for(const k of keys){const m=services[k],db=await mf.getD1Database(m.db),[schema,marker,realm,mode,owner]=src[k];await db.batch(schema.split(';').filter(x=>x.trim()).map(x=>db.prepare(x)));await db.prepare('INSERT INTO '+marker+' VALUES(?,?)').bind(realm,mode).run();
 const init=await owner(db).initialize();assert.ok(init.ok,k+':'+JSON.stringify(init));
 const url=origin+m.path,req=(id,q)=>mf.dispatchFetch(url,{headers:{'X-Fixture':id,'X-Xile-Map-Mode':'national-63',Origin:origin,'Content-Type':'application/json'},method:q?'POST':'GET',...(q?{body:JSON.stringify(q)}:{})});
 assert.equal((await req('unrelated:'+m.roles[0])).status,404);
 let v=(await(await req(k+':'+m.roles[0])).json()).view;
 const act=async (r,action,choice)=>{const res=await req(k+':'+r,{action,revision:v.seq,...(choice?{choice}:{})});const o=await res.json();assert.equal(res.status,200,k+':'+r+':'+action+':'+JSON.stringify(o));v=o.view};
 for(const r of m.roles){for(let i=0;i<160&&v.people[r].phase!=='arrived';i++)await act(r,'walk');assert.ok(v.people[r].walkedMetres>0);}
 for(const r of m.roles.filter(r=>m.actions[r].includes('sign-in')))await act(r,'sign-in');
 if(k==='judicial'){await act('clerk','lodge','complete');await act('reviewer','review','complete');await act('clerk','archive','complete');assert.equal(v.docket.complete.state,'archived-training-transcript');assert.equal(v.docket.complete.hasLegalEffect,false);}
 if(k==='finance'){await act('applicant','submit-statement','match');await act('teller','reconcile','match');assert.equal(v.officeFees,3);assert.equal(v.balance,92);}
 if(k==='construction'){const j='trainingFloorA';await act('inspector','assign',j);await act('worker','clear',j);await act('worker','prepare',j);for(let i=0;i<8&&v.jobs[j].stage!=='awaiting-inspection';i++)await act('worker','lay',j);await act('inspector','inspect',j);assert.equal(v.jobs[j].stage,'accepted');}
 const reloaded=(await(await req(k+':'+m.roles[0])).json()).view;assert.equal(reloaded.seq,v.seq);t.diagnostic(JSON.stringify({sector:k,site:v.site,seq:v.seq,roles:m.roles,formal:false}));
 }
 assert.deepEqual(await formal.prepare('SELECT * FROM canary').first(),{id:23});
});
