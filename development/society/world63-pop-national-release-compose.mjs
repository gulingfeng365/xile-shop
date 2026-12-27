// Reusable release coordinator local-only composition / compatibility receipt.
// No network calls, no target database operations or deployment.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';import {createHash} from 'node:crypto';
const [mainPath,moduleManifest,auxDir,runtimePath,outDir,expectedMain,expectedRuntime]=process.argv.slice(2);
const sha=v=>createHash('sha256').update(v).digest('hex');
if(!expectedMain||!expectedRuntime||!outDir)throw Error('explicit hashes and output required');
const prior=readFileSync(mainPath,'utf8'),runtime=readFileSync(runtimePath,'utf8'),parts=JSON.parse(readFileSync(moduleManifest,'utf8'));
if(sha(prior)!==expectedMain||sha(runtime)!==expectedRuntime||parts.find(p=>p.name==='worker.js')?.sha!==expectedMain||parts.filter(p=>p.name==='worker.js').length!==1)throw Error('baseline/runtime hash mismatch');
if(parts.some(p=>!p.name||!/^[a-zA-Z0-9_.-]+$/.test(p.name))||new Set(parts.map(p=>p.name)).size!==parts.length)throw Error('invalid module inventory');
const other=parts.filter(p=>p.name!=='worker.js'&&p.name!=='pop-national-runtime.mjs');
for(const p of other){const contents=readFileSync(join(auxDir,p.name));if(sha(contents)!==p.sha||contents.length!==p.bytes)throw Error('auxiliary baseline mismatch:'+p.name)}
const anchor='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);';
const add='if(["/occupation-national-pilot","/occupation-national-pilot/api","/occupation-national-pilot/panel.js"].includes(i.pathname)){try{const M=await import("./pop-national-runtime.mjs");return await M.fetchNationalPopulationPilot(r,o,A2)}catch{return j0("独立全国人口试点暂不可用。",503)}}';
if(prior.split(anchor).length!==2||prior.split('async function A2(').length!==2)throw Error('shared official dispatch or A2 missing/ambiguous');
const activeNational=parts.find(p=>p.name==='pop-national-runtime.mjs');
let main;
if(activeNational){
 if(prior.split(add).length!==2||prior.split('pop-national-runtime.mjs').length!==2)throw Error('active national route differs from known contract');
 main=prior; // Only replace the independent runtime, never reinsert route.
}else{
 if(prior.includes('pop-national-runtime.mjs')||prior.includes('/occupation-national-pilot'))throw Error('partial national route unexpectedly present');
 main=prior.replace(anchor,anchor+add);if(main.replace(add,'')!==prior)throw Error('unrelated main mutation');
}
if(runtime.includes('initializeNationalD1')||runtime.includes('seed-incomplete-or-existing')||!runtime.includes('fetchNationalPopulationPilot')||!runtime.includes('synthetic-national-learning-v2'))throw Error('release module must not expose bootstrap');
mkdirSync(outDir,{recursive:true});
writeFileSync(join(outDir,'national-main.mjs'),main);writeFileSync(join(outDir,'pop-national-runtime.mjs'),runtime);
const report={priorMain:{sha:expectedMain,bytes:Buffer.byteLength(prior)},candidateMain:{sha:sha(main),bytes:Buffer.byteLength(main)},changedMain:main!==prior,
 unchangedAuxiliaries:other.map(p=>({name:p.name,sha:p.sha,bytes:p.bytes})),nationalRuntime:{sha:expectedRuntime,bytes:Buffer.byteLength(runtime),priorSHA:activeNational?.sha??null},
 routing:activeNational?'existing-exact-route-runtime-only':'one insertion / three exact routes',
 bootstrapExport:false,noReimport:true,educationPolicy:'synthetic-national-learning-v2',physicalDBVerificationRequired:true,
 rollout:'existing active main hash must remain exact at release; publisher must preserve all binding metadata except explicitly approved independent national bindings'};
writeFileSync(join(outDir,'release-manifest.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
