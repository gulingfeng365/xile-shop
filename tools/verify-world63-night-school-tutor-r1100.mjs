/** Actual synthetic owner + Chromium replay of both captured frontend assets.
 * Required: CITY_NATIONAL=1 XILE_TUTOR_FIXTURE_ROOT=<exact source checkout>
 * XILE_TUTOR_ACTIVE_BEFORE=<captured active public city2d-society.js>
 * XILE_TUTOR_LEGACY_BEFORE=<captured legacy public city2d-society.js>
 * XILE_CHROMIUM=<optional executable> XILE_PLAYWRIGHT_PACKAGE=<optional package path>
 * No production connection, no actual game account. The actual authenticated
 * original owner is invoked against memory-only SQLite; actual candidate UI
 * and queue are excerpted without unrelated map/render/network machinery.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash}from'node:crypto';import {createRequire}from'node:module';
import {resolve,join} from 'node:path';import {pathToFileURL}from'node:url';
assert.equal(process.env.CITY_NATIONAL,'1');
for(const key of ['XILE_TUTOR_FIXTURE_ROOT','XILE_TUTOR_ACTIVE_BEFORE','XILE_TUTOR_LEGACY_BEFORE'])assert.ok(process.env[key],key+' required');
const fixtureRoot=resolve(process.env.XILE_TUTOR_FIXTURE_ROOT),fromFixture=p=>import(pathToFileURL(join(fixtureRoot,p)).href);
const {sandbox,guest}=await fromFixture('development/society/preview.mjs');
const {processWorld}=await fromFixture('development/society/worker.mjs');
const {existingWorld63}=await fromFixture('development/society/world63-boundary.mjs');
const {world63OwnerEntry}=await fromFixture('development/society/world63-owner-entry.mjs');
const {qualify}=await fromFixture('development/society/test-applicant.mjs');
const {chromium}=createRequire(process.env.XILE_PLAYWRIGHT_PACKAGE||import.meta.url)('playwright');
const manifest=JSON.parse(readFileSync(new URL('../development/society/world63-night-school-tutor-r1100-packed-patch.json',import.meta.url),'utf8')),hash=b=>createHash('sha256').update(b).digest('hex');
for(const [p,expected]of Object.entries(manifest.verifiedOwnerBlobs)){const b=readFileSync(join(fixtureRoot,p));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),expected,'exact original owner '+p)}
const env=sandbox(),a=await guest(env.db,100),b=await guest(env.db,100),authors=[await guest(env.db,100),await guest(env.db,100),await guest(env.db,100)];env.WORLD63_DUAL_PHASE='isolated-v1';
env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false,revision:1,motionMs:1000,protocol:'world63-dual-phase-v1',offsetMinutes:480});
const projects=[];for(const [i,author]of authors.entries()){const r=await processWorld(env,author.id,{type:'organize',city:i+1,kind:'library',request:crypto.randomUUID()});const x=r.projects.find(z=>z.city===i+1&&z.kind==='library');assert(x);projects.push(x)}
for(const [who,firm]of [[a,5],[b,17]]){const go=(type,args)=>processWorld(env,who.id,{type,...args,request:crypto.randomUUID()});let v=await go('introduce',{resident:firm===5?0:1});await qualify(v,go,firm,0);await go('apply',{firm,role:0});}
env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
for(const [who,cid]of [[a,'fixture-a'],[b,'fixture-b'],...authors.map((who,i)=>[who,'fixture-author-'+i])])env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?,'$.generation',1) WHERE kind='people' AND entity_id=?").run(cid,who.id);
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});env[existingWorld63]=true;
const app=world63OwnerEntry({}),origin='https://isolated.invalid',people={A:a,B:b};
const call=async(role,cmd,city)=>{const who=people[role];assert(who);const res=await app.fetch(new Request(origin+'/api/world/world63/society?crew='+city+','+city,{headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token},...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})}),env);const body=await res.json();return {status:res.status,body}};
const get=async(role,city)=>{const r=await call(role,undefined,city);assert.equal(r.status,200,r.body.error);assert.equal(r.body.preview,false);assert.equal(r.body.me.cid,role==='A'?'fixture-a':'fixture-b');return r.body};
const receiptCount=who=>env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND json_valid(command) AND json_extract(command,'$.type')='tutor'").get(who.id).n;
function source(kind,version){
 const v=manifest.variants.find(q=>q.scope===kind),prior=readFileSync(kind==='legacy'?process.env.XILE_TUTOR_LEGACY_BEFORE:process.env.XILE_TUTOR_ACTIVE_BEFORE,'utf8');assert.equal(hash(prior),v.before);let s=prior;if(version==='after'){for(const [a,b]of v.edits){assert.equal(s.split(a).length,2);s=s.replace(a,()=>b)}assert.equal(hash(s),v.after);let inverse=s;for(const [a,b]of [...v.edits].reverse()){assert.equal(inverse.split(b).length,2);inverse=inverse.replace(b,()=>a)}assert.equal(inverse,prior)}
 const find=(a,b)=>{let i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)};
 const helperStart=version==='after'?'export function nightSchoolTutorEligible(v){':'export function createWorld63VolunteerPending({current}){';
 const hi=s.indexOf(helperStart),hend=s.indexOf('return Object.freeze({attach,begin,sent,finish});',hi)+'return Object.freeze({attach,begin,sent,finish});'.length;assert(hi>=0&&hend>hi);const helper=s.slice(hi,hend)+'\n}'; const helperPlain=helper.replaceAll('export function','function');
 const ci=s.indexOf('const volunteerScope='),ce=s.indexOf('const volunteerPending=createWorld63VolunteerPending({current:volunteerCurrent});',ci)+'const volunteerPending=createWorld63VolunteerPending({current:volunteerCurrent});'.length;assert(ci>=0&&ce>ci);const current=s.slice(ci,ce);
 const action=find(version==='after'?' let nightSchoolTutorRetry=null;':' const action=(root,label,type,args={},disabled=false)=>{',' const incident=incidentDialog');
 const buttons=find(' const el=(root,tag,value=',' const card=');
 const roleKey=kind==='active'?find('export function societyOverviewRoleKey(','// A malformed/redirected edge response').replace('export function','function'):'';
 const drain=find(kind==='active'?' function rejectQueuedOverviewRoles(':' function flushPending(){','\n sync();');
 const syncHeader=find(' async function sync(command){','  if(!command)overviewGrace.clear();');
 return {kind,helper:helperPlain,current,action,buttons,roleKey,drain,syncHeader};
}
function code(sections,initial){
 return `(()=>{
 const body=document.querySelector('main'),dialog=document.querySelector('dialog'),notice=document.createElement('p'),world63OwnerPlay=true,world63ReadOnly=false;
 let data=${JSON.stringify(initial)},visualReturnScope=data.visualReturnScope,role='A',city=0,tab=6,busy=false,sceneWakeEpoch=1,trafficFocusEpoch=1,sceneWakePending=false,sceneAsleep=false,sessionRejected=false,visualReturnPending=false,pending=null,sceneClockReady=true,syncAfterError=false;
 ${sections.kind==='active'?"let mapScopeReadState='confirmed';":''}
 const sceneClock={ready:()=>sceneClockReady};
 let activeOverviewRead=null,overviewRecovery=false,overviewAuthRejected=false,commandQueue=[],posts=0;
 const roleGeneration=x=>x?.me?.generation??x?.life?.generation,registeredVehicleReleaseReason=()=>null,localReleaseBlocked=()=>false,societyCommandFailure=(_cmd,error)=>({error});
 const strideSync={pump:()=>false},ownerEquipmentRead={pump:()=>{}},tabs={},status={},bodies=[];
 `+sections.helper+sections.current+sections.buttons+sections.roleKey+sections.drain+sections.syncHeader+`
  const destinationRole=role;
  if(!command)return window.ownerCall(destinationRole,null,city).then(r=>{if(r.status===200)data=r.body;return r.body});
  let payload=JSON.stringify(command);if(pending?.key!==payload)pending={key:payload,body:{...command,request:crypto.randomUUID()}};
  busy=true;posts++;bodies.push({role:destinationRole,body:pending.body});
  const response=await ownerCall(destinationRole,pending.body,city);
  if(response.status===200){pending=null;data=response.body}else if(response.status<500)pending=null;
  busy=false;return response.body;
 }
 `+sections.action+`
 window.fixture={render:(snapshot,r,selectedCity,id)=>{data=snapshot;role=r;visualReturnScope=snapshot.visualReturnScope;city=selectedCity;body.replaceChildren();let root=document.createElement('article');body.append(root);let b=action(root,'来讲一堂课','tutor',{project:id},false);return b.disabled},
 switchRole:(snapshot,r)=>{data=snapshot;role=r;visualReturnScope=snapshot.visualReturnScope;sceneWakeEpoch++;trafficFocusEpoch++},
 busy:v=>busy=v,wake:v=>sceneWakePending=v,asleep:v=>sceneAsleep=v,readState:v=>{if(typeof mapScopeReadState!=='undefined')mapScopeReadState=v;else sceneClockReady=v==='confirmed'},city:v=>city=v,
 flush:()=>flushPending(),pending:()=>({queued:commandQueue.length,posts,busy,bodies:[...bodies]}),scope:()=>visualReturnScope};})();`;
}
const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
async function fixture(kind,version,snapshot){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await page.route('**/*',r=>r.request().url()==='https://local-night-school.invalid/'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><dialog open><main></main></dialog>'}):r.abort());
 await page.exposeFunction('ownerCall',(role,cmd,city)=>call(role,cmd,city));await page.goto('https://local-night-school.invalid/');
 await page.addScriptTag({content:code(source(kind,version),snapshot)});
 return page;
}
try{
 const [x,y,z]=projects,sa=await get('A',x.city),sb=await get('B',x.city),beforeB=sb.me.energy,beforeR=receiptCount(b);
 const old=await fixture('active','before',sa);
 assert.equal(await old.evaluate(({s,x})=>window.fixture.render(s,'A',x.city,x.id),{s:sa,x}),false);await old.evaluate(()=>fixture.busy(true));
 await old.getByRole('button',{name:'来讲一堂课'}).tap();assert.equal((await old.evaluate(()=>fixture.pending())).queued,1);
 await old.evaluate(s=>{fixture.switchRole(s,'B');fixture.busy(false);fixture.flush()},sb);await old.waitForFunction(()=>!fixture.pending().busy&&fixture.pending().posts===1);
 const bad=await get('B',x.city);assert.equal(bad.me.energy,beforeB-10);assert.equal(bad.projects.find(q=>q.id===x.id).contributed,3);assert.equal(receiptCount(b),beforeR+1);assert.equal((await old.evaluate(()=>fixture.pending())).bodies[0].role,'B');await old.close();
 console.log('OLD RED: prior A button queued while busy, authenticated live B receives original one-time tutor action, energy '+beforeB+'→'+bad.me.energy+', contribution 3. Disposable local effective owner only.');
 for(const [kind,project,who,other]of [['active',y,'A','B'],['legacy',z,'B','A']]){
  const first=await get(who,project.city),second=await get(other,project.city),ownActor=people[who],otherActor=people[other],priorOwn=receiptCount(ownActor),priorPeer=receiptCount(otherActor),view=await fixture(kind,'after',first);
  assert.equal(await view.evaluate(({s,who,x})=>fixture.render(s,who,x.city,x.id),{s:first,who,x:project}),false);
  await view.evaluate(()=>fixture.busy(true));await view.getByRole('button',{name:'来讲一堂课'}).tap();assert.equal((await view.evaluate(()=>fixture.pending())).queued,0);
  await view.evaluate(({s,other})=>{fixture.switchRole(s,other);fixture.busy(false);fixture.flush()},{s:second,other});assert.equal((await view.evaluate(()=>fixture.pending())).posts,0);assert.equal(receiptCount(otherActor),priorPeer);
  assert.equal(await view.evaluate(({s,who,x})=>{fixture.switchRole(s,who);return fixture.render(s,who,x.city,x.id)},{s:first,who,x:project}),false);
  await view.evaluate(()=>fixture.wake(true));await view.getByRole('button',{name:'来讲一堂课'}).tap();assert.equal((await view.evaluate(()=>fixture.pending())).posts,0);
  await view.evaluate(()=>{fixture.wake(false);fixture.readState('unavailable')});await view.getByRole('button',{name:'来讲一堂课'}).tap();assert.equal((await view.evaluate(()=>fixture.pending())).posts,0);
  await view.evaluate(()=>fixture.readState('confirmed'));await view.getByRole('button',{name:'来讲一堂课'}).tap();await view.waitForFunction(()=>!fixture.pending().busy&&fixture.pending().posts===1);
  assert.equal(receiptCount(ownActor),priorOwn+1);const verified=await get(who,project.city);assert.equal(verified.me.energy,first.me.energy-10);assert.equal(verified.projects.find(q=>q.id===project.id).contributed,3);assert.equal(verified.account.deposit,first.account.deposit);
  assert.equal(await view.evaluate(({s,who,x})=>fixture.render(s,who,x.city,x.id),{s:verified,who,x:project}),true);
  assert.equal((await view.evaluate(()=>fixture.pending())).posts,1);
  console.log(kind+' GREEN: original valid qualified teacher actual owner contribution +3, exact energy -10, no asset change. Stale queue 0, wake/unconfirmed 0, duplicate disabled.');
  await view.close();
 }
}finally{await browser.close();env.db.close()}

