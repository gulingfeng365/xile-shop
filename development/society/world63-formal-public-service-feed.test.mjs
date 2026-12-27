import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createServer} from 'node:http';import {spawn} from 'node:child_process';
import {sandbox,guest} from './preview.mjs';import {create} from './model.mjs';import {newBlankPlayer} from './player-shape.mjs';import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';import {authorizeWorld63} from './world63-auth-entry.mjs';import {readAuthority} from './authority-read.mjs';
import {readAuthorizedFormalPublicServices,publicServiceSummary} from './world63-formal-public-service-feed.mjs';
import {schools} from '../../site/city2d-schools.js';
const api='/api/world/world63/society',epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000;
test('signed native formal feed and real Chromium desktop/mobile, no identity leakage or writes',async t=>{
 const env=sandbox(),raw=env.db,db=env.XILE_DB,resident=await guest(raw),clerk=await guest(raw);t.after(()=>raw.close());
 const state=create(now);state.people[resident.id]={...newBlankPlayer(),cid:'private-fixture-resident',generation:1};state.people[clerk.id]={...newBlankPlayer(),cid:'private-fixture-clerk',generation:1,firm:0,role:1,work:{done:false,offSite:false,last:now,elapsed:100}};state.firms[0].staff=[clerk.id];
 state.labour={};state.seeking={};raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);db.batch(writeState(db,state,7));
 raw.exec(readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8')+readFileSync(new URL('./world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8'));
 raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:resident.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
 const app=world63OwnerEntry({});
 const base='https://formal-public-services.fixture.invalid';
 const ask=(path,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Origin:base,'Content-Type':'application/json',Cookie:'__Host-xile_session='+resident.token},...(body?{body:JSON.stringify(body)}:{})}),env);
 const ok=async(path,body)=>{const r=await ask(path,body),s=await r.text();assert.equal(r.status,200,s.slice(0,500));return JSON.parse(s)};
 const me=await ok(api);await ok(api+'/presence',{room:'district-0-0:1',x:420,y:250});await ok(api,{type:'works',op:'municipal-submit',city:0,kind:'identity-copy',scope:me.visualReturnScope,request:'feed-fixture-apply'});const primary=schools.find(x=>x.city===0&&x.stage===0);await ok(api,{type:'school',op:'enroll',person:'self',target:primary.index,request:'feed-fixture-enroll'});
 const before=raw.prepare('SELECT total_changes() n').get().n;const marks=[];let signedGets=0;
 const handle=async(req)=>{
  const url=new URL(req.url);
  if(req.method!=='GET')return new Response('method', {status:405});
  const u=await authorizeWorld63(req,env);if(typeof u!=='string')return u;
  const a=await readAuthority(env,u);return readAuthorizedFormalPublicServices(env,u,a,url);
 };
 const path=api+'?feed=occupation-public-services&city=0';
 const get=(suffix='',includeCookie=true)=>handle(new Request(base+path+suffix,{headers:includeCookie?{Cookie:'__Host-xile_session='+resident.token,'X-Xile-Map-Mode':'national-63'}:{}}));
 assert.equal((await get('',false)).status,401);assert.equal((await get('&city=1')).status,400);assert.equal((await get('&uid='+clerk.id)).status,400);
 const r=await get();assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/private, no-store/);const body=await r.text();assert.ok(!body.includes(resident.id)&&!body.includes(clerk.id)&&!body.includes('private-fixture')&&!body.includes('employerId')&&!body.includes('siteId'));
 const summary=JSON.parse(body).publicServices;assert.equal(summary.municipal.actualPendingPlayerCaseRecords,1);assert.equal(summary.education.actualExistingSchoolingRecords.playerSelf,1);assert.equal(summary.population.ageEvidence,null);assert.equal(summary.municipal.actualNpcOnDuty,null);
 const ui=readFileSync(new URL('../../site/city2d-public-service-panel.js',import.meta.url),'utf8');
 const server=createServer(async(req,res)=>{try{
  const url='http://127.0.0.1:'+server.address().port+req.url;
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html','Set-Cookie':'__Host-xile_session='+resident.token+'; Secure; HttpOnly; Path=/; SameSite=Lax'});res.end('<meta name="viewport" content="width=device-width, initial-scale=1"><main id="host"></main><script type="module">import {mountPublicServicePanel} from "/panel.js";mountPublicServicePanel(document.querySelector("#host"))</script>');return;}
  if(req.url==='/panel.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(ui);return;}
  if(req.url.startsWith(api+'?')){signedGets++;const rr=await handle(new Request(url,{headers:req.headers}));marks.push(rr.status);res.writeHead(rr.status,Object.fromEntries(rr.headers));res.end(await rr.text());return;}res.writeHead(404);res.end();
 }catch{res.writeHead(500);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const py=`from playwright.sync_api import sync_playwright, expect
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width,touch in [(1280,False),(320,True),(390,True)]:
  c=b.new_context(viewport={'width':width,'height':844},has_touch=touch,is_mobile=touch)
  page=c.new_page();errors=[];page.on('pageerror',lambda error: errors.append(str(error)))
  page.goto(os.environ['PUBLIC_FEED_URL'])
  s=page.locator('summary').first
  s.tap() if touch else s.click()
  expect(page.get_by_text('待审核正式玩家办件记录：1')).to_be_visible(timeout=20000)
  expect(page.get_by_text('玩家本人学籍记录：1').first).to_be_visible()
  expect(page.get_by_text('全城实际NPC在岗：未知')).to_be_visible()
  expect(page.get_by_text('同一正式范围年龄快照不可核验，潜在需求未知。')).to_be_visible()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.get_by_role('combobox',name='公共服务城市').select_option('1')
  expect(page.get_by_text('云埠市 · 正式世界版本',exact=False)).to_be_visible(timeout=20000)
  assert not errors,errors
  print(width,'real signed GET, city switch, unknown and no overflow')
  c.close()
 b.close()`;
 let log='';const proc=spawn('python',['-c',py],{env:{...process.env,PUBLIC_FEED_URL:'http://127.0.0.1:'+server.address().port}});proc.stdout.on('data',x=>log+=x);proc.stderr.on('data',x=>log+=x);const code=await new Promise(resolve=>proc.on('exit',resolve));assert.equal(code,0,log);assert.equal(signedGets,6);assert.deepEqual(marks,Array(6).fill(200));assert.equal(raw.prepare('SELECT total_changes() n').get().n,before);t.diagnostic(log);
});
test('safe projection exposes only aggregate snapshot, never person/station identifiers',()=>{
 const p={ok:true,scope:'formal-public-service-planning-v1',worldVersion:3592,city:0,processedMs:10,authorityWorldMs:11,population:{processedAgeEvidence:{worldVersion:3591,processedWorldMs:9,admitted:10,knownAge:10,unknownAge:0,potentialEducation:{primary:1,lowerSecondary:2,upperSecondary:3,optionalTertiaryAgeBand:1},potentialAdultResidents:3}},municipal:{facility:{kind:'municipal',employerId:'secret',windows:[{siteId:'secret',physicalWindowAvailable:true,actualWorker:'secret'}]}},education:{facilities:[]}};
 const s=publicServiceSummary(p,{worldVersion:3591,processedMs:9,verifiedAtWorkstation:1});assert.equal(s.population.ageEvidence.archived,true);assert.equal(s.population.ageEvidence.notLiveClockReceipt,true);assert.equal(s.municipal.verifiedAtWorkstation,null);assert.equal(s.municipal.actualNpcOnDuty,null);assert.ok(!JSON.stringify(s).includes('secret'));
});
