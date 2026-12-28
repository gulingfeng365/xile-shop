import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {Readable,Writable} from 'node:stream';
import {manifest,base,owner,stage,before,visual,declared,map,pin} from './xl-map-02-a-object-delta-fixture.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {adaptDevelopmentObjects} from './xl-map-02-a-registry-sources.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {createMapManifest} from './xl-map-02-a-manifest.mjs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createShadowObjectEditor} from './xl-map-02-a-object-editor.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {createCandidateConsole,journalEditorStore} from './xl-map-02-a-console.mjs';
import {runCandidateConsoleLines} from './xl-map-02-a-console-cli.mjs';
test('national JSON-line candidate console through actual HTTP and temporary durable journal',async()=>{
 const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
 const existing=adaptDevelopmentObjects(districtSites.map(x=>resolver.resolveMapObject({...pin,id:x.id})),{sourceCommit:manifest.sourceRevision,sourceRevision:manifest.sourceRevision});
 const registry=createPublicMapRegistry({manifest,catalogues:[existing],verifyCatalogue:c=>c===existing});
 const data=name=>JSON.parse(fs.readFileSync(new URL('../../design/world/'+name,import.meta.url)));
 const history=createMapManifest({regions:data('regions.json'),boundaries:data('administrative-boundaries.geojson'),spatialIndex:data('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'isolated-prior-candidate'});
 const historicalCatalogue={...existing,sourceRevision:history.sourceRevision};
 const historicalRegistry=createPublicMapRegistry({manifest:history,catalogues:[historicalCatalogue],verifyCatalogue:c=>c===historicalCatalogue});
 const directory=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
 let journalPin=initialObjectJournalPin(base.snapshotDigest),journal,server,writeAllowed=true,ownerAllowed=true,readsAllowed=true,dropStageResponse=false,ownerReads=0;
 const candidate={candidateId:'original-F-visual',owner:'F',evidenceDigest:visual.evidenceDigest};
 const proposal={...stage,operations:[stage.operations.find(o=>o.id===visual.id)],declaredDistricts:[visual.districtIds[0]]};
 const opts={directory,manifest,baseSnapshot:base,verifyOwnerRecord:owner};
 try{
   journal=openShadowObjectJournal({...opts,expectedJournalPin:journalPin});
   const store=journalEditorStore(journal,{getExpectedJournalPin:()=>journalPin,onCommittedJournalPin:p=>{journalPin=p}});
   const reg=createPublicRegistryHttpHandler(registry,{authorize:req=>readsAllowed&&req.headers.get('authorization')==='Bearer test'});
   const maps=createShadowMapHttpHandler(manifest,{authorize:req=>readsAllowed&&req.headers.get('authorization')==='Bearer test'});
   const oldReg=createPublicRegistryHttpHandler(historicalRegistry,{authorize:req=>readsAllowed&&req.headers.get('authorization')==='Bearer test'});
   const oldMaps=createShadowMapHttpHandler(history,{authorize:req=>readsAllowed&&req.headers.get('authorization')==='Bearer test'});
   const editor=createShadowObjectEditor({store,readCurrentCandidateBase:()=>base.snapshotDigest,authorize:(req,s)=>req.headers.get('authorization')==='Bearer test'&&
     (s.action==='stage'?writeAllowed:readsAllowed)});
   server=http.createServer(async(req,res)=>{
     try{const init={method:req.method,headers:req.headers};if(req.method==='POST'){init.body=Readable.toWeb(req);init.duplex='half'}
     const request=new Request('http://127.0.0.1'+req.url,init);
     const old=req.headers['x-test-version']==='historical';
     const handler=req.url.startsWith('/shadow-object/')?editor:req.url.startsWith('/shadow-registry/')?(old?oldReg:reg):(old?oldMaps:maps);
     const result=await handler(request);
     if(dropStageResponse&&req.url==='/shadow-object/stage'&&result.status===200){dropStageResponse=false;res.destroy();return;}
     res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
     }catch{res.writeHead(500);res.end('test failed');}
   });
   await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
   const origin='http://127.0.0.1:'+server.address().port;
   const options={currentVersion:'current',versions:[{key:'current',pin:registry.pin(),baseSnapshotDigest:base.snapshotDigest},
     {key:'historical',pin:historicalRegistry.pin(),baseSnapshotDigest:base.snapshotDigest},
     {key:'unavailable',pin:{...registry.pin(),revision:'unavailable-revision'},baseSnapshotDigest:base.snapshotDigest}],
     call:async(key,{path,query,body})=>fetch(origin+path+(query?'?'+new URLSearchParams(query):''),{method:body?'POST':'GET',
       headers:{authorization:'Bearer test','content-type':'application/json','x-test-version':key},...(body?{body:JSON.stringify(body)}:{})}),
     authorizeOwner:()=>ownerAllowed,listOwnerCandidates:s=>{assert.equal(s.districtId,visual.districtIds[0]);ownerReads++;return [candidate]},
     loadOwnerCandidate:s=>{assert.equal(s.candidateId,candidate.candidateId);ownerReads++;return {candidate,operations:proposal.operations,declaredDistricts:proposal.declaredDistricts}}};
   const c=createCandidateConsole(options),run=(action,more={})=>c.command({action,...more});
   assert.equal((await run('districts')).districts.length,296);
   await run('selectDistrict',{districtId:before.districtIds[0]});
   const rows=await run('objects',{kind:'development-site',offset:0});assert.ok(rows.records.some(x=>x.id===before.id));
   assert.equal((await run('selectObject',{kind:'development-site',id:before.id})).id,before.id);
   await run('selectVersion',{key:'historical'});assert.equal((await run('status')).readOnly,true);
   assert.equal((await run('districts')).districts.length,296);
   await run('selectDistrict',{districtId:before.districtIds[0]});assert.ok((await run('objects',{kind:'development-site',offset:0})).records.some(x=>x.id===before.id));
   await run('selectVersion',{key:'unavailable'});await assert.rejects(run('districts'),/409/); // never fall forward
   await assert.rejects(run('choose',{candidateId:candidate.candidateId,requestId:proposal.requestId}),/read-only/);
   await run('selectVersion',{key:'current'});await run('selectDistrict',{districtId:visual.districtIds[0]});
   ownerAllowed=false;await assert.rejects(run('candidates'),/permission/);assert.equal(ownerReads,0);
   ownerAllowed=true;await run('candidates');await run('choose',{candidateId:candidate.candidateId,requestId:proposal.requestId});
   await run('cancel');assert.equal(journal.stats().entries,0);await assert.rejects(run('validate'),/plan required/);
   await run('candidates');await run('choose',{candidateId:candidate.candidateId,requestId:proposal.requestId});
   await run('validate');assert.equal(journal.stats().entries,0);
   writeAllowed=false;await assert.rejects(run('stage'),/403/);assert.equal(journal.stats().entries,0);
   writeAllowed=true;dropStageResponse=true;await assert.rejects(run('retry'),/fetch failed/);assert.equal(journal.stats().entries,1);
   const receipt=await run('retry');assert.equal(journal.stats().entries,1);
   assert.equal(receipt.requestId,proposal.requestId);assert.equal((await run('rollback')).rollbackSnapshotDigest,base.snapshotDigest);
   assert.equal((await run('archive')).payload.receipt.stageId,receipt.stageId);
   assert.equal((await run('archiveById',{stageId:receipt.stageId})).payload.receipt.stageId,receipt.stageId);
   assert.equal((await run('rollbackById',{stageId:receipt.stageId})).rollbackSnapshotDigest,base.snapshotDigest);
   assert.equal((await run('snapshotDistrict',{snapshotDigest:base.snapshotDigest})).value.districtId,visual.districtIds[0]);
   assert.equal((await run('snapshotObject',{snapshotDigest:receipt.candidateSnapshotDigest,id:visual.id})).value.id,visual.id);
   await assert.rejects(run('snapshotObject',{snapshotDigest:base.snapshotDigest,id:visual.id}),/404/);
   readsAllowed=false;await assert.rejects(run('archive'),/403/);readsAllowed=true;
   assert.equal(journal.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:visual.id}).id,visual.id);
   await assert.rejects(run('activate'),/Unknown/);
   const output=[];await runCandidateConsoleLines(c,Readable.from(['{"action":"status"}\n','{"action":"activate"}\n']),
    new Writable({write(chunk,enc,cb){output.push(JSON.parse(String(chunk)));cb()}}));
   assert.equal(output[0].value.phase,'staged');assert.equal(output[1].ok,false);
   journal.close();journal=openShadowObjectJournal({...opts,expectedJournalPin:journalPin});
   assert.deepEqual(journal.receipt(proposal.requestId),receipt);assert.equal(journal.stats().entries,1);
 }finally{journal?.close();if(server)await new Promise(resolve=>server.close(resolve));fs.rmSync(directory,{recursive:true,force:true})}
});
