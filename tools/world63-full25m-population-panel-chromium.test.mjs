import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';
import {resolveGeneratedPopulation,populationIndexInfo} from '../development/society/world63-pop-generated-index.mjs';
const src=readFileSync(new URL('../site/city2d-formal-population-panel.js',import.meta.url),'utf8').replace('export function mountFormalPopulationPanel','function mountFormalPopulationPanel');
const epoch={epochId:'national-initial-world.formal.v2',epochAt:1802479753842,worldVersion:3591},index=populationIndexInfo(),n=25000000,base=resolveGeneratedPopulation(n,epoch);
const a={population:25000000,firstBatchTarget:600000,generatedRangeAdmitted:600000,verifiedLinkedOldAtApproval:0,generatedStateMaterialized:0,unlinkedLegacyIdentityRecords:6,rawUnlinkedNpcSourceRows:6,legacySourceRows:6,legacyMappedRecords:6,legacyCurrentVerified:6,legacyPermanentOrdinalLinks:0,outsideFirstBatchBaseline:24400000,formalStateEvents:0,formalStateMaterializedAll:0,addedPopulation:0,actualDuty:null},u={baselinePopulation:25000000,firstRangeAdmitted:600000,appendRangeAdmitted:24400000,registeredRangeTotal:25000000,activeRangeTotal:25000000,retainedRangeTotal:25000000,outsideRegisteredRange:0,firstRangeMaterializedRows:0,appendMaterializedRows:0,rawGeneratedMaterializedRows:0,unclassifiedGeneratedMaterializedRows:0,actualDuty:null,appendRevoked:false,appendMaterializationOpen:true,addedPopulation:0,writes:0,scopeHash:'1'.repeat(64),bitmapRoot:'2'.repeat(64)},p={ordinal:n,baselineDistrict:base.baselineDistrict,originDistrict:base.baselineDistrict,registeredGeneration:1,registeredCid:'npc-cid-'+'3'.repeat(64),formalRangeAdmitted:true,registeredRangeAdmitted:true,materializationOpen:true,admissionSource:'append-only-tranche-v1',admissionStatus:'append-active',materialized:false,overlayRevision:null,current:{age:null,lifeState:null,reason:'no-formal-state-overlay'},addedPopulation:0};
const payload={...epoch,definition:'world63-pop-index-v1',readOnly:true,identityBasis:'frozen-index-and-approved-generated-range',formalGeneratedAdmission:a,currentAggregate:null};
const harness=`<html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body><main id="host" style="width:100%;max-width:800px"></main><output id="result"></output><script>const fixture=${JSON.stringify({index,n,base,a,u,p,payload})};${src}
let active=false,revoked=false,requests=0; const until=async ready=>{
 const deadline=performance.now()+4000;
 while(!ready()) {
  if(performance.now()>deadline)throw Error('render did not finish after '+requests+' reads');
  await new Promise(resolve=>setTimeout(resolve,20));
 }
}; const check=(b,s)=>{if(!b)throw Error(s)};
const fetcher=async url=>{requests++;const q=new URL(url,'https://fixture.invalid').searchParams,raw={...fixture.payload};if(q.get('feed')!=='occupation-population-index')return Response.json({});if(q.has('resident'))raw.resident=fixture.base;else raw.index=fixture.index;if(active){raw.unifiedGeneratedAdmission={...fixture.u,...(revoked?{appendRevoked:true,appendMaterializationOpen:false,activeRangeTotal:600000}:{})};if(q.has('resident')){raw.unifiedGeneratedAdmission.resident={...fixture.p,...(revoked?{registeredCid:undefined,formalRangeAdmitted:false,materializationOpen:false,admissionStatus:'append-revoked-unmaterialized'}:{})}}}return Response.json({populationIndex:raw})};
(async()=>{try{const d=mountFormalPopulationPanel(document.getElementById('host'),{fetcher});d.open=true;
 // Wait for the previous render to finish. Clicking during an active
 // read is intentionally ignored by the population panel.
 await until(()=>requests===2 && d.textContent.includes('25,000,000'));
 check(!d.textContent.includes('全国统一正式人口准入'),'inactive must preserve old display');active=true;d.querySelector('button').click();
 await until(()=>requests===4 && !d.textContent.includes('正在读取正式全国统计'));
 check(d.textContent.includes('全国统一正式人口准入'),'missing unified heading: '+d.textContent.slice(0,1200)+' valid='+validUnified(fixture.u)+' idx='+validIndex(fixture.payload)+' req='+requests);check(d.textContent.includes('24,400,000')&&d.textContent.includes('25,000,000'),'missing exact total');const f=d.querySelector('form');f.querySelector('input').value=String(fixture.n);f.requestSubmit();
 await until(()=>requests===5 && !d.textContent.includes('正在查询稳定人口编号'));
 check(d.textContent.includes(fixture.p.registeredCid),'missing actual registered CID');check(!d.textContent.includes('尚未获得可核证正式 CID'),'contradictory old status');revoked=true;d.querySelector('button').click();
 await until(()=>requests===7 && d.textContent.includes('新增范围已暂停新物化'));
 f.requestSubmit();
 await until(()=>requests===8 && !d.textContent.includes('正在查询稳定人口编号'));
 check(d.textContent.includes('身份编号保留')&&!d.textContent.includes(fixture.p.registeredCid),'revoked unmaterialized identity displayed');check(document.documentElement.scrollWidth<=window.innerWidth,'horizontal overflow');document.getElementById('result').textContent='PASS native Chromium: '+requests+' requests; viewport '+innerWidth+'; inactive/active/revoked, no overflow'}catch(e){document.getElementById('result').textContent='FAIL '+e.message}})();
</script></body></html>`;
const folder=mkdtempSync(join(tmpdir(),'full25-pop-panel-'));let chrome;const wait=ms=>new Promise(r=>setTimeout(r,ms));try{
 chrome=spawn(process.env.CHROME_BIN??'/tmp/chromium',['--headless','--no-sandbox','--disable-gpu','--no-zygote','--single-process','--disable-dev-shm-usage','--remote-debugging-pipe','--user-data-dir='+join(folder,'profile'),'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe']});
 let id=0,buffer='',pending=new Map();chrome.stdio[4].on('data',chunk=>{buffer+=chunk.toString();let at;while((at=buffer.indexOf('\0'))>=0){const s=buffer.slice(0,at);buffer=buffer.slice(at+1);if(!s)continue;const m=JSON.parse(s),p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}}});chrome.stderr.on('data',()=>{});
 const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error('CDP timeout '+method))},12000);pending.set(key,{resolve,reject,timer});chrome.stdio[3].write(JSON.stringify({id:key,method,params,...(sessionId?{sessionId}:{})})+'\0')});
 const version=await call('Browser.getVersion');console.log(version.product);
 for(const [width,height] of [[1280,800],[390,844]]){
  const target=await call('Target.createTarget',{url:'about:blank'}),attach=await call('Target.attachToTarget',{targetId:target.targetId,flatten:true}),session=attach.sessionId;
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500},session);await call('Page.enable',{},session);
  // Fully inline synthetic fixture. No local-file or HTTP navigation.
  const {frameTree}=await call('Page.getFrameTree',{},session);
  await call('Page.setDocumentContent',{frameId:frameTree.frame.id,html:harness},session);
  let result='';for(let i=0;i<50;i++){await wait(150);const r=await call('Runtime.evaluate',{expression:"document.getElementById('result')?.textContent||''",returnByValue:true},session);result=r.result?.value??'';if(result)break}
  const link=await call('Runtime.evaluate',{expression:"document.querySelector('#host a[href*=national-statistics]')?.getAttribute('href')",returnByValue:true},session);
  assert.equal(link.result?.value,'/api/world/world63/society?feed=national-statistics');
  console.log(result);assert.match(result,/^PASS native Chromium/);assert.ok(result.includes('viewport '+width+';'));await call('Target.closeTarget',{targetId:target.targetId});
 }
}finally{chrome?.kill('SIGKILL');rmSync(folder,{recursive:true,force:true})}
