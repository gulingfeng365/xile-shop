import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {createOriginalFootwayRunReviewer} from './xl-map-02-b-original-footway-run.mjs';
import {createOriginalFootwayEvidenceReader} from './xl-map-02-b-footway-evidence-reader.mjs';
import {createOriginalFootwayEvidenceHttpHandler} from './xl-map-02-b-footway-evidence-http.mjs';
const A=process.env.XL_MAP_A_DIR?pathToFileURL(process.env.XL_MAP_A_DIR+'/xl-map-02-a-manifest.mjs'):new URL('./xl-map-02-a-manifest.mjs',import.meta.url),loadA=x=>import(new URL('./'+x,A).href),load=x=>JSON.parse(readFileSync(new URL('./xl-map-02-b-'+x+'.json',import.meta.url))),directory=process.env.XL_MAP_A_NEW_ARCHIVE_DIR,archiveDigest=process.env.XL_MAP_A_NEW_ARCHIVE_DIGEST,pointDir=process.env.XL_MAP_B_FOOTWAY_POINT_EVIDENCE,contDir=process.env.XL_MAP_B_FOOTWAY_CONTINUITY_EVIDENCE,executablePath=process.env.XL_MAP_B_CHROMIUM,additionalDir=process.env.XL_MAP_B_ADDITIONAL_FOOTWAY_EVIDENCE;
const skip=!directory||!archiveDigest||!pointDir||!contDir||!existsSync(new URL('./xl-map-02-a-registry-archive.mjs',A));
const prefix='/shadow-footway-evidence/';
async function harness(){
 const [AF,AM,AA]=await Promise.all([loadA('xl-map-02-a-object-delta-fixture.mjs'),loadA('xl-map-02-a-manifest.mjs'),loadA('xl-map-02-a-registry-archive.mjs')]),w=createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),registry=AA.openPublicRegistryArchive({directory,expectedArchiveDigest:archiveDigest}),registryPin=registry.pin(),current={indexPin:index.pin,registryPin,shardDigests:Object.fromEntries(index.shards.map(s=>[s.districtId,s.digest]))};
 const state={now:current,allowBefore:true,allowAfter:true,staleAfter:false,allowedDistrict:null,phases:[],reads:0},reviewer=createOriginalFootwayRunReviewer(w,{index,registry,registryPin,readCurrentPins:()=>state.now}),point=(mode,id)=>JSON.parse(readFileSync(join(pointDir,mode==='near'?'':mode+'-48',id+'.json'))),continuity=(mode,id)=>JSON.parse(readFileSync(join(contDir,mode,id+'.json'))),reader=createOriginalFootwayEvidenceReader(w,{reviewer,index,registryPin,readCurrentPins:()=>state.now,readPointEvidence:point,readContinuityEvidence:continuity,...(additionalDir?{readAdditionalEvidence:id=>JSON.parse(readFileSync(join(additionalDir,id+'.json')))}:{})});
 const pin=id=>({...reviewer.sourcePin,shardDigest:current.shardDigests[id]}),handler=createOriginalFootwayEvidenceHttpHandler({query:q=>{state.reads++;return reader.query(q)},districtStatus:q=>{state.reads++;return reader.districtStatus(q)}},{authorize:(request,scope)=>{state.phases.push(scope.phase);if(scope.phase==='after-read'&&state.staleAfter){state.now={...current,shardDigests:{...current.shardDigests,[scope.districtId]:'stale'}};}return request.headers.get('authorization')==='Bearer local-source-test'&&(!state.allowedDistrict||scope.districtId===state.allowedDistrict)&&(scope.phase==='before-read'?state.allowBefore:state.allowAfter);},readCurrentSourcePin:id=>({...reviewer.sourcePin,shardDigest:state.now.shardDigests[id]})});
 const door=(q,mode)=>prefix+'door?'+new URLSearchParams({districtId:q.districtId,mode,id:q.id,axis:q.axis,side:String(q.side),runFrom:String(q.run[0]),runTo:String(q.run[1]),...pin(q.districtId)}),district=(districtId,mode)=>prefix+'district?'+new URLSearchParams({districtId,mode,...pin(districtId)}),g=load('native-footway-continuity-gaps').gaps[0],row=point('vertical',g.districtId),old=row.queries.find(v=>v.result.proofDigest===row.proof.proofDigest).query,sub=load('native-footway-gap-review-observation').rows.find(r=>r.id===old.id).subruns[0].query,normalRow=point('near',g.districtId),normal=normalRow.queries.find(v=>v.result.proofDigest===normalRow.proof.proofDigest).query,f=load('footway-run-f29-observation').rows;
 const additionalPaths={};if(additionalDir){const rr=JSON.parse(readFileSync(join(additionalDir,g.districtId+'.json'))),s=rr.results[0],q=s.attempts.find(a=>a.query?.requestDigest===s.selected.queryDigest).query;additionalPaths.additional=door(q,'additional-horizontal');additionalPaths.additionalUnknown=district('YD-BC-01-D02','additional-vertical');}
 const server=createServer(async(req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html; charset=utf-8');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Isolated original source evidence read</title><main><h1>原source只读证据</h1><p id="evidence">未知</p><p id="visual">非导航</p></main>');return;}const v=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));res.writeHead(v.status,Object.fromEntries(v.headers));res.end(await v.text());});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const base='http://127.0.0.1:'+server.address().port;
 return {base,server,state,current,paths:{old:door(old,'vertical'),sub:door(sub,'surviving-subrun'),normal:door(normal,'near'),district:district(g.districtId,'vertical'),f0:door(f[0].query,'F29'),f2:door(f[2].query,'F29'),...additionalPaths},old,normal};
}
const auth={authorization:'Bearer local-source-test'},close=s=>new Promise(resolve=>s.close(resolve));
test('HTTP refuses absent current source and authorization owner',()=>assert.throws(()=>createOriginalFootwayEvidenceHttpHandler({},{}),/Explicit original evidence owner/));
test('real loopback HTTP existing original proof, visual blocked, permission before/after 304 and stale or forged requests',{skip},async()=>{
 const h=await harness(),{state,paths,base}=h,request=(path,opts={})=>fetch(base+path,{...opts,headers:{...auth,...opts.headers}});
 try {
  const start=state.reads;assert.equal((await fetch(base+paths.normal)).status,403);assert.equal(state.reads,start);
  const nr=await request(paths.normal),n=await nr.json(),etag=nr.headers.get('etag');assert.equal(nr.status,200);assert(n.runEvidence);assert.equal(n.path,null);assert.equal(n.actualAccessPermission,null);assert.equal(nr.headers.get('vary'),'Authorization');
  const cached=await request(paths.normal,{headers:{'if-none-match':etag}});assert.equal(cached.status,304);assert.equal(await cached.text(),'');
  state.allowAfter=false;assert.equal((await request(paths.normal,{headers:{'if-none-match':etag}})).status,403);state.allowAfter=true;
  state.allowBefore=false;assert.equal((await request(paths.normal,{headers:{'if-none-match':etag}})).status,403);state.allowBefore=true;
  state.staleAfter=true;assert.equal((await request(paths.normal,{headers:{'if-none-match':etag}})).status,409);state.staleAfter=false;state.now=h.current;
  const old=await (await request(paths.old)).json(),sub=await (await request(paths.sub)).json();assert.equal(old.runEvidence,null);assert(old.pointEvidence);assert(old.oldFullRunUnknown);assert.equal(old.visualReview.navigationEligible,false);assert(sub.runEvidence);assert.deepEqual(sub.runEvidence.run,[512,528]);assert.equal(sub.visualReview.activationEligible,false);
  const d=await (await request(paths.district)).json();assert.equal(d.originalSourceReceiptSummaryOnly,true);assert.equal(d.status,'unverified');
  assert((await (await request(paths.f0)).json()).runEvidence);assert.equal((await (await request(paths.f2)).json()).pointEvidence,null);
  const bad=new URL(base+paths.normal);bad.searchParams.set('id','wrong-source-door');assert.equal((await request(bad.pathname+bad.search)).status,404);bad.searchParams.set('registryDigest','0'.repeat(64));assert.equal((await request(bad.pathname+bad.search)).status,409);
  assert.equal((await request(paths.normal+'&path=1,2')).status,400);assert.equal((await request(paths.normal+'&districtId=YD-XL')).status,400);assert.equal((await request(paths.normal,{method:'POST'})).status,405);
  state.allowedDistrict='YD-QL-01-D01';assert.equal((await request(paths.normal)).status,403);state.allowedDistrict=null;
  if(paths.additional){const ar=await request(paths.additional),a=await ar.json();assert.equal(ar.status,200);assert(a.runEvidence);assert.equal(a.additionalSourceObservation.legacyRepresentativeEvidenceUnchanged,true);const au=await (await request(paths.additionalUnknown)).json();assert.equal(au.additionalSourceOnly,true);assert.equal(au.reason,'no-additional-distinct-original-A-public-door-after-other-axis');}
  assert(state.phases.includes('before-read')&&state.phases.includes('after-read'));
 }finally{await close(h.server);}
});
test('real Chromium reads source HTTP in desktop and mobile, visual candidate cannot supply navigation and cached permission rechecks',{skip:skip||!executablePath||!existsSync(executablePath)},async()=>{
 const h=await harness(),{chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const viewport of [{width:1280,height:800},{width:375,height:760}]){
   const mobile=viewport.width<500,ctx=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(h.base);
   const request=async(path,etag=null)=>page.evaluate(async({path,etag})=>{const hdr={authorization:'Bearer local-source-test'};if(etag)hdr['if-none-match']=etag;const r=await fetch(path,{cache:'no-store',headers:hdr}),body=r.status===200?await r.json():null;if(body){document.querySelector('#evidence').textContent=body.status;document.querySelector('#visual').textContent=body.visualReview?.navigationEligible===false?'候选视觉阻塞 / 非导航':'原source；非导航';}return {status:r.status,etag:r.headers.get('etag'),body};},{path,etag});
   const old=await request(h.paths.old);assert.equal(old.status,200);assert.equal(old.body.runEvidence,null);assert.equal(old.body.path,null);assert.equal(old.body.visualReview.navigationEligible,false);assert.equal(await page.locator('#visual').textContent(),'候选视觉阻塞 / 非导航');
   const sub=await request(h.paths.sub);assert(sub.body.runEvidence);assert.deepEqual(sub.body.runEvidence.run,[512,528]);assert.equal(sub.body.formalArrival,false);
   assert.equal((await request(h.paths.sub,sub.etag)).status,304);h.state.allowAfter=false;assert.equal((await request(h.paths.sub,sub.etag)).status,403);h.state.allowAfter=true;
   if(h.paths.additional){const av=await request(h.paths.additional);assert.equal(av.status,200);assert(av.body.runEvidence);assert.equal(av.body.path,null);assert.equal(av.body.additionalSourceObservation.legacyRepresentativeEvidenceUnchanged,true);assert.equal((await request(h.paths.additional,av.etag)).status,304);h.state.allowBefore=false;assert.equal((await request(h.paths.additional,av.etag)).status,403);h.state.allowBefore=true;await request(h.paths.sub);}
   if(mobile){const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.5});await page.waitForFunction(()=>visualViewport.scale>1.4);assert.equal(await page.locator('#visual').textContent(),'候选视觉阻塞 / 非导航');}
   assert.deepEqual(errors,[]);await ctx.close();
  }
 }finally{await browser.close();await close(h.server);}
});
