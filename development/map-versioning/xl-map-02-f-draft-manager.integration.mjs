// Native loopback F HTTP + exact A editor Request/Response + VM DOM; no
// formal game route or real account. Chromium rendering is separate.
import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {rmSync,existsSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {hydrateScenePaths,scenePathReferences,sourcePathDigest} from './xl-map-02-f-path-catalogue.mjs';
import {buildPublicSpaceReview} from './xl-map-02-f-public-space.mjs';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const a=await import(process.env.XL_MAP_A_MODULE??'./xl-map-02-a-manifest.mjs');
const aBoundary=await import(process.env.XL_MAP_A_BOUNDARY_MODULE??'./xl-map-02-a-boundary.mjs');
const aObjects=await import(process.env.XL_MAP_A_OBJECTS_MODULE??'./xl-map-02-a-objects.mjs');
const delta=await import(process.env.XL_MAP_A_DELTA_MODULE??'./xl-map-02-a-object-delta.mjs');
const aEditor=await import(process.env.XL_MAP_A_EDITOR_MODULE??'./xl-map-02-a-object-editor.mjs');
const b=await import(process.env.XL_MAP_B_MODULE??'./xl-map-02-b-access.mjs');
const aJournal=process.env.XL_MAP_A_JOURNAL_MODULE?await import(process.env.XL_MAP_A_JOURNAL_MODULE):null;
class Element{
 constructor(tag){this.tag=tag;this.attrs=new Map();this.children=[];this.listeners={};this.textContent='';this.checked=true;this.value='';this.disabled=false;}
 setAttribute(k,v){this.attrs.set(k,String(v));}getAttribute(k){return this.attrs.get(k);}
 append(...n){this.children.push(...n);if(this.tag==='select'&&!this.value&&n.length)this.value=n[0].value;}
 replaceChildren(...n){this.children=n;}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
 async emit(k,opts={}){for(const f of this.listeners[k]??[])await f({preventDefault(){},...opts});}
 all(k){return this.children.flatMap(n=>[...(n.attrs.has(k)?[n]:[]),...n.all(k)]);}
}
test('local auth, two-step real A plan/validate/stage through actual F UI, close and rollback',async()=>{
 let permitStage=true,permitRead=true,permitGeometry=true;const calls=[],dirs=new Set();
 const completeReview=buildPublicSpaceReview({a,b,aBoundary,aObjects});
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,aJournal,authorize:(req,scope)=>{
  calls.push(scope.kind);
  const key=req.headers.get('authorization');
  if(!permitRead&&['read','geometry-read','a-read-district'].includes(scope.kind))return false;
  if(!permitGeometry&&['geometry-read','a-read-district'].includes(scope.kind))return false;
  if(key==='Bearer fixture-limited-d01')return ['geometry-read','a-read-district'].includes(scope.kind)&&scope.districtId==='YD-QL-01-D01';
  return key==='Bearer fixture-local-visual-01'&&(permitStage||scope.kind!=='a-stage');
 }});
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const req=(path,options={})=>fetch(origin+path,{...options,headers:{connection:'close',...options.headers}});
  const auth={authorization:'Bearer fixture-local-visual-01'};
  const stateRead=async()=>{const r=await req('/f-draft/state',{headers:auth});assert.equal(r.status,200);return r.json();};
  const start=await stateRead();assert.equal(start.physicalObjectCount,252);assert.equal(start.districts.reduce((n,d)=>n+d.visualCount,0),762);
  const markup=await (await req('/')).text();assert.ok(markup.includes('确认暂存已验证候选'));assert.ok(markup.includes('width=device-width'));assert.ok(markup.includes('@media(max-width:650px)'));
  const publicIndex=JSON.parse(markup.match(/<script id="draft-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.ok(publicIndex.districts.every(d=>Object.keys(d).length===2&&d.id&&!d.blocks));
  assert.ok(!JSON.stringify(start).includes('candidateSlotId'));
  const geomPath=(s,d)=>'/f-draft/geometry?'+new URLSearchParams({districtId:d.districtId,reference:s.reference,snapshotDigest:s.snapshotDigest,packageDigest:s.packageDigest,layerDigest:d.layerDigest});
  const path=geomPath(start,start.districts[0]),cold=await req(path,{headers:auth});
  assert.equal(cold.status,200);const etag=cold.headers.get('etag'),body=await cold.text(),only=JSON.parse(body);
  assert.equal(only.districtId,start.districts[0].districtId);assert.equal(only.sourceGeometry.blocks.length,9);
  assert.ok(only.sourceGeometry.objects.every(o=>o.id.includes('/'+only.districtId+'/')));
  assert.ok(only.sourceGeometry.segments.every(s=>s.blockKey&&only.sourceGeometry.blocks.some(g=>g.key===s.blockKey)));
  const readsBeforeHot=calls.filter(x=>x==='a-read-district').length;
  const hot=await req(path,{headers:{...auth,'if-none-match':etag}});assert.equal(hot.status,304);assert.equal(await hot.text(),'');
  assert.equal(calls.filter(x=>x==='a-read-district').length-readsBeforeHot,2);
  const sizes=[Buffer.byteLength(body)];for(const d of start.districts.slice(1)){const response=await req(geomPath(start,d),{headers:auth});assert.equal(response.status,200);const text=await response.text(),value=JSON.parse(text);sizes.push(Buffer.byteLength(text));assert.equal(value.districtId,d.districtId);assert.equal(value.sourceGeometry.blocks.length,9);assert.ok(value.sourceGeometry.objects.every(o=>o.id.includes('/'+d.districtId+'/')));const again=await req(geomPath(start,d),{headers:{...auth,'if-none-match':response.headers.get('etag')}});assert.equal(again.status,304);assert.equal(await again.text(),'');}
  // Every one of the 24 actual plan payloads is unchanged; the index no
  // longer transports any other plan geometry. Measure real loopback bytes.
  const stats={priorFullBytes:0,baseBytes:0,allPlanBytes:0,firstPlanBytes:0,firstPathBytes:0,allUniquePathBytes:0,allNaivePathBytes:0,hotBodyBytes:0,planColdMs:0,planHotMs:0,planReads:0,sourceAlternatives:0,sourceContinuity:0,uniqueSourcePaths:0,basePathCount:0};
  let oldPlanPath=null,oldPlanETag=null,otherPlanPath=null,firstPathRequest=null,firstPathETag=null,otherPathRequest=null;
  for(const d of start.districts){
   const response=await req(geomPath(start,d),{headers:auth}),raw=await response.text(),value=JSON.parse(raw);
   const sourceRow=completeReview.rows.find(r=>r.districtId===d.districtId),original=sourceRow.scenarioPlans;
   const pathURL=(refs,p=null)=>geomPath(start,d).replace('/geometry?','/scene-paths?')+'&'+new URLSearchParams({reviewDigest:value.publicScene.reviewDigest,pathDigests:refs.join(','),...(p?{planId:p.id,planDigest:p.planDigest}:{})});
   const initialPaths=value.publicScene.basePaths,sourceRefs=scenePathReferences(value.publicScene.candidates),missingSource=sourceRefs.filter(id=>!Object.hasOwn(initialPaths,id));stats.uniqueSourcePaths+=sourceRefs.length;stats.basePathCount+=Object.keys(initialPaths).length;
   const sourcePathMap={...initialPaths};
   if(missingSource.length){const r=await req(pathURL(missingSource),{headers:auth});assert.equal(r.status,200);Object.assign(sourcePathMap,(await r.json()).paths);}
   const hydratedCandidates=hydrateScenePaths(value.publicScene.candidates,sourcePathMap);
   for(const c of hydratedCandidates){const exact=sourceRow.candidates.find(x=>x.id===c.id);
    assert.deepEqual(c.doorPath,exact.doorPath);assert.deepEqual(c.streetPath,exact.streetPath);assert.deepEqual(c.primaryClosure,exact.primaryClosure);assert.deepEqual(c.continuity,exact.continuity);
    stats.sourceAlternatives+=c.primaryClosure.alternatives.filter(a=>a.status==='original-static-pedestrian-sample').length;stats.sourceContinuity+=c.continuity.filter(a=>a.bothPrimaryDoorsClosedRoute.status==='original-static-pedestrian-sample').length;
   }
   const knownPaths={...initialPaths}; // user visiting plans only
   const before=structuredClone(value);before.publicScene.scenarioPlans=original;before.publicScene.candidates=hydratedCandidates;delete before.publicScene.basePaths;
   stats.priorFullBytes+=Buffer.byteLength(JSON.stringify(before));stats.baseBytes+=Buffer.byteLength(raw);
   assert.equal(value.publicScene.scenarioPlans.length,4);
   for(const [i,p] of value.publicScene.scenarioPlans.entries()){
    assert.ok(!p.excluded&&!p.nodes.some(n=>n.paths||n.best?.route));assert.deepEqual(p.metrics,original[i].metrics);assert.equal(p.planDigest,original[i].planDigest);
    const path=geomPath(start,d).replace('/geometry?','/scene-plan?')+'&'+new URLSearchParams({planId:p.id,planDigest:p.planDigest});
    const t=performance.now(),res=await req(path,{headers:auth});assert.equal(res.status,200);const b=await res.text(),plan=JSON.parse(b);
    stats.planColdMs+=performance.now()-t;stats.planReads++;stats.allPlanBytes+=Buffer.byteLength(b);if(i===1)stats.firstPlanBytes+=Buffer.byteLength(b);
    assert.equal(plan.planEncoding,'path-ref-v1');assert.equal(plan.planTransportDigest,p.transportDigest);assert.equal(plan.planId,p.id);assert.ok(!plan.sourceGeometry&&!plan.publicScene);
    const refs=scenePathReferences(plan.plan),paths={};if(p.id==='all-verified-doors-stress'){assert.equal(refs.length,0);assert.equal((await req(pathURL([sourceRefs[0]],p),{headers:auth})).status,409);}
    if(refs.length){
     const request=pathURL(refs,p),r=await req(request,{headers:auth});assert.equal(r.status,200);const raw=await r.text(),v=JSON.parse(raw);stats.allNaivePathBytes+=Buffer.byteLength(raw);
     Object.assign(paths,v.paths);if(!otherPathRequest&&d.districtId===start.districts[1].districtId)otherPathRequest=request;assert.equal(v.planId,p.id);for(const [id,points] of Object.entries(paths))assert.equal(sourcePathDigest(points),id);
     if(!firstPathRequest){firstPathRequest=request;firstPathETag=r.headers.get('etag');assert.equal((await req(request,{headers:{...auth,'if-none-match':firstPathETag}})).status,304);}
     const missing=refs.filter(id=>!Object.hasOwn(knownPaths,id));
     if(missing.length){const rr=await req(pathURL(missing,p),{headers:auth});assert.equal(rr.status,200);const content=await rr.text();stats.allUniquePathBytes+=Buffer.byteLength(content);Object.assign(knownPaths,JSON.parse(content).paths);}
    }
    assert.deepEqual(hydrateScenePaths(plan.plan,paths),original[i]);assert.deepEqual(hydrateScenePaths(plan.plan,knownPaths),original[i]);
    if(i===1){const best=plan.plan.nodes[0].best?.route?.path?.pathDigest;if(best){const rr=await req(pathURL([best],p),{headers:auth});assert.equal(rr.status,200);stats.firstPathBytes+=Buffer.byteLength(await rr.text());}}

    const etag=res.headers.get('etag');const hotStart=performance.now(),hot=await req(path,{headers:{...auth,'if-none-match':etag}});
    stats.planHotMs+=performance.now()-hotStart;assert.equal(hot.status,304);stats.hotBodyBytes+=(await hot.text()).length;
    if(!oldPlanPath){oldPlanPath=path;oldPlanETag=etag;}if(!otherPlanPath&&d.districtId===start.districts[1].districtId)otherPlanPath=path;
    assert.equal((await req(path.replace(p.planDigest,'0'.repeat(64)),{headers:auth})).status,409);
   }
  }
  assert.equal(stats.planReads,24);assert.equal(stats.sourceAlternatives,43);assert.equal(stats.sourceContinuity,10);assert.equal(stats.uniqueSourcePaths,75);assert.equal(stats.basePathCount,22);assert.ok(stats.baseBytes<stats.priorFullBytes);assert.ok(stats.baseBytes+stats.firstPlanBytes+stats.firstPathBytes<stats.priorFullBytes);assert.equal(stats.hotBodyBytes,0);
  permitGeometry=false;const planDenied=await req(oldPlanPath,{headers:{...auth,'if-none-match':oldPlanETag}});assert.equal(planDenied.status,403);assert.equal(planDenied.headers.get('etag'),null);const deniedPath=await req(firstPathRequest,{headers:{...auth,'if-none-match':firstPathETag}});assert.equal(deniedPath.status,403);assert.equal(deniedPath.headers.get('etag'),null);permitGeometry=true;const forged=new URL(firstPathRequest,'http://fixture.invalid');forged.searchParams.set('pathDigests','0'.repeat(64));assert.equal((await req(forged.pathname+forged.search,{headers:auth})).status,409);forged.searchParams.set('pathDigests',['0'.repeat(64),'0'.repeat(64)].join(','));assert.equal((await req(forged.pathname+forged.search,{headers:auth})).status,409);
  console.log(JSON.stringify({planLazy:stats}));
  const limited={'authorization':'Bearer fixture-limited-d01'};
  assert.equal((await req(path,{headers:limited})).status,200);
  const noOther=await req(geomPath(start,start.districts[1]),{headers:{...limited,'if-none-match':etag}});
  assert.equal(noOther.status,403);assert.equal(noOther.headers.get('etag'),null);const otherPlan=await req(otherPlanPath,{headers:{...limited,'if-none-match':oldPlanETag}});assert.equal(otherPlan.status,403);assert.equal(otherPlan.headers.get('etag'),null);const otherPath=await req(otherPathRequest,{headers:{...limited,'if-none-match':firstPathETag}});assert.equal(otherPath.status,403);assert.equal(otherPath.headers.get('etag'),null);
  permitRead=false;const revoked=await req(path,{headers:{...auth,'if-none-match':etag}});assert.equal(revoked.status,403);assert.equal(revoked.headers.get('etag'),null);permitRead=true;
  console.log(JSON.stringify({publicShellBytes:Buffer.byteLength(markup),coldSelectedBytes:Buffer.byteLength(body),sixColdTotalBytes:sizes.reduce((n,x)=>n+x,0),minColdBytes:Math.min(...sizes),maxColdBytes:Math.max(...sizes),sixConditionalBytes:0}));
  const boot=()=>{
   const ids=new Map([...markup.matchAll(/<([a-z0-9]+)\b[^>]*id="([^"]+)"/g)].map(([,tag,id])=>[id,new Element(tag)]));
   ids.get('draft-data').textContent=markup.match(/<script id="draft-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
   const script=markup.match(/<script>([\s\S]*?)<\/script>/)[1],get=id=>ids.get(id);
   const document={getElementById:get,createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)};
   vm.runInNewContext(script,{document,fetch:req,URLSearchParams,crypto:webcrypto,TextEncoder},{timeout:5000});
   return get;
  };let get=boot();
  get('token').value='wrong';await get('load').emit('click');assert.ok(get('status').textContent.includes('forbidden'));
  get('token').value='fixture-local-visual-01';get('original').checked=false;await get('load').emit('click');assert.equal(get('district').children.length,6);
  const target=start.districts[0];assert.equal(get('district').value,target.districtId);
  assert.equal(get('current').all('data-visual').length,target.visualCount);assert.ok(get('rejected').children.length>0);
  const scenes=only.publicScene.candidates;assert.equal(scenes.length,1);
  assert.equal(get('scene-node').children.length,1);assert.ok(get('scene-details').textContent.includes('维护者'));
  assert.equal(get('current').all('data-scene-node').length,1);
  assert.equal(get('draft').all('data-scene-path').length,2);
  let sceneCount=0;
  for(const d of start.districts){
   get('district').value=d.districtId;await get('district').emit('change');
   const nodes=get('current').all('data-scene-node');sceneCount+=nodes.length;
   for(const n of nodes){
    await n.emit('click');const selected=n.getAttribute('data-scene-node');
    assert.equal(get('scene-node').value,selected);
    const links=get('draft').all('data-selected-link');assert.equal(links.length,2);
    for(const link of links){await link.emit('click');assert.equal(get('scene-node').value,selected);}
   }
  }
  assert.equal(sceneCount,11);get('district').value=target.districtId;await get('district').emit('change');
  const detailMarkup=await (await req('/?'+new URLSearchParams({district:target.districtId,scene:scenes[0].id}))).text();
  assert.ok(detailMarkup.includes(JSON.stringify(scenes[0].id)));const deepIndex=JSON.parse(detailMarkup.match(/<script id="draft-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);assert.equal(deepIndex.initialScene,scenes[0].id);assert.ok(deepIndex.districts.every(d=>!d.blocks&&!d.candidates));
  assert.equal((await req('/?district=not-real')).status,400);

  get('zoom').value='2';await get('zoom').emit('input');assert.equal(get('current').getAttribute('viewBox'),'630 540 1260 1080');
  await get('fit').emit('click');assert.equal(get('current').getAttribute('viewBox'),'0 0 2520 2160');
  get('original').checked=true;await get('original').emit('input');assert.equal(get('current').all('data-visual').length,0);assert.equal(get('current').all('data-block').length,9);get('original').checked=false;await get('original').emit('input');assert.equal(get('current').all('data-visual').length,target.visualCount);
  get('district').value=start.districts[1].districtId;await get('district').emit('change');
  assert.equal(get('current').all('data-block').length,9);assert.ok(get('current').all('data-visual').every(n=>n.getAttribute('data-visual').includes('/'+start.districts[1].districtId+'/')));
  permitGeometry=false;get('district').value=target.districtId;await get('district').emit('change');assert.equal(get('current').all('data-block').length,0);assert.equal(get('rejected').children.length,0);permitGeometry=true;
  get('district').value=start.districts[1].districtId;await get('district').emit('change');
  get('district').value=target.districtId;await get('district').emit('change');
  get('district').value=start.districts[1].districtId;await get('district').emit('change');
  get('district').value=target.districtId;await get('district').emit('change');assert.ok(get('loaded-label').textContent.includes('条件缓存命中'));
  permitRead=false;await get('load').emit('click');assert.equal(get('current').all('data-block').length,0);assert.equal(get('rejected').children.length,0);permitRead=true;
  await get('load').emit('click');assert.equal(get('current').all('data-block').length,9);
  get('paving').value='#517d65';await get('paving').emit('input');
  assert.ok(get('draft').all('data-visual').some(n=>n.getAttribute('fill')==='#517d65'));
  assert.ok(!get('current').all('data-visual').some(n=>n.getAttribute('fill')==='#517d65'));
  assert.ok(get('draft').all('data-changed-visual').length>0);assert.ok(get('diff-summary').textContent.includes('原几何不变'));
  await get('prepare-style').emit('click');assert.ok(get('pending').textContent.includes('未暂存'));
  assert.ok(calls.includes('a-plan')&&calls.includes('a-validate'));assert.ok(!calls.includes('a-stage'));
  assert.equal((await stateRead()).reference,start.reference);
  let firstJournalDir=null;
  if(aJournal){
   await get('handoff').emit('click');const packet=JSON.parse(get('handoff-text').value);
   assert.equal(get('handoff-pin').textContent,packet.handoffDigest);assert.ok(!JSON.stringify(packet).includes('fixture-local-visual-01'));
   dirs.add(packet.pending.directory);firstJournalDir=packet.pending.directory;
   // New VM page recovers the same pending plan via GET only, no stage.
   get=boot();get('token').value='fixture-local-visual-01';get('original').checked=false;await get('load').emit('click');
   assert.ok(get('pending').textContent.includes('未暂存'));assert.equal((await stateRead()).reference,start.reference);
   assert.ok(!calls.includes('a-stage'));
  }
  // Stage permission can disappear between prepare and confirm; no draft moves.
  permitStage=false;await get('confirm').emit('click');assert.ok(get('status').textContent.includes('forbidden'));
  assert.equal((await stateRead()).reference,start.reference);
  if(aJournal)assert.equal(existsSync(firstJournalDir+'/candidate-journal.sqlite'),false);
  permitStage=true;await get('confirm').emit('click');
  const edited=await stateRead();assert.notEqual(edited.reference,start.reference);assert.equal(edited.physicalObjectCount,252);
  assert.equal(edited.districts[0].style.pavingColor,'#517d65');const stale=await req(path,{headers:{...auth,'if-none-match':etag}});assert.equal((await req(oldPlanPath,{headers:{...auth,'if-none-match':oldPlanETag}})).status,409);assert.equal((await req(firstPathRequest,{headers:{...auth,'if-none-match':firstPathETag}})).status,409);assert.equal(stale.status,409);assert.equal(stale.headers.get('etag'),null);assert.deepEqual(edited.districts.slice(1),start.districts.slice(1));
  assert.ok(get('current').all('data-visual').some(n=>n.getAttribute('fill')==='#517d65'));
  if(aJournal){await get('handoff').emit('click');const packet=JSON.parse(get('handoff-text').value);assert.equal(packet.chain.length,1);assert.ok(packet.chain[0].journalPin);assert.equal(packet.pending,null);}
  get('visible').checked=false;await get('visible').emit('input');
  assert.equal(get('draft').all('data-visual').length,0);assert.equal(get('current').all('data-visual').length,target.visualCount);
  await get('prepare-visibility').emit('click');assert.equal((await stateRead()).reference,edited.reference);
  if(aJournal){await get('handoff').emit('click');dirs.add(JSON.parse(get('handoff-text').value).pending.directory);}
  await get('confirm').emit('click');const closed=await stateRead();assert.equal(closed.districts[0].visualCount,0);assert.equal(closed.districts[0].visible,false);
  assert.deepEqual(closed.districts.slice(1),edited.districts.slice(1));assert.equal(get('current').all('data-visual').length,0);
  await get('rollback').emit('click');assert.deepEqual(await stateRead(),edited);
  await get('rollback').emit('click');assert.deepEqual(await stateRead(),start);
  get('surface').value='#456789';await get('surface').emit('input');await get('prepare-style').emit('click');
  assert.ok(get('pending').textContent.includes('未暂存'));await get('cancel').emit('click');
  assert.deepEqual(await stateRead(),start);assert.ok(get('pending').textContent.includes('无待确认'));

  // Cannot cause a physical action, add extra physical fields, or reuse stale pins.
  const post=cmd=>req('/f-draft/candidate',{method:'POST',headers:{...auth,'content-type':'application/json'},body:JSON.stringify(cmd)});
  const pin={expectedReference:start.reference,expectedPackageDigest:start.packageDigest,expectedSnapshotDigest:start.snapshotDigest};
  assert.equal((await post({kind:'place-bench',requestId:'illegal',...pin})).status,400);
  assert.equal((await post({kind:'style',requestId:'bad-fields',...pin,districtId:target.districtId,expectedLayerDigest:target.layerDigest,style:{pavingColor:'#aa0000'},physical:{}})).status,400);
  assert.equal((await post({kind:'style',requestId:'stale',...pin,expectedReference:closed.reference,districtId:target.districtId,expectedLayerDigest:target.layerDigest,style:{pavingColor:'#aa0000'}})).status,409);
  assert.ok(calls.includes('a-read-district')&&calls.includes('a-rollback-reference'));assert.equal((await stateRead()).activationEligible,false);
  console.log(JSON.stringify({sourcePhysical:start.physicalObjectCount,visual:start.districts.reduce((n,d)=>n+d.visualCount,0),changedDistrict:target.districtId,closedVisual:target.visualCount,realAPhases:calls.filter(x=>x.startsWith('a-')).length}));
 }finally{await new Promise((r,j)=>server.close(err=>err?j(err):r()));for(const d of dirs)rmSync(d,{recursive:true,force:true});}
});
