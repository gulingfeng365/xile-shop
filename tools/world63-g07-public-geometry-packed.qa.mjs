// Real R850 packed public owner + compact G07 module, isolated synthetic DB only.
// The original exact source files must be provided in G07_PACKED_DIR. Never
// export the downloaded official runtime from this fixture to Git.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {performance} from 'node:perf_hooks';
import {composePackedPublicGeometryOwners,packedGeometryRuntimeName,packedGeometryPanelPath} from './compose-world63-g07-public-geometry-packed.mjs';
import {buildPackedPublicGeometry} from './build-world63-g07-public-geometry-packed.mjs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';import {readAuthority} from '../development/society/authority-read.mjs';
import {schools} from '../site/city2d-schools.js';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
const dir=process.env.G07_PACKED_DIR;if(!dir)throw Error('exact isolated G07_PACKED_DIR is required');
const runtime=readFileSync(resolve(dir,'original-runtime.mjs'),'utf8'),panel=readFileSync(resolve(dir,'original-panel.js'),'utf8');
const composition=composePackedPublicGeometryOwners(runtime,panel);
const esbuild=await import(pathToFileURL(process.env.XILE_ESBUILD_JS).href),built=await buildPackedPublicGeometry(esbuild);
writeFileSync(resolve(dir,packedGeometryRuntimeName),built.artifact);
writeFileSync(resolve(dir,'candidate-runtime.mjs'),composition.runtime);
writeFileSync(resolve(dir,'candidate-panel.mjs'),composition.panel);
writeFileSync(resolve(dir,packedGeometryPanelPath.slice(1)),read('site/city2d-g07-public-geometry-panel.js'));
writeFileSync(resolve(dir,'g07-packed-owner-delta.json'),JSON.stringify(composition.proof,null,2)+'\n');
writeFileSync(resolve(dir,'g07-artifact-proof.json'),JSON.stringify(built.proof,null,2)+'\n');
const original=await import(pathToFileURL(resolve(dir,'original-runtime.mjs')).href),candidate=await import(pathToFileURL(resolve(dir,'candidate-runtime.mjs')).href);
const index=JSON.parse(read('site/city2d-g07-public-assets/index.json')),archive=index.shards.flatMap(x=>JSON.parse(read('site/city2d-g07-public-assets/'+x.path)));
const api='/api/world/world63/society',epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000;
test('actual packed runtime preserved, signed native city catalogue and no SQLite write',async t=>{
 const env=sandbox(),raw=env.db,db=env.XILE_DB,resident=await guest(raw),clerk=await guest(raw);t.after(()=>raw.close());
 const state=create(now);state.people[resident.id]={...newBlankPlayer(),cid:'PRIVATE_G07_PACKED_RESIDENT',generation:1};state.people[clerk.id]={...newBlankPlayer(),cid:'PRIVATE_G07_PACKED_CLERK',generation:1,firm:0,role:1,work:{done:false,offSite:false,last:now,elapsed:100}};state.firms[0].staff=[clerk.id];state.labour={};state.seeking={};raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);db.batch(writeState(db,state,7));
 raw.exec(read('development/society/world63-pop-formal-durable-candidate.sql')+read('development/society/world63-pop-formal-generated-admission-candidate.sql'));
 raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:resident.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
 const app=world63OwnerEntry({}),base='https://g07-packed-fixture.invalid',headers={'X-Xile-Map-Mode':'national-63',Origin:base,'Content-Type':'application/json',Cookie:'__Host-xile_session='+resident.token};
 const ask=(path,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})}),env);
 const ok=async(path,body)=>{const r=await ask(path,body),s=await r.text();assert.equal(r.status,200,s.slice(0,500));return JSON.parse(s)};
 const me=await ok(api);await ok(api+'/presence',{room:'district-0-0:1',x:420,y:250});await ok(api,{type:'works',op:'municipal-submit',city:0,kind:'identity-copy',scope:me.visualReturnScope,request:'g07-packed-apply'});const primary=schools.find(x=>x.city===0&&x.stage===0);await ok(api,{type:'school',op:'enroll',person:'self',target:primary.index,request:'g07-packed-enroll'});
 const before=raw.prepare('SELECT total_changes() n').get().n;
 const signed=async(mod,city,{suffix='',cookie=true,method='GET'}={})=>{const path=api+'?feed=occupation-public-services&city='+city+suffix,req=new Request(base+path,{method,headers:cookie?headers:{'X-Xile-Map-Mode':'national-63'}});if(req.method!=='GET')return new Response('method',{status:405});const uid=await authorizeWorld63(req,env);if(typeof uid!=='string')return uid;const scope=await readAuthority(env,uid);return mod.readAuthorizedFormalPublicServices(env,uid,scope,new URL(req.url));};
 assert.equal((await signed(candidate,0,{cookie:false})).status,401);
 assert.equal((await signed(candidate,0,{suffix:'&city=1'})).status,400);
 assert.equal((await signed(candidate,0,{suffix:'&uid='+clerk.id})).status,400);
 assert.equal((await signed(candidate,0,{method:'POST'})).status,405);
 let verified=0,expected=0,floors=0,archiveMissing=[],cityTimes=[],baselineTimes=[],city0;
 for(let city=0;city<63;city++){
  const start=performance.now(),r=await signed(candidate,city);cityTimes.push(performance.now()-start);assert.equal(r.status,200,await r.clone().text());
  const body=await r.text();assert.match(r.headers.get('cache-control'),/private, no-store/);
  assert.ok(!body.includes(resident.id)&&!body.includes(clerk.id)&&!body.includes('PRIVATE_G07')&&!body.includes('employerId')&&!body.includes('siteId'));
  const summary=JSON.parse(body).publicServices,{facilityGeometry:g,...oldFields}=summary;
  assert.ok(g,'new optional catalogue missing in city '+city);
  const thisArchive=archive.filter(f=>f.city===city),actualIds=new Set(g.facilities.map(f=>f.id));
  assert.equal(g.city,city);assert.equal(g.mappedArchiveFacilities,thisArchive.length);assert.equal(g.currentVerifiedFacilities,g.facilities.length);assert.equal(g.unverifiedArchiveFacilities,thisArchive.length-g.facilities.length);
  assert.equal(g.staffing,null);assert.equal(g.operatingHours,null);assert.equal(g.effectiveCapacity,null);assert.equal(g.actualTransportCoverage,null);assert.equal(g.writes,0);assert.equal(g.authorizesEmployment,false);assert.equal(g.authorizesDispatch,false);assert.equal(g.authorizesPay,false);
  expected+=thisArchive.length;verified+=actualIds.size;floors+=g.facilities.reduce((n,f)=>n+f.floors.length,0);archiveMissing.push(...thisArchive.filter(f=>!actualIds.has(f.id)));
  if(city===0||city===1||city===62){const bstart=performance.now(),old=await signed(original,city);baselineTimes.push({city,ms:performance.now()-bstart});assert.equal(old.status,200,await old.clone().text());assert.deepEqual(oldFields,(await old.json()).publicServices,'existing packed fields changed city '+city);}
  if(city===0){city0=summary;assert.equal(summary.municipal.actualPendingPlayerCaseRecords,1);assert.equal(summary.education.actualExistingSchoolingRecords.playerSelf,1);assert.equal(summary.municipal.actualNpcOnDuty,null);}
 }
 assert.equal(expected,1387);assert.ok(verified>0);assert.equal(raw.prepare('SELECT total_changes() n').get().n,before);
 const binding=original.entryEmployerMapBindings(),map=binding.expand(binding.region(binding.simulate(0)),0,()=>{});
 const missing=archiveMissing.map(row=>({id:row.id,city:row.city,floors:row.floors.map(f=>{const actual=binding.workplaceSpace(map,row.id,f.floor);return {floor:f.floor,expectedWork:f.workstations,expectedVisitor:f.visitorPositions,actualWork:actual?.stations.filter(s=>s.roles.length>0).length??null,actualVisitor:actual?.stations.filter(s=>s.kind==='visitor').length??null,doorMatches:JSON.stringify(actual?.entrance?.position)===JSON.stringify(row.door),approachMatches:JSON.stringify(actual?.entrance?.approach)===JSON.stringify(row.approach)}})}));
 // No new module present: the already-authenticated old result remains valid,
 // new optional field is null; no whole-feed failure on missing directory.
 const absent=resolve(dir,'missing-geometry-test');mkdirSync(absent,{recursive:true});writeFileSync(resolve(absent,'candidate-runtime.mjs'),composition.runtime);const fallback=await import(pathToFileURL(resolve(absent,'candidate-runtime.mjs')).href);
 const absentResponse=await signed(fallback,0);assert.equal(absentResponse.status,200);const absentResult=(await absentResponse.json()).publicServices;assert.equal(absentResult.facilityGeometry,null);const {facilityGeometry:_,...old}=absentResult,{facilityGeometry:__,...expectedOld}=city0;assert.deepEqual(old,expectedOld);
 assert.equal(raw.prepare('SELECT total_changes() n').get().n,before);
 const sorted=cityTimes.slice().sort((a,b)=>a-b),proof={actualRuntime:hash(runtime),candidateRuntime:hash(composition.runtime),actualPanel:hash(panel),candidatePanel:hash(composition.panel),newModule:built.proof,negativeHTTP:[401,400,400,405],existingFormalFieldsIdenticalCities:[0,1,62],verified,expected,floors,archiveMissing:missing,catalogueComplete:verified===expected,zeroDatabaseChanges:true,missingModuleFallbackPreservesOld:true,city0:city0.facilityGeometry.currentVerifiedFacilities,baselineTimes,medianMs:sorted[31],p95Ms:sorted[Math.ceil(63*.95)-1],maxMs:sorted.at(-1),notWorkerCapacity:true};
 writeFileSync(resolve(dir,'g07-packed-native-proof.json'),JSON.stringify(proof,null,2)+'\n');t.diagnostic(JSON.stringify({...proof,archiveMissing:missing.slice(0,10),archiveMissingCount:missing.length,newModule:{...built.proof,states:undefined}}));
});
test('real existing panel source is preserved and new independent renderer receives exact packet only',async()=>{
 assert.match(composition.panel,/renderUtilityPlanning\(d,body,r,city\)/);assert.match(composition.panel,/appendPublicFacilityGeometryPanel\(body,r.facilityGeometry,r\)/);
 assert.ok(composition.proof.panel.reverseExact&&composition.proof.runtime.reverseExact);
 assert.throws(()=>composePackedPublicGeometryOwners(runtime+'\n',panel),/packed owner hash mismatch/);
 const {mountPublicServicePanel}=await import(pathToFileURL(resolve(dir,'candidate-panel.mjs')).href);assert.equal(typeof mountPublicServicePanel,'function');
});
