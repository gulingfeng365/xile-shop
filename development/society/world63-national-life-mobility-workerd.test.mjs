// Isolated actual original largest-district source/Workerd component test.
// No fake national close, no formal records, temporary worker only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {unpackLifeDay} from './world63-national-life-checkpoint.mjs';
import {publicCounts} from './world63-national-life-closure.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const build=process.env.WORLD63_MOBILITY_ORIGINAL_BUILD,inputs=process.env.WORLD63_MOBILITY_ORIGINAL_INPUT_PACKAGE,miniflare=process.env.MINIFLARE_PACKAGE;
const ready=Boolean(build&&inputs&&miniflare);
test('actual original largest district, selective mobility component on Workerd',{skip:!ready},async()=>{
 const catalog=fs.readFileSync(path.join(build,'catalogue.json')),root=hash(catalog),catalogue=JSON.parse(catalog),manifest=JSON.parse(fs.readFileSync(path.join(build,'manifest.json')));
 assert.equal(root,manifest.root);assert.equal(root,'a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5');
 const code=fs.readFileSync(path.join(build,'national-life.mjs'));assert.equal(hash(code),manifest.sha256);assert.equal(manifest.sha256,'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
 const row=catalogue.rows.reduce((a,b)=>a.population>b.population?a:b);assert.equal(row.district,'YD-XL-XLC-YX');
 let source;
 for(const f of fs.readdirSync(inputs).filter(f=>/^life-inputs-.*\.mjs$/.test(f))){
  const mod=await import(pathToFileURL(path.resolve(inputs,f))),data=mod.default['districts/'+row.district+'.json'];
  if(data){source=gunzipSync(Buffer.from(data,'base64'));break}
 }
 assert.ok(source);assert.equal(hash(source),row.digest);
 let checkpoint;
 if(process.env.WORLD63_MOBILITY_LARGEST_CHECKPOINT)checkpoint=fs.readFileSync(process.env.WORLD63_MOBILITY_LARGEST_CHECKPOINT);
 else {
  const {createNationalLife,nationalLifeAuthority}=await import(pathToFileURL(path.resolve(build,'national-life.mjs')));
  const map=new Map(),file=async b=>({size:b.length,customMetadata:{digest:hash(b)},arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)});
  const archive={get:async k=>map.get(k)??null,put:async(k,b,opts)=>{assert.equal(opts.onlyIf.etagDoesNotMatch,'*');if(map.has(k))return null;map.set(k,await file(b));return {etag:'isolated-native-original'}}};
  const service=await createNationalLife({root,catalogue,archive,enabled:true,allowProgress:true,loadSource:async()=>new Uint8Array(source)},nationalLifeAuthority);
  const result=await service.advance(1,row.district),object=await archive.get('national-life/'+root+'/1/'+row.district);
  checkpoint=Buffer.from(await object.arrayBuffer());assert.equal(hash(checkpoint),result.hash)
 }
 const checkpointHash=hash(checkpoint);
 assert.equal(checkpointHash,'becbbf5a3e99a19b003720f63649e2f740ec53d6c463867a5794e1514a9383d0');
 const scope={root,day:1,plan:hash(JSON.stringify([root,1,null,[]]))};
 const old=await unpackLifeDay(new Uint8Array(checkpoint),scope,row),original=publicCounts(old.report);
 assert.equal(old.report.worked,988550);assert.equal(old.report.busRiders,140);
 const coreFile=path.join(import.meta.dirname,'world63-national-life-mobility-overlay.mjs'),entryFile=path.join(import.meta.dirname,'mobility-isolated-workerd-entry.mjs');
 // An appended fixture-only function calls the exact projection body on a
 // genuine, unsealed local checkpoint. It is NOT part of the production
 // module, never accepted as national owner readiness or actual activity.
 const core=fs.readFileSync(coreFile,'utf8')+"\n // TEST-ONLY APPEND: actual local source row, genuine original checkpoint and\n // genuine original public district counts. No national seal has been generated.\n export async function isolatedLargestComponent({row,scope,sourceBytes,checkpointBytes,checkpointHash,original}){\n const pin={root:scope.root,sourceSeal:null,sourceDay:scope.day,policy:mobilityOverlayPolicy.id,completeMonth:false,incomeBasis:'opening-calibration-provisional-stock-and-observed-period-daily-income',observedIncomeDays:1,referenceMedian:TARGET.median};\n tokenIndex.set(pin,{catalogue:{policy:'c38-local-day-v17',rows:[row]},closed:{...scope,entries:[{district:row.district,hash:checkpointHash}]},report:{rows:[original]}});\n const v=await projectSealedMobilityDistrict(pin,{district:row.district,sourceBytes,checkpointBytes},mobilityOverlayAuthority);\n return v&&{sourceScope:'unsealed-original-district-component-only',formal:false,sourceSeal:null,checkpointHash,people:v.people,households:v.households,originalWorked:v.originalWorked,originalCommuteLegs:v.originalCommuteLegs,originalPeriodIncome:v.originalPeriodIncome,originalClosingCash:v.originalClosingCash,scenarioVehicles:v.scenarioVehicles,scenarioCarLegs:v.scenarioCarLegs,scenarioTransportAllocation:v.scenarioTransportAllocation,overlayDigest:v.overlayDigest,formalDebit:v.formalDebit,actualRegisteredVehicles:v.actualRegisteredVehicles}\n }";
 const entry="import {isolatedLargestComponent} from './world63-national-life-mobility-overlay.mjs';\nexport default {async fetch(request){try{const data=new Uint8Array(await request.arrayBuffer()),view=new DataView(data.buffer),n=view.getUint32(0,true),s=view.getUint32(4,true),h=JSON.parse(new TextDecoder().decode(data.subarray(8,8+n))),sourceBytes=data.subarray(8+n,8+n+s),checkpointBytes=data.subarray(8+n+s);\nconst r=await isolatedLargestComponent({...h,sourceBytes,checkpointBytes});return Response.json(r??{error:'projection-denied'},{status:r?200:409})}catch(e){return Response.json({error:e.message},{status:409})}}}";
 const overrides=new Map([[coreFile,core],[entryFile,entry]]),modules=[],seen=new Set();
 function add(p){p=path.normalize(p);if(seen.has(p))return;seen.add(p);const s=overrides.get(p)??fs.readFileSync(p,'utf8');modules.push({type:'ESModule',path:p,contents:s});
  for(const m of s.matchAll(/(?:^|\n)\s*(?:import|export)\s+[^;]*?\sfrom\s*['"]([^'"]+)['"]/g)){assert.ok(m[1].startsWith('.'),m[1]);add(path.resolve(path.dirname(p),m[1]))}
 }
 add(entryFile);
 const h=Buffer.from(JSON.stringify({row,scope,checkpointHash,original})),prefix=Buffer.alloc(8);prefix.writeUInt32LE(h.length,0);prefix.writeUInt32LE(source.length,4);
 const body=Buffer.concat([prefix,h,source,checkpoint]),{Miniflare}=await import(pathToFileURL(path.resolve(miniflare)));
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:path.resolve(import.meta.dirname,'../..'),modules});
 const memory=()=>{try{return execFileSync('ps',['-eo','pid,ppid,comm'],{encoding:'utf8'}).split('\n').map(x=>x.trim().split(/\s+/)).filter(([pid,ppid,cmd])=>+ppid===process.pid&&cmd==='workerd').map(([pid])=>{const s=fs.readFileSync('/proc/'+pid+'/status','utf8');return {vmRSSKiB:Number(s.match(/VmRSS:\s+(\d+)/)?.[1]),vmHWMKiB:Number(s.match(/VmHWM:\s+(\d+)/)?.[1])}})}catch{return []}};
 try {
  await mf.ready;const before=memory(),t=performance.now(),resp=await mf.dispatchFetch('https://life.invalid/',{method:'POST',body}),raw=await resp.text();
  assert.equal(resp.status,200,raw.slice(0,700));const v=JSON.parse(raw);
  assert.equal(v.sourceScope,'unsealed-original-district-component-only');assert.equal(v.formal,false);assert.equal(v.sourceSeal,null);
  assert.equal(v.people,row.population);assert.equal(v.households,row.households);assert.equal(v.originalWorked,old.report.worked);
  assert.equal(v.originalCommuteLegs,old.report.commuteLegs);assert.equal(v.originalClosingCash,old.report.cash);assert.equal(v.originalPeriodIncome,old.report.periodIncome);
  assert.equal(v.scenarioVehicles,654939);assert.equal(v.scenarioCarLegs,26416);assert.equal(v.scenarioTransportAllocation,580809);
  assert.equal(v.formalDebit,0);assert.equal(v.actualRegisteredVehicles,null);
  assert.equal(v.overlayDigest,'1d913116fb57f5bc6dc2687e667a5eb26884c6bf1641661c0091952ba783d435');
  console.log(JSON.stringify({...v,elapsedMs:Math.round(performance.now()-t),moduleCount:modules.length,processBefore:before,processAfter:memory(),memoryScope:'whole local Workerd process, not Cloudflare isolate quota'}));
 }finally{await mf.dispose()}
 // Independently verify every actual largest-district bounded range,
 // across fresh private owner plan tokens and signed readback envelopes.
 const fixtureNative=(fs.readFileSync(coreFile,'utf8')+"function isolatedTestPin({row,scope,checkpointHash,original}){const pin={root:scope.root,sourceSeal:null,sourceDay:scope.day,policy:mobilityOverlayPolicy.id,completeMonth:false,incomeBasis:'opening-calibration-provisional-stock-and-observed-period-daily-income',observedIncomeDays:1,referenceMedian:TARGET.median};tokenIndex.set(pin,{catalogue:{policy:'c38-local-day-v17',rows:[row]},closed:{...scope,entries:[{district:row.district,hash:checkpointHash}]},report:{rows:[original]}});return pin}\nexport async function isolatedVerifyAll({row,scope,sourceBytes,checkpointBytes,checkpointHash,original}){\n const pin=isolatedTestPin({row,scope,checkpointHash,original}),sourceArgs={district:row.district,sourceBytes};\n const plan=await openMobilityDistrictRanges(pin,sourceArgs,mobilityOverlayAuthority);if(!plan)return null;\n const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']),sign=async raw=>new Uint8Array(await crypto.subtle.sign('HMAC',key,raw));\n const envelope=async v=>{const raw=encode(v);return {raw,mac:await sign(raw)}},verifyEnvelope=(v,e)=>crypto.subtle.verify('HMAC',key,e.mac,encode(v)),t=performance.now(),slices=new Map();\n for(let i=0;i<plan.ranges.length;i+=8){const batch=await extractMobilityRangeBatch(plan,i,Math.min(8,plan.ranges.length-i),checkpointBytes,mobilityOverlayAuthority);check(batch,'extract');for(const r of batch)slices.set(r.index,{...r,mac:await sign(r.bytes)})}\n const extractedMs=performance.now()-t,p2=await openMobilityDistrictRanges(pin,sourceArgs,mobilityOverlayAuthority),scanned=[];\n for(const r of p2.ranges){const data=slices.get(r.index),verify=b=>crypto.subtle.verify('HMAC',key,data.mac,b);\n  if(r.index===0){const damaged=data.bytes.slice();damaged[damaged.length-1]^=1;check(await restoreMobilityRangeSlice(p2,r.index,damaged,verify,mobilityOverlayAuthority)===null,'tampered-slice')}\n  const token=await restoreMobilityRangeSlice(p2,r.index,data.bytes,verify,mobilityOverlayAuthority);check(token,'slice');const v=await scanMobilityRange(p2,r.index,token,mobilityOverlayAuthority);check(v,'scan');scanned.push(await envelope(v))}\n const p3=await openMobilityDistrictRanges(pin,sourceArgs,mobilityOverlayAuthority),scans=[];\n for(const e of scanned){const v=await restoreMobilityRangeScan(p3,parse(e.raw),v=>verifyEnvelope(v,e),mobilityOverlayAuthority);check(v,'scan-restore');scans.push(v)}\n const quota=await closeMobilityRangeQuota(p3,scans,mobilityOverlayAuthority);check(quota,'quota');const signed=await envelope(quota),projected=[];\n for(const r of p3.ranges){const p=await openMobilityDistrictRanges(pin,sourceArgs,mobilityOverlayAuthority),se=scanned[r.index],scan=await restoreMobilityRangeScan(p,parse(se.raw),v=>verifyEnvelope(v,se),mobilityOverlayAuthority);\n  const q=await restoreMobilityRangeQuota(p,parse(signed.raw),scan,v=>verifyEnvelope(v,signed),mobilityOverlayAuthority);check(q,'quota-restore');const data=slices.get(r.index),slice=await restoreMobilityRangeSlice(p,r.index,data.bytes,b=>crypto.subtle.verify('HMAC',key,data.mac,b),mobilityOverlayAuthority);\n  const v=await projectMobilityRange(p,q,r.index,slice,mobilityOverlayAuthority);check(v,'project');projected.push(await envelope(v))}\n const finalPlan=await openMobilityDistrictRanges(pin,sourceArgs,mobilityOverlayAuthority),se=scanned[0],scan=await restoreMobilityRangeScan(finalPlan,parse(se.raw),v=>verifyEnvelope(v,se),mobilityOverlayAuthority),finalQuota=await restoreMobilityRangeQuota(finalPlan,parse(signed.raw),scan,v=>verifyEnvelope(v,signed),mobilityOverlayAuthority),rows=[];\n for(const e of projected){const v=await restoreMobilityRangeResult(finalPlan,finalQuota,parse(e.raw),v=>verifyEnvelope(v,e),mobilityOverlayAuthority);check(v,'result-restore');rows.push(v)}\n const result=await closeMobilityDistrictRanges(finalPlan,finalQuota,rows,mobilityOverlayAuthority),r=plan.ranges.reduce((a,b)=>a.toHome-a.fromHome>b.toHome-b.fromHome?a:b);\n check(result,'range-close');return {digest:result.overlayDigest,sourceSeal:result.sourceSeal,rangeCount:plan.ranges.length,extractedMs:Math.round(extractedMs),elapsedMs:Math.round(performance.now()-t),sliceBytes:[...slices.values()].reduce((a,b)=>a+b.bytes.length,0),sample:slices.get(r.index),planDigest:plan.planDigest}\n}").replace(/from '\.\/([^']+)'/g,(_match,file)=>'from '+JSON.stringify(pathToFileURL(path.join(import.meta.dirname,file)).href));
 const {isolatedVerifyAll}=await import('data:text/javascript,'+encodeURIComponent(fixtureNative));
 const rangeResult=await isolatedVerifyAll({row,scope,sourceBytes:new Uint8Array(source),checkpointBytes:new Uint8Array(checkpoint),checkpointHash,original});
 assert.equal(rangeResult.digest,'1d913116fb57f5bc6dc2687e667a5eb26884c6bf1641661c0091952ba783d435');
 assert.equal(rangeResult.sourceSeal,null);assert.equal(rangeResult.rangeCount,93);
 const {sample,...summary}=rangeResult;console.log(JSON.stringify({...summary,sourceScope:'unsealed-original-district-range-reconstruction'}));
 // Fresh isolated Workerd process: input the actual authenticated bounded
 // original-source slice instead of the entire 10.5MB original checkpoint.
 // Test-only random ephemeral key, never a production owner key.
 overrides.set(coreFile,fs.readFileSync(coreFile,'utf8')+"function isolatedTestPin({row,scope,checkpointHash,original}){const pin={root:scope.root,sourceSeal:null,sourceDay:scope.day,policy:mobilityOverlayPolicy.id,completeMonth:false,incomeBasis:'opening-calibration-provisional-stock-and-observed-period-daily-income',observedIncomeDays:1,referenceMedian:TARGET.median};tokenIndex.set(pin,{catalogue:{policy:'c38-local-day-v17',rows:[row]},closed:{...scope,entries:[{district:row.district,hash:checkpointHash}]},report:{rows:[original]}});return pin}\nexport async function isolatedLargestComponent({row,scope,sourceBytes,checkpointBytes,checkpointHash,original,sliceIndex,sliceMac,keyBytes}){\n const pin=isolatedTestPin({row,scope,checkpointHash,original}),plan=await openMobilityDistrictRanges(pin,{district:row.district,sourceBytes},mobilityOverlayAuthority);if(!plan)return null;\n const key=await crypto.subtle.importKey('raw',Uint8Array.from(keyBytes),{name:'HMAC',hash:'SHA-256'},false,['verify']);\n const message=async raw=>encode(['mobility-cache-binary-slice-v1','isolated/'+plan.planDigest+'/'+sliceIndex,await fingerprint(raw)]);\n const verified=await restoreMobilityRangeSlice(plan,sliceIndex,checkpointBytes,async raw=>crypto.subtle.verify('HMAC',key,Uint8Array.from(sliceMac),await message(raw)),mobilityOverlayAuthority);if(!verified)return null;\n const v=await scanMobilityRange(plan,sliceIndex,verified,mobilityOverlayAuthority);\n return v&&{sourceScope:'unsealed-original-signed-range-slice-component-only',formal:false,sourceSeal:null,checkpointHash,range:v.range,planRanges:plan.ranges.length,originalWorked:v.worked,originalClosingCash:v.originalClosingCash,originalPeriodIncome:v.originalPeriodIncome,eligibleWalk:v.eligibleWalk,bus:v.bus,scanDigest:v.scanDigest,formalDebit:0,actualRegisteredVehicles:null,sliceBytes:checkpointBytes.length}\n}");
 modules.length=0;seen.clear();add(entryFile);
 const keyBytes=crypto.getRandomValues(new Uint8Array(32)),signKey=await crypto.subtle.importKey('raw',keyBytes,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const sliceMac=await crypto.subtle.sign('HMAC',signKey,new TextEncoder().encode(JSON.stringify(['mobility-cache-binary-slice-v1','isolated/'+rangeResult.planDigest+'/'+sample.index,sample.digest])));
 const sh=Buffer.from(JSON.stringify({row,scope,checkpointHash,original,sliceIndex:sample.index,sliceMac:[...new Uint8Array(sliceMac)],keyBytes:[...keyBytes]})),sp=Buffer.alloc(8);sp.writeUInt32LE(sh.length,0);sp.writeUInt32LE(source.length,4);
 const sb=Buffer.concat([sp,sh,source,sample.bytes]),mfSlice=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modulesRoot:path.resolve(import.meta.dirname,'../..'),modules});
 try{
  await mfSlice.ready;const before=memory(),t=performance.now(),resp=await mfSlice.dispatchFetch('https://life.invalid/',{method:'POST',body:sb}),raw=await resp.text();
  assert.equal(resp.status,200,raw.slice(0,700));const v=JSON.parse(raw);assert.equal(v.sourceScope,'unsealed-original-signed-range-slice-component-only');assert.equal(v.sourceSeal,null);assert.equal(v.formal,false);
  assert.ok(v.range.toHome-v.range.fromHome<=32768);assert.ok(v.range.toPerson-v.range.fromPerson<=131072);
  assert.equal(v.originalClosingCash,old.cash.slice(v.range.fromHome,v.range.toHome).reduce((a,b)=>a+b,0));
  assert.equal(v.originalPeriodIncome,old.receipts.periodIncome.slice(v.range.fromHome,v.range.toHome).reduce((a,b)=>a+b,0));
  assert.equal(v.originalWorked,45386);assert.equal(v.scanDigest,'382457a8a40293aaa56ac3bd94aec7c4d5160df8fef4f8d6216f85ee38a72a65');assert.equal(v.formalDebit,0);assert.equal(v.actualRegisteredVehicles,null);
  console.log(JSON.stringify({...v,elapsedMs:Math.round(performance.now()-t),moduleCount:modules.length,processBefore:before,processAfter:memory(),memoryScope:'whole local Workerd process, not Cloudflare isolate quota'}));
 }finally{await mfSlice.dispose()}
});
