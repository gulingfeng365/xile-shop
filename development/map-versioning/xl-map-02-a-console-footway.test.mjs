import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {manifest,base} from './xl-map-02-a-object-delta-fixture.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createSpatialReviewSource} from './xl-map-02-a-spatial-review.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const fixture=process.env.XL_MAP_A_B37_FOOTWAY_FIXTURE?JSON.parse(process.env.XL_MAP_A_B37_FOOTWAY_FIXTURE):null;
const root='YD-XL-XLC-YX',doorId='road-966293242',queryFor={world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest};
const hash=b=>createHash('sha256').update(b).digest('hex');
test('actual B37 original point/gap/subrun and blocked visual review through current A console exact door and layer pin',{skip:!fixture},async t=>{
 const require=createRequire(import.meta.url),{chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??chromium.executablePath();
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 assert.equal(fixture.archiveDigest,'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772');
 assert.equal(fixture.historicalArchiveDigest,'7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088');
 const files={'footway-evidence-http':'0f1334830e0eb38c6ba7aaac887d3c3c229104513cd1fd246619a96fe9414bee','footway-evidence-reader':'455867efc25bbfc9f6b3d76107dfe53ab8d270ba86c97cfaf4a65bf68e3c8d15','original-footway-run':'3bcab3236e8e1698f9f6b28a2c35ac18519d11c94c678fed88524bec49805d9d','access':'64fb3d32ad70cc30f492600eea3bb77a3b3587aba5ec67a5645abb64c590ffba'};
 for(const [file,expected] of Object.entries(files))assert.equal(hash(fs.readFileSync(path.join(fixture.bDirectory,'xl-map-02-b-'+file+'.mjs'))),expected);
 const loadB=n=>import(pathToFileURL(path.join(fixture.bDirectory,'xl-map-02-b-'+n+'.mjs')).href);
 const [{createAccessMap},{createOriginalFootwayRunReviewer},{createOriginalFootwayEvidenceReader},{createOriginalFootwayEvidenceHttpHandler}]=await Promise.all(['access','original-footway-run','footway-evidence-reader','footway-evidence-http'].map(loadB));
 const archive=openPublicRegistryArchive({directory:fixture.directory,expectedArchiveDigest:fixture.archiveDigest}),pin=archive.pin(),
   historical=openPublicRegistryArchive({directory:fixture.historicalDirectory,expectedArchiveDigest:fixture.historicalArchiveDigest}),oldPin=historical.pin();
 const reader=createMapManifestReader(manifest),index=reader.readMapManifest(queryFor),world=createAccessMap();
 const current={indexPin:index.pin,registryPin:pin,shardDigests:Object.fromEntries(index.shards.map(s=>[s.districtId,s.digest]))};
 const reviewer=createOriginalFootwayRunReviewer(world,{index,registry:archive,registryPin:pin,readCurrentPins:()=>current});
 const point=(mode,id)=>JSON.parse(fs.readFileSync(path.join(fixture.pointEvidence,mode==='near'?'':mode+'-48',id+'.json')));
 const continuity=(mode,id)=>JSON.parse(fs.readFileSync(path.join(fixture.continuityEvidence,mode,id+'.json')));
 const evidence=createOriginalFootwayEvidenceReader(world,{reviewer,index,registryPin:pin,readCurrentPins:()=>current,readPointEvidence:point,readContinuityEvidence:continuity});
 let bAllowed=true,aAllowed=true,forgeB=false,lookups=0;const bRecords=[];
 const bHttp=createOriginalFootwayEvidenceHttpHandler({query:q=>{lookups++;return evidence.query(q)},districtStatus:q=>{lookups++;return evidence.districtStatus(q)}},
   {authorize:request=>bAllowed&&request.headers.get('authorization')==='Bearer local-B37-original-owner',readCurrentSourcePin:id=>({...reviewer.sourcePin,shardDigest:current.shardDigests[id]})});
 const rootSource=archive.readObject({...pin,kind:'public-entrance',id:doorId});
 assert.equal(rootSource.recordDigest,'68761569be744b28a48dc109220d7030be15bb3f64b2be4dd64fda8971dd3505');
 const mapHttp=createShadowMapHttpHandler(manifest,{authorize:()=>true});
 const regs=new Map([['A32',archive],['A31',historical]]),regHttp=new Map([...regs].map(([k,r])=>[k,createPublicRegistryHttpHandler(r,{authorize:()=>true})]));
 const spatial=createSpatialReviewSource({readRegistry:s=>regs.get(s.version),readMapManifest:reader.readMapManifest,readMapShard:reader.readMapShard,authorize:()=>true});
 const controller=createCandidateConsole({currentVersion:'A32',versions:[
  {key:'A32',pin,baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:fixture.archiveDigest},
  {key:'A31',pin:oldPin,baseSnapshotDigest:base.snapshotDigest,registryArchiveDigest:fixture.historicalArchiveDigest}],
  call:(k,q)=>(q.path.startsWith('/shadow-map/')?mapHttp:regHttp.get(k))(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
  readMapHttp:(_,request)=>mapHttp(request),readLayerSourcePin:({version,registryArchiveDigest})=>({archiveDigest:registryArchiveDigest,registryPin:regs.get(version).pin(),baseObjectSnapshotDigest:base.snapshotDigest}),
  readFootwayHttp:async(k,request)=>{
   const headers=new Headers(request.headers);headers.set('authorization','Bearer local-B37-original-owner');
   const r=await bHttp(new Request(request,{headers}));bRecords.push({version:k,conditional:request.headers.has('if-none-match'),status:r.status});if(forgeB&&r.status===200){const v=await r.json();v.path=[[0,0]];return new Response(JSON.stringify(v),{status:200,headers:r.headers})}return r
  },authorizeOwner:(action)=>action!=='footway-source'||aAllowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,spatialReview:spatial});
 const web=await startCandidateConsoleWeb({controller,authorize:()=>true});
 const headers={authorization:'Bearer '+web.token};
 const scope=async()=>{const r=await fetch(web.origin+'/api/shard-source-pin',{headers});assert.equal(r.status,200);return r.json()};
 const rawPath=(s,over={})=>'/shadow-footway-evidence/door?'+new URLSearchParams({accessEpoch:s.accessEpoch,layerPinDigest:s.layerPin.layerPinDigest,districtId:root,mode:'vertical',sourceRevision:s.pin.sourceRevision,manifestDigest:s.pin.manifestDigest,registryDigest:s.layerPin.source.registryDigest,shardDigest:current.shardDigests[root],id:doorId,axis:'vertical',side:'-1',runFrom:'504',runTo:'528',...over});
 let browser;
 try{
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const width of (process.env.XL_MAP_A_FOOTWAY_WIDTH?[Number(process.env.XL_MAP_A_FOOTWAY_WIDTH)]:[390,320])){
   bAllowed=true;aAllowed=true;bRecords.length=0;
   const context=await browser.newContext({viewport:{width,height:850},isMobile:true,hasTouch:true,deviceScaleFactor:1}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(web.origin);await p.locator('#token').fill(web.token);
   const done=async id=>{await p.locator('#'+id).tap();await p.waitForFunction(id=>['完成：'+id,'拒绝 / 未完成：'].some(x=>document.querySelector('#status').textContent.startsWith(x)),id);assert.equal(await p.locator('#status').textContent(),'完成：'+id)};
   await done('connect');await p.locator('#version').selectOption('A32');await done('versionSelect');
   await p.locator('#districtFilter').fill(root);await p.locator('#district').selectOption(root);await done('districtSelect');await done('shardLoad');
   await p.locator('#spatialKind').selectOption('public-entrance');await p.locator('#spatialLimit').fill('100');await done('spatialLoad');
   await p.locator('#spatialFilter').fill(doorId);assert.equal(await p.locator('#spatialChoose').isDisabled(),true);
   await done('spatialNext');assert.equal(await p.locator('#spatialChoose').isDisabled(),true);await done('spatialNext');
   assert.equal(await p.locator('#spatialChoice').inputValue(),doorId);await done('spatialChoose');await done('footwayUseSelected');
   assert.equal(await p.locator('#footwayDoor').inputValue(),doorId);
   await p.locator('#footwayMode').selectOption('vertical');await done('footwayDistrict');
   assert.match(await p.locator('#footwayStatus').textContent(),/unverified/);
   await p.locator('#footwayAxis').selectOption('vertical');await p.locator('#footwaySide').selectOption('-1');
   await p.locator('#footwayFrom').fill('504');await p.locator('#footwayTo').fill('528');await done('footwayRead');
   assert.match(await p.locator('#footwayPoint').textContent(),/已核原静态单点/);
   assert.match(await p.locator('#footwayRun').textContent(),/未知/);assert.match(await p.locator('#footwayGap').textContent(),/旧完整区间未知/);
   assert.match(await p.locator('#footwayVisual').textContent(),/候选标线阻塞；非导航/);
   assert.equal(JSON.parse(await p.locator('#footwayDetail').textContent()).path,null);
   const last=bRecords.at(-1);assert.equal(last.status,200);assert.equal(last.conditional,false);await done('footwayRead');assert.equal(bRecords.at(-1).status,304);assert.equal(bRecords.at(-1).conditional,true);
   await p.locator('#footwayMode').selectOption('surviving-subrun');await p.locator('#footwayFrom').fill('512');await done('footwayRead');
   assert.match(await p.locator('#footwayRun').textContent(),/512–528/);assert.match(await p.locator('#footwayGap').textContent(),/旧完整区间未知/);assert.match(await p.locator('#footwayVisual').textContent(),/非导航/);
   const selected=await scope(),beforeB=bRecords.length,beforeLookups=lookups;
   const oldResult=await fetch(web.origin+rawPath(selected),{headers});assert.equal(oldResult.status,200);const oldTag=oldResult.headers.get('etag'),oldBody=await oldResult.json();assert.equal(oldBody.runEvidence,null);assert.equal(oldBody.path,null);
   assert.equal((await fetch(web.origin+rawPath(selected,{id:'fake-original-door'}),{headers})).status,422);assert.equal(bRecords.length,beforeB+1);assert.equal(lookups,beforeLookups+1);
   assert.equal((await fetch(web.origin+rawPath(selected,{districtId:'YD-QL-01-D01'}),{headers})).status,422);assert.equal(bRecords.length,beforeB+1);
   aAllowed=false;assert.equal((await fetch(web.origin+rawPath(selected),{headers:{...headers,'if-none-match':oldTag}})).status,422);assert.equal(lookups,beforeLookups+1);aAllowed=true;
   forgeB=true;const forged=await fetch(web.origin+rawPath(selected),{headers});assert.equal(forged.status,422);assert.equal(forged.headers.get('etag'),null);forgeB=false;
   bAllowed=false;await p.locator('#footwayRead').tap();await p.waitForFunction(()=>document.querySelector('#footwayStatus').textContent.includes('拒绝'));
   assert.match(await p.locator('#footwayRun').textContent(),/未知/);assert.equal(bRecords.at(-1).status,403);bAllowed=true;
   // Reopening same source geometry produces distinct layer access scope.
   await p.locator('#shardClear').tap();await p.waitForFunction(async()=>!(await fetch('/api/shard-source-pin',{headers:{authorization:'Bearer '+document.querySelector('#token').value}})).ok);
   await done('shardLoad');const reopened=await scope();assert.notEqual(reopened.accessEpoch,selected.accessEpoch);
   const count=bRecords.length;assert.equal((await fetch(web.origin+rawPath(selected),{headers:{...headers,'if-none-match':oldTag}})).status,422);assert.equal(bRecords.length,count);
   const fresh=await fetch(web.origin+rawPath(reopened),{headers:{...headers,'if-none-match':oldTag}});assert.equal(fresh.status,200);assert.notEqual(fresh.headers.get('etag'),oldTag);assert.equal(bRecords.at(-1).conditional,false);
   await p.locator('#version').selectOption('A31');await done('versionSelect');assert.equal(await p.locator('#footwayDoor').inputValue(),'');assert.equal(await p.locator('#footwayDetail').textContent(),'');
   await p.locator('#districtFilter').fill(root);await p.locator('#district').selectOption(root);await done('districtSelect');await done('shardLoad');const historicalScope=await scope();
   const readsBefore=lookups;const wrongOwner=await fetch(web.origin+rawPath(historicalScope),{headers});assert.equal(wrongOwner.status,409);assert.equal(lookups,readsBefore);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(errors,[]);await context.close();
  }
  console.log(JSON.stringify({B37:'828fc5c650c92d7bf040e2a670cea7b6924cf26e',doorId,sourcePin:{...reviewer.sourcePin,shardDigest:current.shardDigests[root]},actualPoint:true,originalFullRunUnknown:true,survivingRun:[512,528],visualBlocked:true,navigation:false}));
 }finally{await browser?.close();await web.close()}
});
