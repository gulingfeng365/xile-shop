// Deterministic offline release artifact builder. Does not upload, bind or wake
// anything. Exact original portable #1316 bundle is verified before adding an
// export facade; no new approximation/duplicate model kernel is substituted.
import {mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';import {join,resolve} from 'node:path';import {createHash} from 'node:crypto';
const [modelArg,outArg]=process.argv.slice(2);if(!modelArg||!outArg)throw Error('usage: node current-phase-release-build.mjs MODEL_FIXTURE NEW_OUTPUT_DIR');
const model=resolve(modelArg),out=resolve(outArg),sha=x=>createHash('sha256').update(x).digest('hex');
const portable=readFileSync(join(model,'model-build/national-life.mjs')),cat=readFileSync(join(model,'inputs/catalogue.json')),manifest=JSON.parse(readFileSync(join(model,'model-build/manifest.json')));
const sourceRoot='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',portableSha='33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1';
if(sha(portable)!==portableSha||sha(cat)!==sourceRoot||manifest.sha256!==portableSha||manifest.root!==sourceRoot||manifest.formal!==false)throw Error('exact original artifact required');
const catalogue=JSON.parse(cat),districts=catalogue.rows.map(r=>r.district);
if(districts.length!==296||new Set(districts).size!==296||catalogue.rows.reduce((a,r)=>a+r.population,0)!==25000000)throw Error('national source count');
mkdirSync(out,{recursive:false});const artifacts=[];
function write(name,bytes){const b=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes);writeFileSync(join(out,name),b,{flag:'wx'});artifacts.push({name,bytes:b.length,sha256:sha(b)})}
const modules=['current-phase-owner.mjs','current-phase-frame-gzip.mjs','current-phase-opening-adapter.mjs','current-phase-host.mjs','current-phase-clock.mjs','current-phase-seal.mjs','current-phase-runtime.mjs','current-phase-plan-cache.mjs','current-phase-coordinator.mjs','current-phase-worker.mjs','current-phase-worker-entry.mjs'];
for(const n of modules){let content=readFileSync(join(import.meta.dirname,n),'utf8');if(n==='current-phase-runtime.mjs')content=content.replace(/\.\.\/offline-district-cycle\/national-(roster|careers|worksites)\.mjs/g,'./original-roster.mjs');write(n,content)}
write('original-roster.mjs',Buffer.concat([portable,Buffer.from('\nexport{Lg as openingRoster,x8 as planWorksites,n5 as routeFor,E2 as entryStatus,j0 as resting,i1 as child,c1 as senior};\n')]));
write('current-phase-districts.mjs','export const districts=Object.freeze('+JSON.stringify(districts)+');\n');
const plan={kind:'current-model-private-release-v1',sourceRoot,originalBundleSha:portableSha,entry:'current-phase-worker-entry.mjs',moduleCount:artifacts.length,artifacts,defaultEnabled:false,productionWrites:0,noPublicRoutes:true,noCron:true,noHistoricalQueueAccess:true,bindings:{readOnlyInput:'WORLD63_NATIONAL_LIFE_INPUTS',readOnlyOpeningAndScopedOutput:'XILE_CURRENT_LIFE_R2',rawClockService:'WORLD_CLOCK',optionalDedicatedQueue:'WORLD63_CURRENT_PHASE_TASKS',dedicatedQueueName:'xile-national-current-phase-wide-v1-1h'},privateEntrypoint:'CurrentPhaseControl',requiredScope:['WORLD63_CURRENT_PHASE_MODE','WORLD63_CURRENT_PHASE_MANIFEST_HASH','WORLD63_CURRENT_PHASE_CLOSURE_HASH','WORLD63_CURRENT_PHASE_SOURCE_ROOT','WORLD63_CURRENT_PHASE_EXPIRES_REAL_MS','WORLD63_CURRENT_PHASE_THROUGH_WORLD_MS'],outputPrefix:'current-phase-v3/14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd/wide-v1/'};
writeFileSync(join(out,'release-manifest.json'),JSON.stringify(plan,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({entry:plan.entry,moduleCount:plan.moduleCount,bytes:artifacts.reduce((n,x)=>n+x.bytes,0),releaseManifestSha:sha(readFileSync(join(out,'release-manifest.json')))}));

