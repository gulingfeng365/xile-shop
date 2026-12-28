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
});
