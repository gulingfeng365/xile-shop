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
 if(!['--esbuild-module','--out','--expected-ref','--target'].includes(flag)||!value||cfg[flag])throw Error('explicit build arguments required');
 cfg[flag]=value;
}
if(!cfg['--esbuild-module']||!cfg['--out']||!cfg['--expected-ref']||!/^[a-f0-9]{40}$/.test(cfg['--expected-ref']))
 throw Error('exact combined Git SHA, pinned esbuild module and output path required');
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim();
const head=git('rev-parse','HEAD');
if(head!==cfg['--expected-ref'])throw Error('wrong Git base');
const esbuild=await import(pathToFileURL(resolve(cfg['--esbuild-module'])).href);
if(esbuild.version!=='0.25.12')throw Error('unexpected esbuild version');
const output=resolve(cfg['--out']);
if(existsSync(output)||existsSync(output+'.manifest.json'))throw Error('refusing to overwrite previous build artifact');
const target=cfg['--target']??'runtime';if(!['runtime','bootstrap'].includes(target))throw Error('unknown build target');
const entry='development/society/world63-occupation-pilot-'+(target==='runtime'?'entry':'bootstrap-entry')+'.mjs';
const sha256=b=>createHash('sha256').update(b).digest('hex');
const sha1blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const loaded={};
const gitPinned={
 name:'exact-git-input-guard',
 setup(b){
   b.onLoad({filter:/\.[cm]?js$/,namespace:'file'},arg=>{
    const path=resolve(arg.path),name=relative(root,path).split('\\').join('/');
    if(name.startsWith('../')||isAbsolute(name)||name.includes('node_modules/'))throw Error('untracked runtime dependency: '+name);
    const bytes=readFileSync(path),actual=sha1blob(bytes);
    const expected=git('rev-parse',head+':'+name);
    if(actual!==expected)throw Error('dirty runtime input: '+name);
    loaded[name]={gitBlob:actual,sha256:sha256(bytes),bytes:bytes.length};
    return {contents:bytes.toString('utf8'),loader:'js',resolveDir:dirname(path)};
   })
 }
};
const result=await esbuild.build({entryPoints:[entry],absWorkingDir:root,bundle:true,write:false,metafile:true,
 platform:'browser',format:'esm',target:'es2022',charset:'utf8',legalComments:'inline',
 treeShaking:true,define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'},
 plugins:[gitPinned],logLevel:'silent'});
const js=result.outputFiles[0];
if(result.outputFiles.length!==1||!js||Object.values(result.metafile.outputs).some(x=>x.imports.length))throw Error('external runtime dependency');
const imports=Object.keys(result.metafile.inputs).sort();
// esbuild keeps the browser cache-busting ?v=... suffix as a distinct module identity.
// Audit that it resolves to the same pinned source blob, without rewriting official imports.
const generated=imports.filter(k=>k==='<define:globalThis.process>');
// esbuild materializes the explicit constant object above as one virtual module.
// Record this known generated input separately; all other inputs require an exact Git blob.
const inputs=[...new Set(imports.filter(k=>!generated.includes(k)).map(k=>k.replace(/\?v=[a-zA-Z0-9._-]+$/,'')))].sort();
if(inputs.length!==Object.keys(loaded).length||inputs.some(k=>!loaded[k]||k.includes('.test.')||k.includes('sqlite')||k.includes('node:')))
 throw Error('unverified/nonportable input graph');
if(js.text.includes('node:sqlite'))throw Error('Node-only dependency in worker bundle');
// Smoke import *before writing*, in a host that provides no CITY_NATIONAL runtime flag.
const old=process.env.CITY_NATIONAL;delete process.env.CITY_NATIONAL;
let scope;
try{
 const mod=await import('data:text/javascript;base64,'+Buffer.from(js.contents).toString('base64'));
 if(target==='runtime'){
   scope=mod.occupationPilotBuildScope();
   if(typeof mod.createOccupationPilotRuntime!=='function'||typeof mod.createTrialCity2OccupationPilotGateway!=='function'||typeof mod.readTrialCity2ApprovedConfig!=='function'||scope.cities!==63||scope.districts!==296||
    scope.population!==25000000||scope.formal!==false)throw Error('national Worker entry smoke failed');
 }else{
   const p=mod.occupationCapacityPlan();scope={formal:p.formal,cities:p.cities.length,districts:p.cities.reduce((n,c)=>n+c.occupations[0].districts.length,0),population:p.totalPopulation};
   if(typeof mod.bootstrapTrialCity2Identities!=='function'||typeof mod.initializeD1OccupationPilot!=='function'||
    typeof mod.approvedTrialCity2Bootstrap!=='symbol'||scope.cities!==63||scope.population!==25000000)throw Error('operator bootstrap smoke failed');
 }
}finally{if(old!==undefined)process.env.CITY_NATIONAL=old}
const manifest={format:'world63-pilot-worker-build-v1',git:head,buildToolGitBlob:sha1blob(readFileSync(fileURLToPath(import.meta.url))),esbuild:esbuild.version,target:'es2022',platform:'browser',buildTarget:target,
 nationalCompileFlag:'CITY_NATIONAL=1',entry,scope,bytes:js.contents.length,sha256:sha256(js.contents),
 inputs:Object.fromEntries(inputs.map(k=>[k,loaded[k]])),moduleImports:imports,generatedInputs:Object.fromEntries(generated.map(k=>[k,'{"env":{"CITY_NATIONAL":"1"}}'])),externalImports:[]};
writeFileSync(output,js.contents,{flag:'wx'});writeFileSync(output+'.manifest.json',JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({output,bundle:manifest.sha256,size:manifest.bytes,inputs:inputs.length,scope,git:head}));
