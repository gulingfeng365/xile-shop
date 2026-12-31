import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {buildSourcePublicRegistry} from './xl-map-02-a-registry-archive-build.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {exportPublicRegistryArchive,inspectPublicRegistryArchiveReferences} from './xl-map-02-a-registry-archive.mjs';
import {initialRegistryLifecyclePin,openPublicRegistryLifecycle} from './xl-map-02-a-registry-lifecycle.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
const moduleUrl=new URL('./xl-map-02-a-registry-lifecycle.mjs',import.meta.url).href;
const {registry,manifest,catalogues}=buildSourcePublicRegistry();
const sha=x=>createHash('sha256').update(x).digest('hex');
function version(delta){
 const m={...manifest,sourceRevision:'isolated-pointer-candidate-'+delta};
 const cats=catalogues.map(c=>({...structuredClone(c),sourceRevision:m.sourceRevision}));
 const record=cats.find(c=>c.owner==='original-development-sites').records[0];record.geometry.coordinates[0]+=delta;
 return {registry:createPublicMapRegistry({manifest:m,catalogues:cats,verifyCatalogue:c=>cats.includes(c)}),districtId:record.districtIds[0]};
}
const childCode=`
import fs from 'node:fs';
import {openPublicRegistryLifecycle} from ${JSON.stringify(moduleUrl)};
const {directory,initialArchiveDigest,expectedLifecyclePin,candidateArchiveDigest,requestId,fault,ready,release}=JSON.parse(process.argv[1]);
const l=openPublicRegistryLifecycle({directory,initialArchiveDigest,expectedLifecyclePin,testFault:phase=>{
 if(fault==='pre-crash'&&phase==='after-insert-before-head')process.exit(91);
 if(fault==='post-crash'&&phase==='after-commit-before-response')process.exit(92);
 if(fault==='barrier'&&phase==='after-insert-before-head'){
   fs.writeFileSync(ready,'ready');const start=Date.now();
   while(!fs.existsSync(release)){if(Date.now()-start>15000)throw Error('barrier timeout');Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10)}
 }
}});
try{console.log(JSON.stringify(l.switchCandidate({requestId,expectedLifecyclePin,candidateArchiveDigest})));}finally{l.close()}
`;
const readChildCode=`
import fs from 'node:fs';
import {openPublicRegistryLifecycle} from ${JSON.stringify(moduleUrl)};
const {directory,initialArchiveDigest,expectedLifecyclePin,districtId,leaseId,ready,release,crash}=JSON.parse(process.argv[1]);
const l=openPublicRegistryLifecycle({directory,initialArchiveDigest,expectedLifecyclePin});
const lease=l.acquireCurrentReader({leaseId});
const pin=lease.reader.pin(),first=lease.reader.readDistrict({...pin,districtId,limit:200});
if(!first)throw Error('New independent reader failed');
if(crash)process.exit(93);
fs.writeFileSync(ready,first.districtDigest);const start=Date.now();
while(!fs.existsSync(release)){if(Date.now()-start>15000)throw Error('read barrier timeout');Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10)}
console.log(JSON.stringify({digest:lease.reader.readDistrict({...pin,districtId,limit:200}).districtDigest,archiveDigest:lease.archiveDigest}));
lease.release();l.close();
`;
const command=(args,async=false)=>async?spawn(process.execPath,['--input-type=module','-e',childCode,JSON.stringify(args)],{stdio:['ignore','pipe','pipe']}):
 spawnSync(process.execPath,['--input-type=module','-e',childCode,JSON.stringify(args)],{encoding:'utf8'});
async function waitFor(file){for(let i=0;i<1500&&!fs.existsSync(file);i++)await new Promise(r=>setTimeout(r,10));assert.ok(fs.existsSync(file),'child transaction barrier absent')}
async function withServer(oldReader,newReader,run){
 let permitted=true;
 const auth=req=>permitted&&req.headers.get('authorization')==='Bearer local';
 const old=createPublicRegistryHttpHandler(oldReader,{authorize:auth}),next=createPublicRegistryHttpHandler(newReader,{authorize:auth});
 const server=http.createServer(async(req,res)=>{
   const url=new URL('http://127.0.0.1'+req.url),isOld=url.pathname.startsWith('/old/');
   url.pathname=url.pathname.replace(/^\/(old|new)/,'');
   const r=await (isOld?old:next)(new Request(url,{headers:req.headers}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{await run('http://127.0.0.1:'+server.address().port,value=>{permitted=value})}
 finally{await new Promise(r=>server.close(r))}
}
test('candidate registry pointer lifecycle: concurrent old reader, atomic switch, crash recovery, rollback refs and dry-run retention',async()=>{
 const directory=fs.mkdtempSync('/tmp/xl-map-02-a-registry-');let life,open,oldLease,newLease,child,otherLease;
 try{
   const old=exportPublicRegistryArchive({directory,registry}),nextVersion=version(1);
   const oldMeta=JSON.parse(fs.readFileSync(directory+'/'+old.archiveDigest+'.json','utf8'));
   const oldPageTimes=new Map(oldMeta.districts.flatMap(d=>Object.values(d.groups).flatMap(g=>g.pages.map(p=>[p.digest,fs.statSync(directory+'/'+p.digest+'.json',{bigint:true}).mtimeNs]))));
   const next=exportPublicRegistryArchive({directory,registry:nextVersion.registry});
   const nextMeta=JSON.parse(fs.readFileSync(directory+'/'+next.archiveDigest+'.json','utf8'));
   const changed=nextMeta.districts.filter((d,i)=>JSON.stringify(d)!==JSON.stringify(oldMeta.districts[i]));
   assert.deepEqual(changed.map(d=>d.districtId),[nextVersion.districtId]);
   for(const d of nextMeta.districts.filter(x=>x.districtId!==nextVersion.districtId))
     for(const p of Object.values(d.groups).flatMap(g=>g.pages))assert.equal(fs.statSync(directory+'/'+p.digest+'.json',{bigint:true}).mtimeNs,oldPageTimes.get(p.digest));
   const futureVersion=version(2),future=exportPublicRegistryArchive({directory,registry:futureVersion.registry});
   const initialArchiveDigest=old.archiveDigest,expectedLifecyclePin=initialRegistryLifecyclePin(initialArchiveDigest),opts={directory,initialArchiveDigest,expectedLifecyclePin};
   life=openPublicRegistryLifecycle(opts);assert.equal(life.currentPointer().archiveDigest,initialArchiveDigest);
   const districtId=nextVersion.districtId,oldPin=registry.pin();
   oldLease=life.acquireCurrentReader({leaseId:'old-reader-active'});
   const oldPage=oldLease.reader.readDistrict({...oldPin,districtId,limit:200});assert.ok(oldPage);
   // Real child exit while uncommitted transition exists: SQLite rollback.
   const interrupted=command({...opts,candidateArchiveDigest:next.archiveDigest,requestId:'failed-switch',fault:'pre-crash'});
   assert.equal(interrupted.status,91,interrupted.stderr);
   assert.equal(life.currentPointer().seq,0);assert.deepEqual(oldLease.reader.readDistrict({...oldPin,districtId,limit:200}),oldPage);
   // Concurrent writer blocked at actual transaction barrier while pinned
   // original reader continues to answer the old immutable page.
   const ready=directory+'/ready',release=directory+'/release';
   child=command({...opts,candidateArchiveDigest:next.archiveDigest,requestId:'switch-next',fault:'barrier',ready,release},true);
   let stdout='',stderr='';child.stdout.on('data',x=>stdout+=x);child.stderr.on('data',x=>stderr+=x);
   const exited=new Promise(resolve=>child.once('exit',resolve));
   await waitFor(ready);
   for(let i=0;i<10;i++)assert.deepEqual(oldLease.reader.readDistrict({...oldPin,districtId,limit:200}),oldPage);
   fs.writeFileSync(release,'ok');assert.equal(await exited,0,stderr);child=null;
   const switched=JSON.parse(stdout);assert.equal(switched.receipt.currentArchiveDigest,next.archiveDigest);
   assert.throws(()=>life.currentPointer(),/advanced/);
   assert.deepEqual(oldLease.reader.readDistrict({...oldPin,districtId,limit:200}),oldPage);
   open=openPublicRegistryLifecycle({...opts,expectedLifecyclePin:switched.receipt.lifecyclePin});
   newLease=open.acquireCurrentReader({leaseId:'new-reader-active'});
   const nextPin=newLease.reader.pin(),newPage=newLease.reader.readDistrict({...nextPin,districtId,limit:200});
   assert.notEqual(newPage.districtDigest,oldPage.districtDigest);
   assert.equal(newLease.reader.readDistrict({...oldPin,districtId,limit:200}),null);
   assert.deepEqual(newPage,nextVersion.registry.readDistrict({...nextPin,districtId,limit:200}));
   const readReady=directory+'/read-ready',readRelease=directory+'/read-release';
   const readArgs={...opts,expectedLifecyclePin:switched.receipt.lifecyclePin,districtId,leaseId:'independent-new-reader',ready:readReady,release:readRelease};
   child=spawn(process.execPath,['--input-type=module','-e',readChildCode,JSON.stringify(readArgs)],{stdio:['ignore','pipe','pipe']});
   let readOut='',readErr='';child.stdout.on('data',x=>readOut+=x);child.stderr.on('data',x=>readErr+=x);
   const readExit=new Promise(resolve=>child.once('exit',resolve));await waitFor(readReady);
   assert.equal(fs.readFileSync(readReady,'utf8'),newPage.districtDigest);
   for(let i=0;i<10;i++)assert.deepEqual(oldLease.reader.readDistrict({...oldPin,districtId,limit:200}),oldPage);
   fs.writeFileSync(readRelease,'ok');assert.equal(await readExit,0,readErr);child=null;
   assert.equal(JSON.parse(readOut).archiveDigest,next.archiveDigest);
   // Independent reader interruption retains its unreleased lease; cleanup
   // never guesses that an old reference has expired.
   const readCrash=spawnSync(process.execPath,['--input-type=module','-e',readChildCode,JSON.stringify({...readArgs,leaseId:'crashed-read',crash:true})],{encoding:'utf8'});
   assert.equal(readCrash.status,93,readCrash.stderr);
   const oldRef=inspectPublicRegistryArchiveReferences({directory,expectedArchiveDigest:old.archiveDigest});
   const newRef=inspectPublicRegistryArchiveReferences({directory,expectedArchiveDigest:next.archiveDigest});
   assert.ok(oldRef.digests.some(d=>newRef.digests.includes(d)));
   // Retain history, active leases and explicitly protected future candidate.
   const orphanBytes=Buffer.from('unreferenced temporary test blob'),orphan=sha(orphanBytes);fs.writeFileSync(directory+'/'+orphan+'.json',orphanBytes);
   const dry=open.dryRunCleanup({protectedArchiveDigests:[future.archiveDigest]});
   assert.deepEqual(dry.retainedArchiveDigests,[old.archiveDigest,next.archiveDigest,future.archiveDigest].sort());
   assert.deepEqual(dry.activeLeases.map(l=>l.lease_id),['crashed-read','new-reader-active','old-reader-active']);
   assert.ok(dry.unreferencedDigests.includes(orphan));assert.equal(dry.deletedCount,0);assert.ok(fs.existsSync(directory+'/'+orphan+'.json'));
   for(const d of [...oldRef.digests,...newRef.digests])assert.ok(!dry.unreferencedDigests.includes(d));
   // HTTP old/new reader process bindings retain old data; all cache reads
   // repeat authorization, not just conditional response.
   await withServer(oldLease.reader,newLease.reader,async(origin,setAllowed)=>{
     const url=(side,p)=>origin+'/'+side+'/shadow-registry/district?'+new URLSearchParams({...p,districtId,limit:200});
     const headers={authorization:'Bearer local'};
     const first=await fetch(url('old',oldPin),{headers});assert.equal(first.status,200);assert.deepEqual(await first.json(),oldPage);
     const tag=first.headers.get('etag');assert.equal((await fetch(url('old',oldPin),{headers:{...headers,'if-none-match':tag}})).status,304);
     assert.equal((await fetch(url('new',oldPin),{headers})).status,409);
     assert.deepEqual(await (await fetch(url('new',nextPin),{headers})).json(),newPage);
     setAllowed(false);assert.equal((await fetch(url('old',oldPin),{headers:{...headers,'if-none-match':tag}})).status,403);
   });
   oldLease.release();oldLease=null;newLease.release();newLease=null;
   assert.deepEqual(open.dryRunCleanup({protectedArchiveDigests:[future.archiveDigest]}).activeLeases.map(l=>l.lease_id),['crashed-read']);
   const futureMeta=JSON.parse(fs.readFileSync(directory+'/'+future.archiveDigest+'.json','utf8'));
   const held=new Set([...oldRef.digests,...newRef.digests]);
   const futureOnly=futureMeta.districts.find(d=>d.districtId===districtId).groups.all.pages.find(p=>!held.has(p.digest));
   assert.ok(futureOnly);const file=directory+'/'+futureOnly.digest+'.json',bytes=fs.readFileSync(file);
   try{fs.appendFileSync(file,' ');assert.throws(()=>open.switchCandidate({requestId:'bad-page',expectedLifecyclePin:switched.receipt.lifecyclePin,candidateArchiveDigest:future.archiveDigest}),/Broken archived source page|content digest/);}
   finally{fs.writeFileSync(file,bytes)}
   assert.equal(open.currentPointer().seq,1);
   const readOnly=openPublicRegistryLifecycle({...opts,expectedLifecyclePin:switched.receipt.lifecyclePin,readOnly:true});
   try{assert.throws(()=>readOnly.switchCandidate({requestId:'readonly-failure',expectedLifecyclePin:switched.receipt.lifecyclePin,candidateArchiveDigest:future.archiveDigest}),/readonly|read-only/i);}finally{readOnly.close()}
   assert.equal(open.currentPointer().seq,1);
   // Post-commit response loss in a separate process: previous external pin
   // + exact original request can recover the new pointer, not an arbitrary head.
   const interruptedAfter=command({...opts,expectedLifecyclePin:switched.receipt.lifecyclePin,candidateArchiveDigest:future.archiveDigest,requestId:'switch-future',fault:'post-crash'});
   assert.equal(interruptedAfter.status,92,interruptedAfter.stderr);
   assert.throws(()=>open.currentPointer(),/advanced/);
   assert.throws(()=>openPublicRegistryLifecycle({...opts,expectedLifecyclePin:switched.receipt.lifecyclePin}),/stale/);
   assert.throws(()=>openPublicRegistryLifecycle({...opts,expectedLifecyclePin:switched.receipt.lifecyclePin,recoveryRequest:{requestId:'other',candidateArchiveDigest:future.archiveDigest}}),/stale/);
   open.close();open=openPublicRegistryLifecycle({...opts,expectedLifecyclePin:switched.receipt.lifecyclePin,recoveryRequest:{requestId:'switch-future',candidateArchiveDigest:future.archiveDigest}});
   const recovered=open.recoveredReceipt();assert.equal(recovered.currentArchiveDigest,future.archiveDigest);assert.equal(recovered.seq,2);
   assert.equal(open.currentPointer().lifecyclePin,recovered.lifecyclePin);
   const replay=open.switchCandidate({requestId:'switch-future',expectedLifecyclePin:switched.receipt.lifecyclePin,candidateArchiveDigest:future.archiveDigest});
   assert.deepEqual(replay.receipt,recovered);assert.equal(replay.replayed,true);
   otherLease=open.acquireHistoricalReader({archiveDigest:old.archiveDigest,leaseId:'rollback-reference'});
   assert.deepEqual(otherLease.reader.readDistrict({...oldPin,districtId,limit:200}),oldPage);
   otherLease.release();otherLease=null;
   assert.equal(open.dryRunCleanup().retainedArchiveDigests.length,3);
   assert.throws(()=>open.switchCandidate({requestId:'invalid-pin',expectedLifecyclePin:recovered.lifecyclePin,candidateArchiveDigest:'0'.repeat(64)}));
   assert.equal(open.currentPointer().seq,2);
   console.log(JSON.stringify({precommitCrashRecovered:true,concurrentOldReads:20,independentNewReader:true,crashedReaderRetained:true,newSequence:switched.receipt.seq,lostCommitRecovery:recovered.seq,
     retainedArchiveDigests:open.dryRunCleanup().retainedArchiveDigests.length,dryDeleted:dry.deletedCount,oldPageDigest:oldPage.districtDigest,newPageDigest:newPage.districtDigest}));
 }finally{child?.kill();oldLease?.release();newLease?.release();otherLease?.release();open?.close();life?.close();fs.rmSync(directory,{recursive:true,force:true})}
});
