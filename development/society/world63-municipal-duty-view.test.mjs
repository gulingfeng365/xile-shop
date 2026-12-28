import {wards} from '../../site/city2d-atlas.js';
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {projectMunicipalMemberState,municipalDutyRequest} from './world63-municipal-duty-view.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';import {guest,sandbox} from './preview.mjs';
import {create} from './model.mjs';import {newBlankPlayer} from './player-shape.mjs';import {writeState} from './storage.mjs';
const api='/api/world/world63/society',base='https://fixture-municipal.invalid',now=1700000000000;
test('admitted 600k range identity is not an employment/attendance claim; durable unassigned explicitly not appointed',()=>{
 const p={formalRangeAdmitted:true,registeredCid:'fixture-formal-range-cid',registeredGeneration:1,materialized:false,initialOccupation:{sector:0,role:1,actualAssignment:false},current:{occupation:null,attendance:null}};
 const range=projectMunicipalMemberState(p);assert.equal(range.identity,'range-admitted');assert.equal(range.employment,'no-verified-appointment');assert.equal(range.attendance,'unknown');assert.equal(range.confirmedOnDuty,null);assert.ok(!JSON.stringify(range).includes(p.registeredCid));
 const stored=projectMunicipalMemberState({...p,materialized:true});assert.equal(stored.employment,'not-appointed');assert.equal(stored.attendance,'unknown');assert.equal(stored.confirmedOnDuty,null);
 const job={employerId:'actual-formal-unit',sector:0,roleKey:'base:1',assignmentId:'actual-assignment'};
 const signed=projectMunicipalMemberState({...p,materialized:true,current:{occupation:job,attendance:{assignmentId:job.assignmentId,siteId:'actual-worksite',duty:'on-duty',worldMs:now,proofReceipt:'private-proof',revision:2}}});
 assert.equal(signed.employment,'appointed');assert.equal(signed.confirmedOnDuty,null);assert.equal(signed.attendance,'recorded-on-duty-location-unknown');assert.ok(!JSON.stringify(signed).includes('private-proof'));
 assert.equal(projectMunicipalMemberState({materialized:false,initialOccupation:p.initialOccupation}).employment,'unknown');
 assert.equal(municipalDutyRequest(new URL(base+api+'?feed=municipal-duty&city=00')),null);
});
test('real signed formal owner GET and normal POST: own municipal case, actual signed clerk receipt, bounded read-only NPC status unknown',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const db=env.db,resident=await guest(db),clerk=await guest(db),other=await guest(db);
 const state=create(now);
 for(const [u,cid] of [[resident,'fixture-resident'],[clerk,'fixture-employee'],[other,'fixture-outsider']])state.people[u.id]={...newBlankPlayer(),cid,generation:1};
 state.people[resident.id].homeRevision=1;state.people[resident.id].homeTitle={city:0,unit:wards.findIndex(x=>x.city===0),serial:1,paid:120};
 Object.assign(state.people[clerk.id],{firm:0,role:1,work:{done:false,offSite:false,last:now,elapsed:100}});
 state.firms[0].staff=[clerk.id];state.labour={};state.seeking={};
 const internalPost={requestId:'private-fixture-post',employerUid:'fixture-employer',ordinal:1,
  rangeApprovalId:'fixture-range',roleKey:'base:0',siteId:'fixture-station',shiftStart:now+1000,
  shiftEnd:now+14401000,issuedAt:now,budgetPlan:{amount:12,scopeHash:'fixture-budget-scope'},
  demandProof:{reference:'fixture-demand-receipt'}};
 state.firms[6].formalPopPosts=[internalPost];
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,now);
 env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
 db.exec(readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run('national-initial-world.formal.v2',now,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:resident.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
 const app=world63OwnerEntry({}),snap=()=>({world:db.prepare('SELECT version FROM society_world').get().version,events:db.prepare('SELECT count(*) n FROM society_pop_events').get().n,receipts:db.prepare('SELECT count(*) n FROM society_receipts').get().n});
 const bankBefore=db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
 const ask=(path,token,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Origin:base,'Content-Type':'application/json',...(token?{Cookie:'__Host-xile_session='+token}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
 const json=async(path,token,body)=>{const r=await ask(path,token,body),text=await r.text();assert.equal(r.status,200,text.slice(0,500));return JSON.parse(text)};
 const before=snap();const me=await json(api,resident.token);assert.equal(me.municipal.available,true);assert.equal(me.municipal.ownCases.length,0);assert.ok(me.visualReturnScope);
 const coverage=await json(api+'?feed=municipal-duty&city=0',resident.token);assert.equal(coverage.municipalDutyCoverage.slots.length,2);assert.equal(coverage.municipalDutyCoverage.verifiedAtWorkstation,0);assert.equal(coverage.municipalDutyCoverage.actualNpcOnDuty,null);
 assert.equal(coverage.municipalDutyCoverage.national.persistedMaterialized,0);assert.equal(coverage.municipalDutyCoverage.national.registeredEmployment,null);
 for(const slot of coverage.municipalDutyCoverage.slots){assert.equal(slot.identity,'unverified');assert.equal(slot.employment,'unknown');assert.equal(slot.attendance,'unknown');assert.equal(slot.confirmedOnDuty,null)}
 assert.equal((await ask(api+'?feed=municipal-duty&city=0',null)).status,401);
 assert.equal((await ask(api+'?feed=municipal-duty&city=0&city=1',resident.token)).status,400);
 assert.equal((await ask(api+'?feed=municipal-duty&city=0',resident.token,{})).status,405);assert.deepEqual(snap(),before,'all display reads must be read-only');
 await json(api+'/presence',resident.token,{room:'district-0-0:1',x:420,y:250});
 const submitted=await json(api,resident.token,{type:'works',op:'municipal-submit',city:0,kind:'residence-register',scope:me.visualReturnScope,request:'municipal-test-submit-1'});
 assert.equal(submitted.municipal.ownCases[0].status,'submitted');
 const employee=await json(api,clerk.token);assert.equal(employee.municipal.mayReview,0);assert.equal(employee.municipal.queue.length,1);
 await json(api+'/presence',clerk.token,{room:'district-0-0:1',x:107,y:244});
 const q=employee.municipal.queue[0];await json(api,clerk.token,{type:'works',op:'municipal-review',city:0,caseId:q.id,revision:q.revision,scope:employee.visualReturnScope,request:'municipal-test-review-1'});
 const result=await json(api,resident.token);assert.equal(result.municipal.ownCases[0].status,'accepted-for-review');assert.ok(!('municipalCases' in result.me));
 const outsider=await json(api,other.token);assert.equal(outsider.municipal.ownCases.length,0);assert.equal(outsider.municipal.queue.length,0);
 for(const snapshot of [me,submitted,employee,result,outsider]){
  assert.equal(snapshot.firms[6].name,state.firms[6].name);
  assert.equal(Object.hasOwn(snapshot.firms[6],'formalPopPosts'),false);
  assert.ok(!JSON.stringify(snapshot).includes(internalPost.requestId));
 }
 const stored=db.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='6'").get();
 assert.deepEqual(JSON.parse(stored.body).formalPopPosts,[internalPost]);
 assert.deepEqual(db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),bankBefore);assert.equal(snap().events,0,'ordinary human cases must not fabricate NPC duty events');
});
