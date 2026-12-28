// Isolated real signed GET + real Chromium on composed source; no production.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {composePublicFacilityGeometryHooks,geometryHookPaths} from './compose-world63-g07-public-geometry-hooks.mjs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {readAuthority} from '../development/society/authority-read.mjs';
import {schools} from '../site/city2d-schools.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(resolve(root,p),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const api='/api/world/world63/society',epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000;
test('R850 exact source hook bundle, existing authenticated owner SQLite and actual Chromium directory',async t=>{
 const source=Object.fromEntries(geometryHookPaths.map(p=>[p,read(p)]));
 const hook=composePublicFacilityGeometryHooks(source),paths=new Map(Object.entries(hook.sources).map(([p,s])=>[resolve(root,p),s]));
 const esbuild=await import(pathToFileURL(process.env.XILE_ESBUILD_JS).href);assert.equal(esbuild.version,'0.25.12');
 const options={entryPoints:[resolve(root,'development/society/world63-formal-public-service-feed.mjs')],absWorkingDir:root,bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'},write:false,logLevel:'silent'};
 // Current source has cache queries longer than Linux NAME_MAX. Preserve
 // esbuild's separate module suffix identity without filesystem lookup of
 // the query string as a path. Same resolver for baseline and candidate.
 const queryResolver={name:'g07-build-cache-query-path',setup(build){
  build.onResolve({filter:/^\.\.?\/[^?]+\?v=/},args=>{
   const i=args.path.indexOf('?'),path=resolve(args.resolveDir,args.path.slice(0,i));
   if(!path.startsWith(root))throw Error('cache query path left source root');
   return {path,suffix:args.path.slice(i)};
  });
 }};
 const original=(await esbuild.build({...options,plugins:[queryResolver]})).outputFiles[0].text;
 const composed=(await esbuild.build({...options,plugins:[queryResolver,{name:'g07-exact-source-hook',setup(build){build.onLoad({filter:/\.(?:mjs|js)$/},args=>paths.has(args.path)?{contents:paths.get(args.path),loader:'js',resolveDir:dirname(args.path)}:undefined)}}]})).outputFiles[0].text;
 assert.notEqual(sha(original),sha(composed));
 const {readAuthorizedFormalPublicServices}=await import('data:text/javascript;base64,'+Buffer.from(composed).toString('base64'));
 const {readAuthorizedFormalPublicServices:oldRead}=await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'));
 const env=sandbox(),raw=env.db,db=env.XILE_DB,resident=await guest(raw),clerk=await guest(raw);t.after(()=>raw.close());
 const state=create(now);state.people[resident.id]={...newBlankPlayer(),cid:'PRIVATE_G07_RESIDENT',generation:1};state.people[clerk.id]={...newBlankPlayer(),cid:'PRIVATE_G07_CLERK',generation:1,firm:0,role:1,work:{done:false,offSite:false,last:now,elapsed:100}};state.firms[0].staff=[clerk.id];
 state.labour={};state.seeking={};raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);db.batch(writeState(db,state,7));
 raw.exec(read('development/society/world63-pop-formal-durable-candidate.sql')+read('development/society/world63-pop-formal-generated-admission-candidate.sql'));
 raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:resident.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
 const app=world63OwnerEntry({}),base='https://g07-fixture.invalid';
 const headers={'X-Xile-Map-Mode':'national-63',Origin:base,'Content-Type':'application/json',Cookie:'__Host-xile_session='+resident.token};
 const ask=(path,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})}),env);
 const ok=async(path,body)=>{const r=await ask(path,body),s=await r.text();assert.equal(r.status,200,s.slice(0,500));return JSON.parse(s)};
 const me=await ok(api);await ok(api+'/presence',{room:'district-0-0:1',x:420,y:250});await ok(api,{type:'works',op:'municipal-submit',city:0,kind:'identity-copy',scope:me.visualReturnScope,request:'g07-source-apply'});
 const primary=schools.find(x=>x.city===0&&x.stage===0);await ok(api,{type:'school',op:'enroll',person:'self',target:primary.index,request:'g07-source-enroll'});
 const before=raw.prepare('SELECT total_changes() n').get().n,elapsed=[];
 const handle=async req=>{if(req.method!=='GET')return new Response('method',{status:405});const u=await authorizeWorld63(req,env);if(typeof u!=='string')return u;const a=await readAuthority(env,u);const start=performance.now(),r=await readAuthorizedFormalPublicServices(env,u,a,new URL(req.url));elapsed.push(performance.now()-start);return r;};
 const path=api+'?feed=occupation-public-services&city=0';
 const initialRequest=new Request(base+path,{headers}),baselineUid=await authorizeWorld63(initialRequest,env);assert.equal(baselineUid,resident.id);
 const baselineScope=await readAuthority(env,baselineUid),baselineStart=performance.now();
 const baselineResponse=await oldRead(env,baselineUid,baselineScope,new URL(initialRequest.url)),baselineReadMs=performance.now()-baselineStart;
 assert.equal(baselineResponse.status,200);const baselineSummary=(await baselineResponse.json()).publicServices;
 const get=(suffix='',cookie=true,method='GET')=>handle(new Request(base+path+suffix,{method,headers:cookie?headers:{'X-Xile-Map-Mode':'national-63'}}));
 assert.equal((await get('',false)).status,401);assert.equal((await get('&city=1')).status,400);assert.equal((await get('&uid='+clerk.id)).status,400);assert.equal((await get('',true,'POST')).status,405);
 const r=await get();assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/private, no-store/);const body=await r.text();
 assert.ok(!body.includes(resident.id)&&!body.includes(clerk.id)&&!body.includes('PRIVATE_G07')&&!body.includes('employerId')&&!body.includes('siteId'));
 const summary=JSON.parse(body).publicServices,{facilityGeometry:g,...oldFields}=summary;
 assert.deepEqual(oldFields,baselineSummary,'existing read-only formal service fields must be identical');
 assert.equal(summary.municipal.actualPendingPlayerCaseRecords,1);assert.equal(summary.education.actualExistingSchoolingRecords.playerSelf,1);assert.equal(summary.municipal.actualNpcOnDuty,null);
 assert.ok(g);assert.equal(g.currentVerifiedFacilities,g.mappedArchiveFacilities);assert.equal(g.unverifiedArchiveFacilities,0);assert.equal(g.facilities.filter(f=>f.kind==='hospital').length,1);assert.equal(g.staffing,null);assert.equal(g.effectiveCapacity,null);
 assert.equal(g.facilities.find(f=>f.id==='road-964043736').floors[0].workstations,2);
 assert.equal(raw.prepare('SELECT total_changes() n').get().n,before);
 const baseEvidence={sourceHookProof:hook.proof,sourceBundleOriginal:{sha:sha(original),rawBytes:Buffer.byteLength(original),gzipBytes:gzipSync(original).length},sourceBundleComposed:{sha:sha(composed),rawBytes:Buffer.byteLength(composed),gzipBytes:gzipSync(composed).length},negativeHTTP:[401,400,400,405],databaseChanges:0,existingFormalFieldsIdentical:true,baselineReadMs,catalogCity0:g.currentVerifiedFacilities,actualServiceCapacity:null,notOfficialArtifactOrAcceptance:true};
 t.diagnostic(JSON.stringify({...baseEvidence,backendSignedRead:true,elapsedMs:elapsed,chromiumPending:process.env.G07_BACKEND_ONLY==='1'}));
 if(process.env.G07_BACKEND_ONLY==='1'){t.diagnostic('Explicit backend-only run; Chromium not performed.');return;}
 const ui=hook.sources['site/city2d-public-service-panel.js'],newPanel=read('site/city2d-g07-public-geometry-panel.js');
 let gets=0;const marks=[];
 const server=createServer(async(req,res)=>{try{
  const url='http://127.0.0.1:'+server.address().port+req.url;
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html','Set-Cookie':'__Host-xile_session='+resident.token+'; Secure; HttpOnly; Path=/; SameSite=Lax'});res.end('<meta name="viewport" content="width=device-width, initial-scale=1"><main id="host"></main><script type="module">import {mountPublicServicePanel} from "/panel.js";mountPublicServicePanel(document.querySelector("#host"))</script>');return;}
  if(req.url==='/panel.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(ui);return;}
  if(new URL(url).pathname==='/city2d-g07-public-geometry-panel.js'){res.writeHead(200,{'Content-Type':'text/javascript'});res.end(newPanel);return;}
  if(req.url.startsWith(api+'?')){gets++;const rr=await handle(new Request(url,{headers:req.headers}));marks.push(rr.status);res.writeHead(rr.status,Object.fromEntries(rr.headers));res.end(await rr.text());return;}
  res.writeHead(404);res.end();
 }catch{res.writeHead(500);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const py=`from playwright.sync_api import sync_playwright, expect
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width,touch in [(1280,False),(320,True),(390,True)]:
  c=b.new_context(viewport={'width':width,'height':844},has_touch=touch,is_mobile=touch)
  page=c.new_page();errors=[];page.on('pageerror',lambda error: errors.append(str(error)))
  page.goto(os.environ['G07_FEED_URL'])
  s=page.locator('summary').first
  s.tap() if touch else s.click()
  expect(page.get_by_text('待审核正式玩家办件记录：1')).to_be_visible(timeout=30000)
  panel=page.locator('[data-public-facility-geometry]')
  panel.locator('summary').first.click()
  expect(panel.get_by_text('当前核验的原目录建筑',exact=False)).to_be_visible(timeout=30000)
  panel.get_by_text('喜乐城中心医院 · 医院').click()
  expect(panel.get_by_text('实际营业、在岗和有效服务容量：未知，等待服务 owner。').first).to_be_visible()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.get_by_role('combobox',name='公共服务城市').select_option('1')
  expect(page.get_by_text('云埠市 · 正式世界版本',exact=False)).to_be_visible(timeout=30000)
  panel=page.locator('[data-public-facility-geometry]')
  panel.locator('summary').first.click()
  expect(panel.get_by_text('当前核验的原目录建筑',exact=False)).to_be_visible()
  assert not panel.get_by_text('喜乐城中心医院 · 医院').count()
  assert not errors,errors
  print(width,'actual signed read, geometry city switch, unknown and no overflow')
  c.close()
 b.close()`;
 let log='';const proc=spawn('python',['-c',py],{env:{...process.env,G07_FEED_URL:'http://127.0.0.1:'+server.address().port}});proc.stdout.on('data',x=>log+=x);proc.stderr.on('data',x=>log+=x);
 const exit=await new Promise((resolve,reject)=>{proc.on('exit',resolve);proc.on('error',reject)});assert.equal(exit,0,log);
 assert.equal(gets,6);assert.deepEqual(marks,Array(6).fill(200));assert.equal(raw.prepare('SELECT total_changes() n').get().n,before);
 t.diagnostic(log);t.diagnostic(JSON.stringify({...baseEvidence,authorizedBrowserGets:gets,elapsedMs:elapsed,chromiumPending:false}));
});
