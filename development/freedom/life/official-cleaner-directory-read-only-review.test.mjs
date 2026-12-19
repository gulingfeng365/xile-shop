import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {readCleanerRecruitment} from '../../society/world63-cleaner-directory.mjs';
import {address,industries,jobAt} from '../../../site/city2d-jobs.js';
import {national} from '../../../site/city2d-grid.js';

const src=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const start=src.indexOf('    const cleaner=data.cleanerRecruitment;'),end=src.indexOf('    s.jobs.forEach',start);
assert.ok(start>=0&&end>start,'original company recruit directory');
const draw=new Function('ctx','with(ctx){'+src.slice(start,end)+'}');
function visible(data,firm=9,current=data.visualReturnScope){
 const rows=[];
 draw({data,firm,world63OwnerPlay:true,visualReturnScope:current,me:data.me,f:data.firms[firm]??{},
  card:(title,body)=>rows.push({title,body})});
 return rows
}
(national?test:test.skip)('the live-shaped original company can expose the gated vacant cleaner directory to eligible readers, not an assignment or payroll grant',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [staff,other,claim,unemployed]=await Promise.all([guest(env.db,157),guest(env.db,94),guest(env.db,71),guest(env.db,153)]);
 const now=21600000,s=create(now),firm=s.firms[9];
 s.people[staff.id]={...newBlankPlayer(),firm:9,role:0,generation:2};
 s.people[other.id]={...newBlankPlayer(),firm:6,role:0};
 s.people[claim.id]={...newBlankPlayer(),firm:9,role:0};
 s.people[unemployed.id]=newBlankPlayer();
 firm.staff=[staff.id];s.firms[6].staff=[other.id];
 assert.equal(firm.name,address(0,9).name);
 assert.equal(industries[9].jobs.length,5);
 assert.equal(jobAt(firm,5),undefined,'directory cannot become a writable job slot');
 assert.equal(readCleanerRecruitment(s,claim.id),null);
 for(const changed of [{registry:'unrelated-licence'},{owner:other.id},{sites:[0]},{name:firm.name+'分店'},
  {open:false},{hiring:false},{sealed:1},{staff:[staff.id,staff.id]}]){
  const state={...s,firms:{...s.firms,9:{...firm,...changed}}};
  assert.equal(readCleanerRecruitment(state,staff.id),null,'unrelated premise or invalid licence evidence');
 }
 const occupied={...s,firms:{...s.firms,9:{...firm,staff:[staff.id,claim.id]}},
  people:{...s.people,[claim.id]:{...s.people[claim.id],role:5}}};
 assert.equal(readCleanerRecruitment(occupied,unemployed.id),null);
 const missing={...s,firms:{...s.firms,9:{...firm,staff:[staff.id,'missing-record']}}};
 assert.equal(readCleanerRecruitment(missing,unemployed.id),null);
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const app=world63OwnerEntry({}),origin='https://isolated-cleaner-directory.invalid';
 async function call(who,body){
  const r=await app.fetch(new Request(origin+'/api/world/world63/society',{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}
  }),env);
  return {status:r.status,data:await r.json()}
 }
 const changes=()=>env.db.prepare('SELECT total_changes() n').get().n,pre=changes();
 const disabled=await call(staff);assert.equal(disabled.status,200);assert.equal(disabled.data.cleanerRecruitment,undefined);
 env.WORLD63_CLEANER_DIRECTORY='read-only-review-v1';
 const verified=await call(staff),unrelated=await call(other),unbacked=await call(claim),outside=await call(unemployed);
 assert.equal(verified.status,200);
 assert.deepEqual(verified.data.cleanerRecruitment,{id:'district-0-9:cleaner-lobby:v1',
  firm:9,role:5,unit:'district-0-9',name:'保洁员',state:'directory-only',vacancy:'candidate-unassigned',audience:'existing-staff'});
 assert.equal(outside.data.cleanerRecruitment.audience,'unemployed');
 assert.match(visible(outside.data)[0].body,/候选名额未占用.*尚未开放应聘/);
 assert.deepEqual(verified.data.firms[9].staff,[0],'no roster index change');
 assert.equal(unrelated.data.cleanerRecruitment,undefined);assert.equal(unbacked.data.cleanerRecruitment,undefined);
 assert.equal(visible(verified.data).length,1);
 assert.match(visible(verified.data)[0].body,/尚未开放应聘、接班、清扫或领薪/);
 assert.deepEqual(visible(verified.data,6),[]);
 assert.deepEqual(visible(verified.data,9,unrelated.data.visualReturnScope),[]);
 assert.deepEqual(visible({...verified.data,readOnly:false}),[]);
 const rejected=await call(unemployed,{type:'apply',firm:9,role:5,request:'no-unreleased-job-application'});
 assert.equal(rejected.status,409);
 const after=await call(staff);
 assert.equal(after.data.me.role,0);assert.equal(after.data.me.work,null);
 assert.equal(after.data.account.deposit,157);assert.equal(changes(),pre);
});
