// Runnable local candidate console demo with existing R850 source directory,
// exact F fixture, and disposable SQLite. Never attach to a formal service.
import fs from 'node:fs';
import {manifest,base,owner,stage,visual,map,pin} from './xl-map-02-a-object-delta-fixture.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {adaptDevelopmentObjects} from './xl-map-02-a-registry-sources.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createShadowObjectEditor} from './xl-map-02-a-object-editor.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {journalEditorStore} from './xl-map-02-a-console.mjs';
export async function createLocalCandidateProviders(){
 if(process.env.XL_MAP_A_CONSOLE_LOCAL!=='1')throw Error('Explicit local candidate demo acknowledgement required: XL_MAP_A_CONSOLE_LOCAL=1');
 const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
 const existing=adaptDevelopmentObjects(districtSites.map(x=>resolver.resolveMapObject({...pin,id:x.id})),{sourceCommit:manifest.sourceRevision,sourceRevision:manifest.sourceRevision});
 const registry=createPublicMapRegistry({manifest,catalogues:[existing],verifyCatalogue:c=>c===existing});
 const directory=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
 let journalPin=initialObjectJournalPin(base.snapshotDigest),journal;
 try{
   journal=openShadowObjectJournal({directory,manifest,baseSnapshot:base,verifyOwnerRecord:owner,expectedJournalPin:journalPin});
   const token='Bearer explicit-disposable-candidate-demo';
   const authorized=request=>request.headers.get('authorization')===token;
   const store=journalEditorStore(journal,{getExpectedJournalPin:()=>journalPin,onCommittedJournalPin:p=>{journalPin=p}});
   const handlers={map:createShadowMapHttpHandler(manifest,{authorize:authorized}),registry:createPublicRegistryHttpHandler(registry,{authorize:authorized}),
     object:createShadowObjectEditor({store,readCurrentCandidateBase:()=>base.snapshotDigest,authorize:authorized})};
   const candidate={candidateId:'original-F-visual',owner:'F',evidenceDigest:visual.evidenceDigest};
   return {currentVersion:'R850-local',versions:[{key:'R850-local',pin:registry.pin(),baseSnapshotDigest:base.snapshotDigest}],
     call:(key,{path,query,body})=>{
       if(key!=='R850-local')throw Error('Unknown local version');
       const group=path.split('/')[1]?.replace('shadow-','');
       if(!Object.hasOwn(handlers,group))throw Error('Unknown local path');
       return handlers[group](new Request('http://127.0.0.1'+path+(query?'?'+new URLSearchParams(query):''),{method:body?'POST':'GET',
         headers:{authorization:token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
     },
     readMapHttp:(key,request)=>{
       if(key!=='R850-local')throw Error('Unknown local source version');
       const headers=new Headers(request.headers);headers.set('authorization',token);
       return handlers.map(new Request(request.url,{headers}));
     },
     authorizeOwner:()=>true,
     listOwnerCandidates:s=>s.districtId===visual.districtIds[0]&&!s.object?[candidate]:[],
     loadOwnerCandidate:s=>{
       if(s.districtId!==visual.districtIds[0]||s.object||s.candidateId!==candidate.candidateId||s.evidenceDigest!==candidate.evidenceDigest)throw Error('No exact local owner candidate');
       return {candidate,operations:[stage.operations.find(o=>o.id===visual.id)],declaredDistricts:[visual.districtIds[0]]};
     },
     close(){journal.close();fs.rmSync(directory,{recursive:true,force:true})}};
 }catch(e){journal?.close();fs.rmSync(directory,{recursive:true,force:true});throw e}
}
