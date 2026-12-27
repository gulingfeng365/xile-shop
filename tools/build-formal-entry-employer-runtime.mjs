// Standalone factory: use the already-deployed formal population/C38
// authorities, original clock and authenticated owner. Reuse existing public
// service geometry and production qualification gate instead of duplicating it.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),esbuild=process.env.ESBUILD_MODULE?await import(process.env.ESBUILD_MODULE):require('esbuild');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),entry=resolve(root,'development/society/world63-formal-entry-employer-owner.mjs'),out=resolve(root,'development/society/pop-formal-entry-employer-runtime.mjs');
const names={
 'world63-pop-unified-generated-admission.mjs':['hostPop',['readUnifiedGeneratedAdmission','unifiedGeneratedAdmissionAuthority']],
 'world63-pop-formal-durable.mjs':['hostPop',['readFormalPopMember','formalPopEventProofDescriptor','appendFormalPopEvent','prepareFormalPopEventCommit','formalPopDurableAuthority']],
 'world63-c38-formal-allocation-owner.mjs':['hostC38',['readFormalC38Bridge','ensureC38GeneratedMember','c38IdentityLifecycleAuthority']],
 'world63-c38-identity-bridge.mjs':['hostC38',['identityBridgeAuthority']],
 'world63-c38-origin-identity-read.mjs':['hostC38',['ageFromC38Birth']],
 'worker.mjs':['hostClock',['readClock']],
 'city2d-jobs.js':['hostMap',['address','jobAt','shiftMs','towns']],
 'city2d-routine.js':['hostMap',['identity','routinePhase','delayAt']],
 'city2d-region.js':['hostMap',['region','simulate']],
 'city2d-roam.js':['hostMap',['expand']],
 'world63-workplace-space.mjs':['hostMap',['workplaceSpace']],
 'city2d-schools.js':['hostClock',['requirements']]
};
const host={name:'existing-formal-owner-injection',setup(build){
 build.onLoad({filter:/city2d-grid\.js$/},async a=>{const source=await readFile(a.path,'utf8'),anchor=`export const national=typeof document==='undefined'
 ?globalThis.process?.env?.CITY_NATIONAL==='1':document.documentElement.dataset.nation==='63';`;if(source.split(anchor).length!==2)throw Error('national map source anchor changed');return {contents:source.replace(anchor,'export const national=true;'),loader:'js'}});
 build.onResolve({filter:/^\./},a=>{const n=a.path.split('/').at(-1);return Object.hasOwn(names,n)?{path:n,namespace:'formal-owner'}:null});
 build.onLoad({filter:/.*/,namespace:'formal-owner'},a=>{const [source,keys]=names[a.path];return {contents:keys.map(key=>'export const '+key+'='+source+'.'+key+';').join('\n'),loader:'js'}});
}};
const r=await esbuild.build({entryPoints:[entry],bundle:true,write:false,format:'iife',globalName:'XileEntryBundle',target:'es2022',platform:'browser',minify:true,treeShaking:true,legalComments:'none',define:{'import.meta.env.CITY_NATIONAL':'true','process.env.CITY_NATIONAL':'"1"'},plugins:[host]});
const source='export function createFormalEntryEmployerRuntime(hostPop,hostC38,{readClock,authorize,requirements,map,qualificationOwner=null}){const hostClock={readClock,requirements},hostMap=map;\n'+r.outputFiles[0].text+'\nreturn XileEntryBundle.createProtectedFormalEntryEmployer({authorize,qualificationOwner});\n}\n';
await writeFile(out,source);
