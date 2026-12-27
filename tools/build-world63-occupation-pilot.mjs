// Reproducible build-only utility, never a deployed runtime dependency.
// Install esbuild@0.25.12 separately, then run from a clean combined Git tree:
// node tools/build-world63-occupation-pilot.mjs --esbuild-module /path/to/esbuild/lib/main.js --out /tmp/pop-pilot.mjs --expected-ref <commit>
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,dirname,isAbsolute} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2),cfg={};
for(let i=0;i<args.length;i+=2){
 const flag=args[i],value=args[i+1];
 if(!['--esbuild-module','--out','--expected-ref','--target','--academic-payroll'].includes(flag)||!value||cfg[flag])throw Error('explicit build arguments required');
 cfg[flag]=value;
}
if(!cfg['--esbuild-module']||!cfg['--out']||!cfg['--expected-ref']||!/^[a-f0-9]{40}$/.test(cfg['--expected-ref']))
 throw Error('exact combined Git SHA, pinned esbuild module and output path required');
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim();
const head=git('rev-parse','HEAD');
if(head!==cfg['--expected-ref'])throw Error('wrong Git base');
// Single immutable Git tree read instead of 75 subprocess calls. Each loaded
// source still independently hashes its exact bytes against this tracked blob.
const treeBytes=execFileSync('git',['ls-tree','-r','-z',head],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
const tree=new Map(treeBytes.split('\0').filter(Boolean).map(row=>{
 const i=row.indexOf('\t'),[mode,type,sha]=row.slice(0,i).split(' ');return [row.slice(i+1),{type,sha}];
}));
const esbuild=await import(pathToFileURL(resolve(cfg['--esbuild-module'])).href);
if(esbuild.version!=='0.25.12')throw Error('unexpected esbuild version');
const output=resolve(cfg['--out']);
if(existsSync(output)||existsSync(output+'.manifest.json'))throw Error('refusing to overwrite previous build artifact');
const target=cfg['--target']??'runtime';if(!['runtime','bootstrap'].includes(target))throw Error('unknown build target');
const academic=cfg['--academic-payroll']??'disabled';if(!['enabled','disabled'].includes(academic)||target==='bootstrap'&&academic==='enabled')throw Error('academic payroll may only be enabled on explicit isolated runtime build');
const enableAcademicPayroll=target==='runtime'&&academic==='enabled';
const runtimeEntry='development/society/world63-occupation-pilot-entry.mjs';
const bootstrapEntry='development/society/world63-occupation-pilot-bootstrap-entry.mjs';
const sha256=b=>createHash('sha256').update(b).digest('hex');
const sha1blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const standardDefines={'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'};
async function compile(entry,define){
 const loaded={};
 const gitPinned={name:'exact-git-input-guard',setup(b){
   b.onLoad({filter:/\.[cm]?js$/,namespace:'file'},arg=>{
    const path=resolve(arg.path),name=relative(root,path).split('\\').join('/');
    if(name.startsWith('../')||isAbsolute(name)||name.includes('node_modules/'))throw Error('untracked runtime dependency: '+name);
    const bytes=readFileSync(path),actual=sha1blob(bytes),expected=tree.get(name);
    if(expected?.type!=='blob'||actual!==expected.sha)throw Error('dirty runtime input: '+name);
    loaded[name]={gitBlob:actual,sha256:sha256(bytes),bytes:bytes.length};
    return {contents:bytes.toString('utf8'),loader:'js',resolveDir:dirname(path)};
   })
 }};
 const result=await esbuild.build({entryPoints:[entry],absWorkingDir:root,bundle:true,write:false,metafile:true,
  platform:'browser',format:'esm',target:'es2022',charset:'utf8',legalComments:'inline',treeShaking:true,define,
  plugins:[gitPinned],logLevel:'silent'});
 const js=result.outputFiles[0];
 if(result.outputFiles.length!==1||!js||Object.values(result.metafile.outputs).some(x=>x.imports.length))throw Error('external runtime dependency');
 const imports=Object.keys(result.metafile.inputs).sort();
 // Retain cache-busting module suffix identities while pinning the actual source
 // blob once. Only our exact declared compiler constants may be virtual inputs.
 const generated=imports.filter(k=>Object.keys(define).some(v=>k==='<define:'+v+'>'));
 const inputs=[...new Set(imports.filter(k=>!generated.includes(k)).map(k=>k.replace(/\?v=[a-zA-Z0-9._-]+$/,'')))].sort();
 if(inputs.length!==Object.keys(loaded).length||inputs.some(k=>!loaded[k]||k.includes('.test.')||k.includes('sqlite')||k.includes('node:')))
  throw Error('unverified/nonportable input graph');
 if(js.text.includes('node:sqlite'))throw Error('Node-only dependency in worker bundle');
 return {entry,js,inputs:Object.fromEntries(inputs.map(k=>[k,loaded[k]])),moduleImports:imports,
  generatedInputs:Object.fromEntries(generated.map(k=>[k,define[k.slice(8,-1)]])),externalImports:[]};
}
const load=b=>import('data:text/javascript;base64,'+Buffer.from(b.js.contents).toString('base64'));
const old=process.env.CITY_NATIONAL;delete process.env.CITY_NATIONAL;
let final,scope,manifestGeneration=null;
try{
 const generator=await compile(bootstrapEntry,standardDefines),boot=await load(generator);
 const p=boot.occupationCapacityPlan();scope={formal:p.formal,cities:p.cities.length,districts:p.cities.reduce((n,c)=>n+c.occupations[0].districts.length,0),population:p.totalPopulation};
 if(typeof boot.bootstrapTrialCity2Identities!=='function'||typeof boot.initializeD1OccupationPilot!=='function'||
    typeof boot.approvedTrialCity2Bootstrap!=='symbol'||scope.cities!==63||scope.districts!==296||scope.population!==25000000||scope.formal!==false)
   throw Error('operator bootstrap smoke failed');
 if(target==='bootstrap')final=generator;
 else{
  // The existing approved geometry routine actually runs here on the pinned
  // combined sources. Embed only immutable public-test manifest fields, not
  // civil proofs, accounts, auth or ledger state; runtime still revalidates
  // actual local people and the scene against the dedicated database.
  const prepared=boot.prepareTrialCity2Bootstrap(),policy=boot.readTrialCity2ApprovedConfig();
  if(!prepared?.ok||prepared.formal!==false||prepared.syntheticOnly!==true||prepared.scope?.mode!=='isolated-nonplayer-v1'||
   !Array.isArray(prepared.proofs)||prepared.proofs.length!==2||JSON.stringify(prepared.manifest)!==JSON.stringify(policy))
   throw Error('approved immutable pilot manifest did not validate at build');
  const locals=prepared.proofs.map(x=>x.localId);
  if(new Set(locals).size!==locals.length||locals.some(x=>typeof x!=='string'||!/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(x)))throw Error('invalid approved actor selector');
  const approved={ok:true,formal:false,syntheticOnly:true,scope:prepared.scope,manifest:policy,
   proofs:locals.map(localId=>({localId})),modelCopyDistrictId:prepared.modelCopyDistrictId,
   physicalMapWorksite:prepared.physicalMapWorksite,sourceRef:prepared.sourceRef,warning:prepared.warning};
  const encoded=JSON.stringify(approved);
  manifestGeneration={entry:bootstrapEntry,generatorSHA256:sha256(generator.js.contents),sourceInputs:generator.inputs,
   generatedInputs:generator.generatedInputs,embeddedManifestSHA256:sha256(Buffer.from(encoded)),actorSelectors:locals,
   modelSourceVersion:prepared.sourceRef.worldVersion};
  final=await compile(runtimeEntry,{...standardDefines,__XILE_POP_RUNTIME_MANIFEST__:encoded,__XILE_POP_ENABLE_ACADEMIC_PAYROLL__:String(enableAcademicPayroll)});
  if(!Object.hasOwn(final.generatedInputs,'<define:__XILE_POP_RUNTIME_MANIFEST__>'))throw Error('immutable manifest not embedded');
  const mod=await load(final);scope=mod.occupationPilotBuildScope();
  if(typeof mod.createOccupationPilotRuntime!=='function'||typeof mod.createTrialCity2OccupationPilotGateway!=='function'||
   typeof mod.readTrialCity2ApprovedConfig!=='function'||scope.cities!==63||scope.districts!==296||
   scope.population!==25000000||scope.formal!==false)throw Error('national Worker entry smoke failed');
 }
}finally{if(old!==undefined)process.env.CITY_NATIONAL=old}
const manifest={format:'world63-pilot-worker-build-v2',git:head,buildToolGitBlob:sha1blob(readFileSync(fileURLToPath(import.meta.url))),esbuild:esbuild.version,target:'es2022',platform:'browser',buildTarget:target,enableAcademicPayroll,
 nationalCompileFlag:'CITY_NATIONAL=1',entry:final.entry,scope,bytes:final.js.contents.length,sha256:sha256(final.js.contents),
 inputs:final.inputs,moduleImports:final.moduleImports,generatedInputs:final.generatedInputs,externalImports:[],manifestGeneration};
writeFileSync(output,final.js.contents,{flag:'wx'});writeFileSync(output+'.manifest.json',JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({output,bundle:manifest.sha256,size:manifest.bytes,inputs:Object.keys(final.inputs).length,scope,git:head,embeddedManifestSHA256:manifestGeneration?.embeddedManifestSHA256??null,enableAcademicPayroll}));
