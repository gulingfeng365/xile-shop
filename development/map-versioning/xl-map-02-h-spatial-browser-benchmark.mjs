// Independently measure the existing A candidate console in a real local Chromium.
// Same original public registry records, SVG geometry, browser and selected scenes;
// the two modes differ only in the A source reader (in-memory vs archive).
// This is not the normal game renderer, actual server load, Worker CPU or D1.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const digest=x=>createHash('sha256').update(x).digest('hex');
const percentile=(values,p)=>{const a=[...values].sort((x,y)=>x-y);return a.length?a[Math.ceil(a.length*p)-1]:null};
const stats=v=>({samples:v.length,valuesMs:[...v],p50Ms:percentile(v,.5),p95Ms:percentile(v,.95),maxMs:Math.max(...v)});
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=process.env.XL_MAP_A_DIR,archiveDir=process.env.XL_MAP_A_ARCHIVE_DIR,archiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST,executablePath=process.env.CHROMIUM_PATH;
const mode=process.argv[2];
if(!['memory','archive'].includes(mode)||!dir||!archiveDir||!/^[0-9a-f]{64}$/.test(archiveDigest??'')||!executablePath)throw Error('Usage: set XL_MAP_A_DIR/XL_MAP_A_ARCHIVE_DIR/XL_MAP_A_ARCHIVE_DIGEST/CHROMIUM_PATH; node benchmark.mjs memory|archive');
const root=resolve(dir,'../..'),load=p=>import(pathToFileURL(resolve(dir,p)).href);
const [M,AR,SR,MH,RH,C,W]=await Promise.all(['xl-map-02-a-manifest.mjs','xl-map-02-a-registry-archive.mjs','xl-map-02-a-spatial-review.mjs','xl-map-02-a-http.mjs','xl-map-02-a-registry-http.mjs','xl-map-02-a-console.mjs','xl-map-02-a-console-web.mjs'].map(load));
const baseline={release:'R850 original candidate benchmark',revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'};
function openArchive(){return AR.openPublicRegistryArchive({directory:archiveDir,expectedArchiveDigest:archiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024})}
let registry,manifest;const init=performance.now();
if(mode==='memory'){
 const b=await load('xl-map-02-a-registry-archive-build.mjs');({registry,manifest}=b.buildSourcePublicRegistry());
}else{
 const read=name=>JSON.parse(readFileSync(join(root,'design/world',name),'utf8'));
 const {ruralDistrictShards}=await import(pathToFileURL(join(root,'site/city2d-rural-shard-index.js')).href);
 manifest=M.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:baseline.revision});registry=openArchive();
}
const initMs=performance.now()-init,initialRss=process.memoryUsage().rss,pin=registry.pin();
assert.deepEqual(pin,openArchive().pin());assert.equal(registry.summary(pin).objectCount,22654);
// Locate the same exact source object and page without inferring a land parcel
// or route. The archive reader is reopened before each timed browser context,
// so discovery does not prewarm its bounded blob cache.
function scene(kind,id){
 const object=registry.readObject({...pin,kind,id});assert.ok(object,`missing actual original ${kind} ${id}`);
 const districtId=[...object.districtIds].sort()[0];let offset=0;let found=false;
 do{const p=registry.readDistrict({...pin,districtId,kind,offset,limit:100});assert(p);if(p.records.some(r=>r.id===id)){found=true;break}offset=p.nextOffset}while(offset!==null);
 assert(found);return {kind,id,districtId,offset,expectedRecordDigest:object.recordDigest};
}
const scenarios=[scene('development-site','road-1041035586'),scene('road-segment','T0149')];
const initialCpu=process.resourceUsage(),results=[];
const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-precise-memory-info']});
try{
 for(const viewport of [{width:1100,height:850},{width:390,height:850}])for(const s of scenarios){
  const reader=mode==='archive'?openArchive():registry, maps=M.createMapManifestReader(manifest),authorize=()=>true;
  const spatial=SR.createSpatialReviewSource({readRegistry:()=>reader,readMapManifest:maps.readMapManifest,readMapShard:maps.readMapShard,authorize,readIntegrationBaseline:()=>baseline});
  const mapHandler=MH.createShadowMapHttpHandler(manifest,{authorize}),regHandler=RH.createPublicRegistryHttpHandler(reader,{authorize});
  const controller=C.createCandidateConsole({currentVersion:'original',versions:[{key:'original',pin,baseSnapshotDigest:'a'.repeat(64)}],call:(_,q)=>(q.path.startsWith('/shadow-map/')?mapHandler:regHandler)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),authorizeOwner:authorize,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,spatialReview:spatial});
  const web=await W.startCandidateConsoleWeb({controller,authorize}),page=await browser.newPage({viewport});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));let apiCount=0;page.on('response',r=>{if(new URL(r.url()).pathname==='/api/command')apiCount++});
  await page.addInitScript(()=>{window.hFrames=[];let last;requestAnimationFrame(function frame(t){if(last!==undefined)window.hFrames.push(t-last);last=t;requestAnimationFrame(frame)})});
  const paint=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const action=async(id,api)=>{
   const start=performance.now();let resp=null;
   if(api){[resp]=await Promise.all([page.waitForResponse(r=>{if(new URL(r.url()).pathname!=='/api/command')return false;try{return JSON.parse(r.request().postData()).command.action===api}catch{return false}}),page.locator('#'+id).click()]);assert.equal(resp.status(),200)}
   else await page.locator('#'+id).click();
   await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id);await paint();
   const ms=performance.now()-start,body=resp?await resp.body():null;
   return {ms,bytes:body?.length??0,digest:body?digest(body):null};
  };
  const raster=()=>page.locator('#spatialGraph').evaluate(e=>({svg:e.outerHTML,features:e.querySelectorAll('.spatial-feature').length}));
  try{
   const start=performance.now();await page.goto(web.origin);await paint();const initialDocumentMs=performance.now()-start;
   await page.locator('#token').fill(web.token);const connect=await action('connect'),index=await action('spatialIndex','spatialIndex');
   await page.locator('#districtFilter').fill(s.districtId);await page.locator('#district').selectOption(s.districtId);await action('districtSelect','selectDistrict');
   await page.locator('#spatialKind').selectOption(s.kind);await page.locator('#spatialLimit').fill('100');
   const readPage=async()=>{let a=await action('spatialLoad','spatialDistrict');for(let i=0;i<s.offset;i+=100)a=await action('spatialNext','spatialDistrict');return a};
   const cold=await readPage(),first=await raster();assert(first.features>0);const svgDigest=digest(first.svg);
   const node=page.locator('#spatialGraph [data-object-id="'+s.id+'"]');assert.equal(await node.count(),1);
   const warm=[],zoom=[],reset=[];await page.evaluate(()=>{window.hFrames=[]});
   for(let i=0;i<8;i++){
    const a=await readPage(),r=await raster();assert.equal(a.digest,cold.digest);assert.equal(digest(r.svg),svgDigest);warm.push(a.ms);
    await node.focus();await page.keyboard.press('Enter');const selected=JSON.parse(await page.locator('#spatialObject').textContent());assert.equal(selected.id,s.id);
    const baseBox=await page.locator('#spatialGraph').getAttribute('viewBox');zoom.push((await action('spatialZoomObject')).ms);assert.notEqual(await page.locator('#spatialGraph').getAttribute('viewBox'),baseBox);
    reset.push((await action('spatialReset')).ms);assert.equal(await page.locator('#spatialGraph').getAttribute('viewBox'),baseBox);
   }
   const cadence=await page.evaluate(()=>({frames:window.hFrames,heapBytes:performance.memory?.usedJSHeapSize??null,overflow:document.documentElement.scrollWidth>innerWidth+1}));
   assert(!cadence.overflow);assert.deepEqual(errors,[]);
   results.push({viewport,...s,initialDocumentMs,connectMs:connect.ms,indexMs:index.ms,coldPageMs:cold.ms,warmClickToPaint:stats(warm),zoomClickToPaint:stats(zoom),resetClickToPaint:stats(reset),scriptedSequenceRafIntervals:stats(cadence.frames),browserJsHeapBytes:cadence.heapBytes,apiCount,sourcePageBytes:cold.bytes,sourcePageDigest:cold.digest,svgDigest,features:first.features,nodeRss:process.memoryUsage().rss,archiveStats:reader.stats?.()??null});
  }finally{await page.close();await web.close()}
 }
}finally{await browser.close()}
const cpu=process.resourceUsage();
console.log(JSON.stringify({scope:'local-candidate-console-source-reader-benchmark-v1',mode,pin,objectCount:22654,baseline,archiveDigest,initMs,initialRss,nodeMaxRssBytes:cpu.maxRSS*1024,nodeCpuMsDuringBrowserPhase:(cpu.userCPUTime-initialCpu.userCPUTime+cpu.systemCPUTime-initialCpu.systemCPUTime)/1000,results,productionServerLoad:null,gameRendererFps:null,workerCpu:null,d1ReadsWrites:null,formalAuthorization:false}));
