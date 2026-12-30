// Isolated source-owner + Chromium evidence. No live HTTP or actual accounts.
// Use independently acquired exact public variants listed in manifest, not a production login.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import{createHash}from'node:crypto';import {createRequire} from 'node:module';import {pathToFileURL,fileURLToPath} from 'node:url';import{resolve}from'node:path';
assert.equal(process.env.CITY_NATIONAL,'1');
const root=fileURLToPath(new URL('../',import.meta.url)),fixture=resolve(process.env.XILE_CLINIC_OWNER_FIXTURE||root),from=p=>import(pathToFileURL(fixture+'/'+p).href);
const manifestFile=process.env.XILE_CLINIC_MANIFEST||resolve(root,'development/releases/clinic-own-display-r1109/manifest.json');
assert(process.env.XILE_CLINIC_ACTIVE_BEFORE&&process.env.XILE_CLINIC_LEGACY_BEFORE,'exact authorized captured active and legacy static files required');
const {sandbox,guest}=await from('development/society/preview.mjs');
const {processWorld}=await from('development/society/worker.mjs');const{world63OwnerEntry}=await from('development/society/world63-owner-entry.mjs');
const {existingWorld63}=await from('development/society/world63-boundary.mjs');const{address,frontage}=await from('site/city2d-jobs.js');
const clinicOwner=readFileSync(fixture+'/development/society/world63-formal-clinic.mjs');assert.equal(createHash('sha1').update('blob '+clinicOwner.length+'\0').update(clinicOwner).digest('hex'),'a7a04e4350c96147e8c1bd39350f1551cda8cf69','current canonical clinic domain exact');
const {chromium}=createRequire(process.env.XILE_CLINIC_PLAYWRIGHT_PACKAGE||import.meta.url)('playwright');
const env=sandbox(),a=await guest(env.db,100),b=await guest(env.db,100);env.WORLD63_DUAL_PHASE='isolated-v1';
env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false,revision:1,motionMs:1000,protocol:'world63-dual-phase-v1',offsetMinutes:480});
for(const who of [a,b])await processWorld(env,who.id,{type:'introduce',resident:0,request:crypto.randomUUID()});
env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
const A='isolated-clinic-a',B='isolated-clinic-b';
env.db.prepare("UPDATE society_entities SET body=json_remove(json_set(body,'$.cid',?,'$.generation',2,'$.energy',10),'$.health') WHERE kind='people' AND entity_id=?").run(A,a.id);
env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?,'$.generation',2,'$.energy',20,'$.health',40) WHERE kind='people' AND entity_id=?").run(B,b.id);
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});env[existingWorld63]=true;
const app=world63OwnerEntry({}),origin='https://isolated.invalid';
const call=async(who,city,cmd)=>{const res=await app.fetch(new Request(origin+'/api/world/world63/society?crew='+city+','+city,{headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token},...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})}),env);return {status:res.status,body:await res.json()}};
const get=async(who,city)=>{const r=await call(who,city);assert.equal(r.status,200,r.body.error);assert.equal(r.body.preview,false);return r.body};
const row=who=>JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(who.id).body);
const count=who=>env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=? AND json_valid(command) AND json_extract(command,'$.type')='clinic'").get(who.id).n;
const store=idx=>JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(String(idx)).body);
function present(who,city,wrong=false){const f=store(city*12+4),site=f.sites?.length?frontage(f.city,f.sites[0]):address(f.city,f.sector);assert.ok(site?.id);
 // Isolated synthetic fresh presence fixture for original authenticated owner; not asserted to be actual walk/official account.
 env.db.prepare('INSERT INTO society_presence(actor,alias,room,x,y,vehicle,seen) VALUES(?,?,?,?,?,0,?) ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,seen=excluded.seen').run(who.id,'fixture-'+who.id,wrong?'street':site.id+':1',200,220,Date.now());return site.id}
const req=firm=>({type:'clinic',firm,request:crypto.randomUUID()});
const log=[];let before=await get(a,0);assert.equal(before.me.cid,A);assert.equal(before.me.energy,10);assert.equal(Object.hasOwn(before.me,'health'),false);assert.deepEqual(before.me.sceneCondition.health,{value:100,max:100});
const peer=await get(b,0),f0=store(4),f1=store(16);assert.equal(count(a),0);assert.equal(count(b),0);
present(a,0,true);let denied=await call(a,0,req(4));assert.equal(denied.status>=400,true);assert.equal(count(a),0);assert.equal(row(a).energy,10);assert.equal(store(4).stock,f0.stock);
let first=req(4);present(a,0);let one=await call(a,0,first);assert.equal(one.status,200,one.body.error);assert.deepEqual([one.body.me.health,one.body.me.energy,one.body.account.deposit,count(a)],[100,50,88,1]);assert.equal(store(4).stock,f0.stock-1);assert.equal(store(4).cash,f0.cash+12);assert.deepEqual([one.body.me.formalClinicReceipts[0].healthBefore,one.body.me.formalClinicReceipts[0].healthAfter,one.body.me.formalClinicReceipts[0].firmId],[100,100,4]);
let replay=await call(a,0,first);assert.equal(replay.status,200);assert.deepEqual([replay.body.me.energy,replay.body.account.deposit,count(a)],[50,88,1]);assert.equal(store(4).stock,f0.stock-1);
present(a,1);const two=await call(a,1,req(16));assert.equal(two.status,200,two.body.error);assert.deepEqual([two.body.me.health,two.body.me.energy,two.body.account.deposit,count(a)],[100,90,76,2]);assert.equal(store(16).stock,f1.stock-1);assert.equal(store(16).cash,f1.cash+12);assert.deepEqual(two.body.me.formalClinicReceipts.map(q=>q.firmId),[16,4]);
const freshA=await get(a,0),freshB=await get(b,0);assert.deepEqual(freshA.me.formalClinicReceipts,two.body.me.formalClinicReceipts);assert.equal(freshB.me.formalClinicReceipts?.length??0,0);assert.equal(freshB.account.deposit,peer.account.deposit);assert.equal(freshB.me.energy,peer.me.energy);assert.equal(freshB.me.health,peer.me.health);assert.equal(count(b),0);
for(const r of freshA.me.formalClinicReceipts)assert(!Object.hasOwn(r,'cid')&&!Object.hasOwn(r,'generation')&&r.hospitalPresenceVerified===true);
console.log('Actual original authenticated owner: missing legacy raw health GET retains authoritative 100/100, care admitted 10→50→90 energy, two hospitals and exactly two existing atomic bank/stock receipts; street denied and same request replay unchanged; other role unchanged.');
const manifest=JSON.parse(readFileSync(manifestFile,'utf8'));
const files={active:process.env.XILE_CLINIC_ACTIVE_BEFORE,legacy:process.env.XILE_CLINIC_LEGACY_BEFORE,canonical:process.env.XILE_CLINIC_CANONICAL||resolve(root,'site/city2d-society.js')};
const sha=s=>createHash('sha256').update(s).digest('hex');
function slices(kind,which){const variant=manifest.variants.find(q=>q.kind===kind);let s=readFileSync(files[kind],'utf8');const once=(a,b)=>{assert.equal(s.split(a).length,2);s=s.replace(a,()=>b)};if(sha(s)===variant.after){for(const [a,b]of [...variant.edits].reverse())once(b,a)}assert.equal(sha(s),variant.before);const prior=s;for(const [a,b]of variant.edits)once(a,b);assert.equal(sha(s),variant.after);const next=s;for(const [a,b]of [...variant.edits].reverse())once(b,a);assert.equal(s,prior);s=which==='after'?next:prior;
 const take=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)};
 const helper=which==='after'?take('// The authenticated clinic owner','export function connect(').replaceAll('export function ','function '):'';
 const current=kind!=='legacy'?take('export function currentClinicCare','// Verify only the original completed-shift wage').replaceAll('export function ','function '):'';
 const journal=take(' function journalIdentity(){',' const journalCurrent=');
 const ticket=which==='after'?take(' let lastVerifiedOverview=null;',' let bakeryReadRecord='):'';
 const wake=take(' const armSceneWake=',' const sceneClock=');
 const getCommit=which==='after'?variant.edits.at(-1)[1]:variant.edits.at(-1)[0];assert.equal(s.split(getCommit).length,2);
 const receipt=variant.edits[1][which==='after'?1:0];assert.equal(s.split(receipt).length,2);
 const clear=variant.edits[2][which==='after'?1:0];assert.equal(s.split(clear).length,2);
 const reset=take(' function resetPersonalView(){',' function observePersonalScope(next)');
 const observe=take(' function observePersonalScope(next)',' function renderOfficialShelf(){');
 const buttonDisabled=variant.edits[3][which==='after'?1:0];assert.equal(s.split(buttonDisabled).length,2);
 return {helper,current,journal,receipt,reset,observe,ticket,wake,getCommit,buttonDisabled,active:kind!=='legacy'};
}
const pageCode=(q)=>`(()=>{
 const body=document.querySelector('main'),dialog=document.querySelector('dialog'),world63OwnerPlay=true,world63ReadOnly=false;
 let data=null,city=0,tab=5,visualReturnScope=null,sessionRejected=false,drafting=null,draftingScope=null,municipalDutySnapshot=null,officialShelf=null,openingShopOffer=null;
 const workforceCapacityReadState={clear(){}};const clearListing=()=>{},journal={reset(){}};let activeOverviewRead=null;
 let sceneWakePending=false,sceneAsleep=false,sceneWakeEpoch=0,trafficFocusEpoch=0,enterpriseClockAccepted=true,busy=false,overviewAuthRejected=false,visualReturnPending=false,syncAfterError=false,mapScopeReadState='confirmed';
 const sync=()=>{if(!sceneAsleep&&!document.hidden){sceneWakePending=false;busy=true;${q.active?"activeOverviewRead={cancel(){}};":""}};return new Promise(()=>{})};
 const roleGeneration=d=>d?.me?.generation??d?.life?.generation;
 const el=(root,tag,value='')=>{const x=document.createElement(tag);x.textContent=value;root.append(x);return x};
 ${q.helper}\n${q.current}\n${q.journal}\n${q.ticket}\n${q.reset}\n${q.observe}\n${q.wake}
 function acceptedGet(result,issuedSceneEpoch=sceneWakeEpoch,requestEpoch=trafficFocusEpoch,issuedInForeground=true,accepted=true){const command=null,res={ok:accepted};mapScopeReadState=accepted?'confirmed':'unavailable';observePersonalScope(result.visualReturnScope);${q.getCommit}}
 function render(snapshot,place){data=snapshot;city=place;body.replaceChildren();const row=el(body,'article'),me=data.me;
 const firm=data.firms?.[city*12+4],careStatus={blocked:!firm?.open||firm.sealed||!(firm.stock>0)};
 const ctl=el(row,'button','医院护理 12');ctl.disabled=${q.buttonDisabled}${q.active?"||!currentClinicCare(data,city,{type:'clinic',firm:city*12+4})":""};
 ${q.receipt}
 return {disabled:ctl.disabled,receipt:row.querySelector('p')?.textContent??null};}
 window.fixture={render(snapshot,place){busy=false;activeOverviewRead=null;sceneWakePending=false;acceptedGet(snapshot);return render(snapshot,place)},
 foregroundWake:()=>{resetPersonalView();armSceneWake();resumeScene();return {busy,sceneWakePending,sceneWakeEpoch,trafficFocusEpoch,scope:visualReturnScope}},
 staleGet:(s,c,scene,traffic)=>{acceptedGet(s,scene,traffic,true,true);return render(s,c)},failedGet:(s,c)=>{acceptedGet(s,sceneWakeEpoch,trafficFocusEpoch,true,false);return render(s,c)},
 repaint:(s,c)=>render(s,c),scope:v=>observePersonalScope(v),health:me=>typeof ordinaryClinicHealth==='function'?ordinaryClinicHealth(me):null,
 clearCount:()=>document.querySelector('[data-clinic-care-receipt]')?1:0,receipt:()=>body.querySelector('p')?.textContent??null};
})();`;
const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
const pages=[];try{
 for(const kind of ['active','legacy','canonical'])for(const which of ['before','after']){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});pages.push(page);await page.route('**/*',r=>r.request().url()==='https://fixture.invalid/'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><dialog open><main></main></dialog>'}):r.abort());await page.goto('https://fixture.invalid/');await page.addScriptTag({content:pageCode(slices(kind,which))});
  const init=await page.evaluate(s=>fixture.render(s,0),before);assert.equal(init.disabled,kind!=='legacy'&&which==='before',kind+' '+which+' missing legacy health');
  const x=await page.evaluate(s=>fixture.render(s,1),freshA);assert.match(x.receipt,/50→90/);
  const y=await page.evaluate(s=>fixture.render(s,0),freshA);if(which==='before')assert.equal(y.receipt,null);else assert.match(y.receipt,/10→50/);
  if(which==='after'){
   await page.evaluate(()=>fixture.scope(null));assert.equal(await page.evaluate(()=>fixture.receipt()),null,'scope revoke immediate DOM');
   const stale=await page.evaluate(s=>fixture.repaint(s,0),freshA);assert.equal(stale.receipt,null,'unconfirmed read must not show A');
   const other=await page.evaluate(s=>fixture.render(s,0),freshB);assert.equal(other.receipt,null,'B never A');
   const regained=await page.evaluate(s=>fixture.render(s,0),freshA);assert.match(regained.receipt,/10→50/);
   const wake=await page.evaluate(()=>fixture.foregroundWake());assert.equal(wake.busy,true);assert.equal(wake.sceneWakePending,false);assert.equal(await page.evaluate(()=>fixture.receipt()),null);
   assert.equal(wake.scope,freshA.visualReturnScope);
   assert.equal((await page.evaluate(s=>fixture.repaint(s,0),freshA)).receipt,null,'pending foreground auth GET may not repaint old private receipt');
   assert.equal((await page.evaluate(({s,w})=>fixture.staleGet(s,0,w.sceneWakeEpoch-1,w.trafficFocusEpoch),{s:freshA,w:wake})).receipt,null,'prior scene read cannot confirm new wake');
   assert.equal((await page.evaluate(s=>fixture.failedGet(s,0),freshA)).receipt,null,'failed read cannot confirm old identity');
   assert.equal((await page.evaluate(s=>fixture.render(s,0),freshB)).receipt,null,'B authentic pending outcome never A');
   assert.match((await page.evaluate(s=>fixture.render(s,1),freshA)).receipt,/50→90/,'same A newly authentic GET restores per-hospital history');
   assert.match((await page.evaluate(s=>fixture.repaint(s,0),freshA)).receipt,/10→50/,'same confirmed epoch and role can select another hospital without extra read');
   const negatives=await page.evaluate(s=>[null,'100',-1,101].map(v=>fixture.repaint({...s,me:{...s.me,health:v}},0).disabled),before);assert.deepEqual(negatives,[true,true,true,true]);
   const noProof=await page.evaluate(s=>fixture.repaint({...s,me:{...s.me,sceneCondition:{}}},0).disabled,before);assert.equal(noProof,true);
   const healthy=await page.evaluate(s=>fixture.repaint({...s,me:{...s.me,health:100,energy:100},life:{meters:[]}},0).disabled,before);assert.equal(healthy,true);
   const wrongHospital=await page.evaluate(s=>fixture.render({...s,me:{...s.me,formalClinicReceipts:s.me.formalClinicReceipts.map(q=>({...q,hospitalPresenceVerified:false}))}},0).receipt,freshA);assert.equal(wrongHospital,null);
  }
  console.log(kind+' '+which+' real Chromium clinic controls & receipt render: '+JSON.stringify({buttonDisabled:init.disabled,earlierHospitalReceipt:y.receipt,writes:0}));
 }
}finally{for(const p of pages)await p.close();await browser.close();env.db.close()}
